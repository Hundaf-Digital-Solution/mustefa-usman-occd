// Vercel services entrypoint (debug instrumentation).
const path = require("path");
const fs = require("fs");

try {
  module.exports = require("./deploy/server.js");
} catch (err) {
  const here = __dirname;
  console.error("[launcher] failed to load ./deploy/server.js:", err && err.message);
  for (const p of [
    "./deploy/server.js",
    "./server.vercel.js",
    "./dist/server.js",
    "./src/server.ts",
  ]) {
    const abs = path.join(here, p);
    console.error(`[launcher] ${p} exists=${fs.existsSync(abs)}`);
  }
  for (const mod of ["express", "argon2", "./deploy/server.js", "../apps/api/deploy/server.js"]) {
    try {
      console.error(`[launcher] require.resolve(${JSON.stringify(mod)}) ->`, require.resolve(mod, { paths: [here] }));
    } catch (e) {
      console.error(`[launcher] require.resolve(${JSON.stringify(mod)}) FAILED:`, e.code || e.message);
    }
  }
  try {
    console.error("[launcher] cwd=", process.cwd(), "files=", fs.readdirSync(here).slice(0, 50).join(","));
  } catch (e) {
    console.error("[launcher] readdir failed:", e.message);
  }
  throw err;
}
