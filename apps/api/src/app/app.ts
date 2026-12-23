import express, { Express } from "express";
import cors from "cors";
import { crossOriginResourcePolicy } from "helmet";
import cookieParser from "cookie-parser";
import { isAllowedOrigin } from "../config/cors.js";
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
  app.use(
    crossOriginResourcePolicy({
      // The operations app and this API are separate Vercel hosts.
      policy: "cross-origin",
    }),
  );

  // Cookie parser
  app.use(cookieParser());

  // CORS configuration
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) return callback(null, true);
        return callback(new Error("Not allowed by CORS"));
      },
      credentials: true,
    }),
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
