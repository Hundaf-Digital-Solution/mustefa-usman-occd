import { Request, Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";

interface AttemptRecord {
  count: number;
  firstAttempt: number;
  blockedUntil?: number;
}

/**
 * Lightweight, in-memory rate limiter for login abuse protection
 * Protects against brute-force password guessing without requiring external Redis infrastructure
 */
export class LoginRateLimiter {
  private attempts = new Map<string, AttemptRecord>();
  private readonly maxAttempts: number = 5;
  private readonly windowMs: number = 60 * 1000; // 1 minute
  private readonly blockDurationMs: number = 5 * 60 * 1000; // 5 minutes

  constructor(maxAttempts = 5, windowMs = 60000, blockDurationMs = 300000) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.blockDurationMs = blockDurationMs;

    // Periodic cleanup of stale entries every 10 minutes
    const cleanupInterval = setInterval(
      () => {
        const now = Date.now();
        for (const [key, record] of this.attempts.entries()) {
          if (record.blockedUntil && record.blockedUntil > now) continue;
          if (now - record.firstAttempt > this.windowMs) {
            this.attempts.delete(key);
          }
        }
      },
      10 * 60 * 1000,
    );

    // Prevent interval from keeping process open during tests
    if (cleanupInterval.unref) {
      cleanupInterval.unref();
    }
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      const identifier =
        typeof req.body?.identifier === "string"
          ? req.body.identifier.trim().toLowerCase()
          : "";
      const key = `${clientIp}:${identifier}`;

      const now = Date.now();
      const record = this.attempts.get(key);

      if (record) {
        if (record.blockedUntil && record.blockedUntil > now) {
          const retryAfterSeconds = Math.ceil(
            (record.blockedUntil - now) / 1000,
          );
          res.setHeader("Retry-After", retryAfterSeconds);
          res.status(429).json({
            success: false,
            error: {
              code: "TOO_MANY_ATTEMPTS",
              message: `Too many login attempts. Please try again in ${retryAfterSeconds} seconds.`,
            },
            meta: {
              timestamp: new Date().toISOString(),
              correlationId: (req as AppRequest).correlationId,
            },
          });
          return;
        }

        // Window expired: reset
        if (now - record.firstAttempt > this.windowMs) {
          this.attempts.set(key, { count: 1, firstAttempt: now });
        }
      }

      next();
    };
  }

  recordFailure(clientIp: string, identifier?: string): void {
    const key = `${clientIp}:${identifier?.trim().toLowerCase() || ""}`;
    const now = Date.now();
    const record = this.attempts.get(key);

    if (!record || now - record.firstAttempt > this.windowMs) {
      this.attempts.set(key, { count: 1, firstAttempt: now });
      return;
    }

    record.count += 1;
    if (record.count >= this.maxAttempts) {
      record.blockedUntil = now + this.blockDurationMs;
    }
  }

  reset(clientIp: string, identifier?: string): void {
    const key = `${clientIp}:${identifier?.trim().toLowerCase() || ""}`;
    this.attempts.delete(key);
  }
}

export const loginRateLimiter = new LoginRateLimiter();
