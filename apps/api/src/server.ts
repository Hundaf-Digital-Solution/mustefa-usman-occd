// Vercel Express entrypoint (CommonJS)
// Vercel's Express detection requires the entrypoint file itself to reference
// the `express` package, so the require stays at the top of this file.
import type { Request, Response } from "express";
// Side-effect import so Vercel's Express entrypoint detection sees `express`
// referenced from this file (see README "Deploying on Vercel").
import "express";

const express = require("express");

/**
 * Fallback app used only when the real application fails to initialize
 * (for example: missing/invalid environment variables such as JWT_SECRET or
 * DATABASE_URL on the hosting platform). It guarantees that every response —
 * including boot-time failures — is structured JSON instead of the platform's
 * plain-text "A server error occurred" page, which breaks clients that parse
 * JSON.
 */
function createFallbackApp() {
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

let app;
try {
  // Reuse the fully configured application (body parsers, CORS, security
  // headers, correlation IDs, 404 handler and the centralized JSON error
  // handler) instead of mounting the router bare.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createApp } = require("./app/app.js");
  app = createApp();
} catch (err) {
  console.error("OCCD API failed to initialize:", err);
  app = createFallbackApp();
}

// Vercel imports this default export. Local `pnpm dev` listens itself.
module.exports = app;

// Listen for local dev (`pnpm dev`) and inside the Vercel container image.
// Serverless function builds export the app without listening.
if (!process.env.VERCEL || process.env.OCCD_CONTAINER) {
  const server = app.listen(Number(process.env.PORT || 4000), process.env.API_HOST || "0.0.0.0", () => {
    console.log(
      `?? Mustefa Usman OCCD API server running at http://${process.env.API_HOST}:${process.env.PORT}`
    );
    console.log(`Health check available at http://${process.env.API_HOST}:${process.env.PORT}/api/v1/health`);
  });

  const signals = ["SIGINT", "SIGTERM"];

  signals.forEach((signal) => {
    process.on(signal, async () => {
      console.log(`Received ${signal}. Gracefully shutting down OCCD API server...`);

      server.close(async () => {
        console.log("HTTP server closed.");
        console.log("All resources cleaned up. Process exiting.");
        process.exit(0);
      });

      setTimeout(() => {
        console.log("Could not close connections in time, forcefully shutting down");
        process.exit(1);
      }, 10000).unref();
    });
  });
}
