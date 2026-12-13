// Vercel's Express framework detection requires the entrypoint file itself to
// reference the `express` package. Use createRequire so this works in both
// ESM and CJS contexts (Node.js 26 on Vercel may load compiled output as CJS).
import { createApp } from "./app/app.js";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("express");
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { closeDatabaseConnections } from "./infrastructure/database/client.js";
import { Server } from "node:http";

const app = createApp();

// Vercel imports this default export. Local `pnpm dev` listens itself.
export default app;

if (!process.env.VERCEL) {
  const server: Server = app.listen(env.PORT, env.API_HOST, () => {
    logger.info(
      {
        port: env.PORT,
        host: env.API_HOST,
        environment: env.NODE_ENV,
      },
      `🚀 Mustefa Usman OCCD API server running at http://${env.API_HOST}:${env.PORT}`
    );
    logger.info(`Health check available at http://${env.API_HOST}:${env.PORT}/api/v1/health`);
  });

  const signals: NodeJS.Signals[] = ["SIGINT", "SIGTERM"];

  signals.forEach((signal) => {
    process.on(signal, async () => {
      logger.info(`Received ${signal}. Gracefully shutting down OCCD API server...`);

      server.close(async () => {
        logger.info("HTTP server closed.");
        await closeDatabaseConnections();
        logger.info("All resources cleaned up. Process exiting.");
        process.exit(0);
      });

      setTimeout(() => {
        logger.error("Could not close connections in time, forcefully shutting down");
        process.exit(1);
      }, 10000).unref();
    });
  });
}
