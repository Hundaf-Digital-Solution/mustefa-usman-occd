import { Request, Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { AppError } from "../shared/errors/app-error.js";
import { logger } from "../config/logger.js";
import { AppRequest } from "../shared/types/index.js";

/**
 * Attaches a unique correlation ID to every incoming request
 */
export function correlationIdMiddleware(
  req: AppRequest,
  res: Response,
  next: NextFunction,
): void {
  const correlationId =
    (req.headers["x-correlation-id"] as string) || randomUUID();
  req.correlationId = correlationId;
  res.setHeader("x-correlation-id", correlationId);
  next();
}

/**
 * 404 Not Found Middleware
 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: {
      code: "ROUTE_NOT_FOUND",
      message: `Cannot ${req.method} ${req.originalUrl}`,
    },
    meta: {
      timestamp: new Date().toISOString(),
      correlationId: (req as AppRequest).correlationId,
    },
  });
}

/**
 * Centralized Express Error Handling Middleware
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const correlationId = (req as AppRequest).correlationId;

  // Handle known AppError hierarchy
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.errorCode,
        message: err.message,
        details: err.details,
      },
      meta: {
        timestamp: new Date().toISOString(),
        correlationId,
      },
    });
    return;
  }

  // Handle CORS / CSRF origin rejections
  if (err.message === "Not allowed by CORS") {
    res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN_CORS_ORIGIN",
        message: "CSRF / CORS origin validation failed: Origin not allowed",
      },
      meta: {
        timestamp: new Date().toISOString(),
        correlationId,
      },
    });
    return;
  }

  // Handle Zod Validation Errors. Schemas may come from @occd/contracts,
  // which can resolve a different zod copy, so also match by shape/name.
  const isZodError =
    err instanceof ZodError ||
    err.name === "ZodError" ||
    Array.isArray((err as { issues?: unknown }).issues);
  if (isZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request payload or parameters",
        details:
          typeof (err as ZodError).flatten === "function"
            ? (err as ZodError).flatten()
            : (err as { issues?: unknown }).issues,
      },
      meta: {
        timestamp: new Date().toISOString(),
        correlationId,
      },
    });
    return;
  }

  // Handle malformed JSON / urlencoded request bodies (body-parser errors
  // carry a numeric `status`/`statusCode` of 400)
  const errWithStatus = err as Error & {
    status?: number;
    statusCode?: number;
    type?: string;
  };
  if (
    typeof errWithStatus.status === "number" &&
    errWithStatus.status >= 400 &&
    errWithStatus.status < 500
  ) {
    res.status(errWithStatus.status).json({
      success: false,
      error: {
        code: "MALFORMED_REQUEST",
        message: "The request body could not be parsed. Send valid JSON.",
      },
      meta: {
        timestamp: new Date().toISOString(),
        correlationId,
      },
    });
    return;
  }

  // Handle uncaught / unexpected 500 errors
  logger.error(
    { err, correlationId, url: req.url, method: req.method },
    "Unhandled server error occurred",
  );

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message:
        process.env.NODE_ENV === "production"
          ? "An unexpected internal error occurred"
          : err.message || "Internal server error",
    },
    meta: {
      timestamp: new Date().toISOString(),
      correlationId,
    },
  });
}
