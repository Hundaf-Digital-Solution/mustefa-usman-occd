// Vercel Express entrypoint (CommonJS)
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const app = express();
app.use(cors());
app.use(cookieParser());

const { v1Router } = require("./app/routes.js");
app.use("/api/v1", v1Router);

// Vercel imports this default export. Local `pnpm dev` listens itself.
module.exports = app;

if (!process.env.VERCEL) {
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

