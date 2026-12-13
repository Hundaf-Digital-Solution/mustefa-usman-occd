// Vercel Express entrypoint (ESM module)
// .mts compiles to .mjs which Node.js loads as ESM regardless of package.json
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("express"); // for Vercel Express detection
import { createApp } from "./app/app.js";
import { env } from "./config/env.js";
import { closeDatabaseConnections } from "./infrastructure/database/client.js";
import { Server } from "node:http";

const app = createApp();

// Vercel imports this default export. Local `pnpm dev` listens itself.
export default app;

if (!process.env.VERCEL) {
  const server: Server = app.listen(env.PORT, env.API_HOST, () => {
    console.log(
      `?? Mustefa Usman OCCD API server running at http://${env.API_HOST}:${env.PORT}`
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

