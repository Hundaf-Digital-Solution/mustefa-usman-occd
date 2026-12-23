import type { Request, Response } from "express";
import express from "express";

/**
 * Fallback app used only when the real application fails to initialize
 * (for example: missing/invalid environment variables such as JWT_SECRET or
 * DATABASE_URL on the hosting platform). It guarantees that every response —
 * including boot-time failures — is structured JSON instead of the platform's
 * plain-text "A server error occurred" page, which breaks clients that parse
 * JSON.
 *
 * This lives in its own module so `server.ts`/`dist/server.js` contains no
 * reference to the web framework package: Vercel's services builder treats
 * `dist/` as build output and picks the first file that references the
 * detected framework as the serverless handler, bypassing the bundled
 * entrypoint entirely.
 */
function sanitizeInitError(err: unknown): string {
  const raw =
    err instanceof Error ? err.message : String(err ?? "Unknown error");
  return raw
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-db-url]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .slice(0, 300);
}

export function createFallbackApp(initError?: unknown) {
  const reason = initError ? sanitizeInitError(initError) : undefined;
  const fallback = express();
  fallback.use(express.json());
  fallback.use((_req: Request, res: Response) => {
    res.status(503).json({
      success: false,
      error: {
        code: "API_INITIALIZATION_FAILED",
        message:
          "The API failed to initialize due to a server configuration problem. " +
          (reason ? `Reason: ${reason}` : "Please contact the administrator."),
      },
      meta: {
        timestamp: new Date().toISOString(),
        envStatus: {
          nodeEnv: process.env.NODE_ENV || "unset",
          hasDatabaseUrl: Boolean(
            process.env.DATABASE_URL?.trim() ||
            process.env.POSTGRES_URL?.trim() ||
            process.env.POSTGRES_PRISMA_URL?.trim(),
          ),
          hasJwtSecret: Boolean(process.env.JWT_SECRET?.trim()),
          jwtSecretLength: process.env.JWT_SECRET?.trim().length ?? 0,
        },
      },
    });
  });
  return fallback;
}
