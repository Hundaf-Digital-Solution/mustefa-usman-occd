import express, { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "../config/env.js";
import { httpLogger } from "../infrastructure/logging/pino-logger.js";
import {
  correlationIdMiddleware,
  errorHandler,
  notFoundHandler,
} from "./middleware.js";
import { v1Router } from "./routes.js";

export function createApp(): Express {
  const app = express();

  // Security headers
  app.use(helmet());

  // Cookie parser
  app.use(cookieParser());

  // CORS configuration
  const allowedOrigins = env.CORS_ORIGIN.split(",").map((s) => s.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps, curl, or Postman)
        if (!origin) return callback(null, true);
        if (allowedOrigins.indexOf(origin) !== -1 || env.NODE_ENV === "development") {
          return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
      },
      credentials: true,
    })
  );

  // Body parsers
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // Correlation ID tracking
  app.use(correlationIdMiddleware);

  // Request logging
  app.use(httpLogger);

  // Mount API v1 Routes
  app.use("/api/v1", v1Router);

  // 404 Route handler
  app.use(notFoundHandler);

  // Centralized error handler
  app.use(errorHandler);

  return app;
}
