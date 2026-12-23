// Replaces apps/api/node_modules symlinks with real directories for the
// API's production dependency closure.
//
// Vercel's services bundler externalizes node_modules and then drops any
// traced file that resolves outside the service root. pnpm's symlinks point
// at the workspace-root virtual store (../../node_modules/.pnpm), so every
// dependency is silently missing at runtime ("Cannot find module 'express'").
// Copying the real package directories inside apps/api/node_modules keeps
// every resolution inside the service root.
const fs = require("fs");
const path = require("path");

const apiDir = path.join(__dirname, "..");
const nmRoot = path.join(apiDir, "node_modules");
const apiPkg = JSON.parse(
  fs.readFileSync(path.join(apiDir, "package.json"), "utf8")
);

// Walk node_modules upwards from `fromDir`, mirroring Node's resolution
// (handles pnpm symlinks and packages without exported package.json).
function resolvePkgDir(name, fromDir) {
  let dir = fromDir;
  for (;;) {
    const cand = path.join(dir, "node_modules", name);
    if (fs.existsSync(cand)) return fs.realpathSync(cand);
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error(`Cannot resolve ${name} from ${fromDir}`);
    }
    dir = parent;
  }
}

const seen = new Set();
const queue = Object.keys(apiPkg.dependencies || {}).map((name) => ({
  name,
  from: apiDir,
}));

while (queue.length) {
  const { name, from } = queue.shift();
  if (seen.has(name)) continue;
  seen.add(name);

  const pkgDir = resolvePkgDir(name, from);
  const dest = path.join(nmRoot, name);
  if (path.resolve(pkgDir) !== path.resolve(dest)) {
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(pkgDir, dest, { recursive: true, dereference: true });
  }

  const pj = JSON.parse(
    fs.readFileSync(path.join(pkgDir, "package.json"), "utf8")
  );
  for (const dep of Object.keys(pj.dependencies || {})) {
    if (!seen.has(dep)) queue.push({ name: dep, from: pkgDir });
  }
}

console.log(`Flattened ${seen.size} packages into ${nmRoot}`);
