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
export function createFallbackApp() {
  const fallback = express();
  fallback.use(express.json());
  fallback.use((_req: Request, res: Response) => {
    res.status(503).json({
      success: false,
      error: {
        code: "API_INITIALIZATION_FAILED",
        message:
          "The API failed to initialize due to a server configuration problem. " +
          "Please contact the administrator.",
      },
      meta: { timestamp: new Date().toISOString() },
    });
  });
  return fallback;
}
