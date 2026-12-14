// Vercel services entrypoint.
//
// The real server is generated at build time into `deploy/` — a
// self-contained esbuild bundle whose only external dependency is argon2
// (copied as real files into deploy/node_modules). This file exists in
// source so the services entrypoint check passes before the build runs.
module.exports = require("./deploy/server.js");
