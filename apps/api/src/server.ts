let app;
try {
  // Reuse the fully configured application (body parsers, CORS, security
  // headers, correlation IDs, 404 handler and the centralized JSON error
  // handler) instead of mounting the router bare.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createApp } = require("./app/app.js");
  app = createApp();
} catch (err) {
  console.error("OCCD API failed to initialize:", err);
  // Lazy-required so this file carries no direct reference to the web
  // framework package — see fallback-app.ts for why that matters on Vercel.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createFallbackApp } = require("./fallback-app.js");
  app = createFallbackApp(err);
}

// Vercel imports this default export. Local `pnpm dev` listens itself.
module.exports = app;

// Listen for local dev (`pnpm dev`) and inside the Vercel container image.
// Serverless function builds export the app without listening.
if (!process.env.VERCEL || process.env.OCCD_CONTAINER) {
  const server = app.listen(
    Number(process.env.PORT || 4000),
    process.env.API_HOST || "0.0.0.0",
    () => {
      console.log(
        `?? Mustefa Usman OCCD API server running at http://${process.env.API_HOST}:${process.env.PORT}`,
      );
      console.log(
        `Health check available at http://${process.env.API_HOST}:${process.env.PORT}/api/v1/health`,
      );
    },
  );

  const signals = ["SIGINT", "SIGTERM"];

  signals.forEach((signal) => {
    process.on(signal, async () => {
      console.log(
        `Received ${signal}. Gracefully shutting down OCCD API server...`,
      );

      server.close(async () => {
        console.log("HTTP server closed.");
        console.log("All resources cleaned up. Process exiting.");
        process.exit(0);
      });

      setTimeout(() => {
        console.log(
          "Could not close connections in time, forcefully shutting down",
        );
        process.exit(1);
      }, 10000).unref();
    });
  });
}
