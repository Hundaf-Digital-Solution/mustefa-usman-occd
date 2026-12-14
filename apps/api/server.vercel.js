// Vercel services entrypoint.
//
// The real server is generated at build time by `pnpm deploy`-style
// bundling into `deploy/` (a self-contained artifact whose node_modules
// resolve inside the service root — required because Vercel's function
// bundler drops pnpm symlinks that point outside the service root). This
// file exists in source so the services entrypoint check passes before
// the build runs.
module.exports = require("./deploy/server.js");
