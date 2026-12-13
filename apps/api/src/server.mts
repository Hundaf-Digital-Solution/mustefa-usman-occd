// Vercel Express entrypoint (ESM module)
// .mts compiles to .mjs which Node.js loads as ESM regardless of package.json
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("express"); // for Vercel Express detection
import { Server } from "node:http";

const appModule = await import("./app/app.js");
const createApp = appModule.createApp;
const app = createApp();

// Vercel imports this default export. Local `pnpm dev` listens itself.
export default app;

if (!process.env.VERCEL) {
  const server: Server = app.listen(Number(process.env.PORT || 4000), process.env.API_HOST || "0.0.0.0", () => {
    console.log(
      `?? Mustefa Usman OCCD API server running at http://${process.env.API_HOST}:${process.env.PORT}`
    );
    console.log(`Health check available at http://${process.env.API_HOST}:${process.env.PORT}/api/v1/health`);
  });

  const signals: NodeJS.Signals[] = ["SIGINT", "SIGTERM"];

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

