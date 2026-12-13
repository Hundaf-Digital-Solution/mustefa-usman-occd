// Vercel's Express framework detection requires the entrypoint file itself to
// import the `express` package. The app setup lives in ./app/app.ts, so keep
// this explicit side-effect import here to make `src/server.ts` the detected
// entrypoint on Vercel.
import "express";
import { createApp } from "./app/app.js";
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
