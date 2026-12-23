import { pinoHttp } from "pino-http";
import { logger } from "../../config/logger.js";
import { randomUUID } from "node:crypto";
import { Request, RequestHandler } from "express";

export const httpLogger: RequestHandler = pinoHttp({
  logger,
  genReqId: (req: Request) =>
    (req.headers["x-correlation-id"] as string) || randomUUID(),
  customLogLevel: (_req, res, err) => {
    if (res.statusCode >= 500 || err) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
  customSuccessMessage: (req, res) =>
    `${req.method} ${req.url} completed with status ${res.statusCode}`,
  customErrorMessage: (req, res, err) =>
    `${req.method} ${req.url} failed with status ${res.statusCode}: ${err.message}`,
});

export { logger };
