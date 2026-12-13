// Vercel Express entrypoint (CommonJS)
// Uses require() instead of import to avoid ESM/CJS issues on Vercel
const { createApp } = require("./app/app.js");
const { env } = require("./config/env.js");
const { closeDatabaseConnections } = require("./infrastructure/database/client.js");
const { Server } = require("node:http");

const app = createApp();

// Vercel imports this default export. Local `pnpm dev` listens itself.
module.exports = app;

if (!process.env.VERCEL) {
  const server: Server = app.listen(env.PORT, env.API_HOST, () => {
    console.log(
      `🚀 Mustefa Usman OCCD API server running at http://${env.API_HOST}:${env.PORT}`
    );
    console.log(`Health check available at http://${env.API_HOST}:${env.PORT}/api/v1/health`);
  });

  const signals: NodeJS.Signals[] = ["SIGINT", "SIGTERM"];

  signals.forEach((signal) => {
    process.on(signal, async () => {
      console.log(`Received ${signal}. Gracefully shutting down OCCD API server...`);

      server.close(async () => {
        console.log("HTTP server closed.");
        await closeDatabaseConnections();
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
