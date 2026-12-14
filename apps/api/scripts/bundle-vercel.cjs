// Builds the self-contained artifact used by the Vercel `api` service.
//
// Vercel's services bundler (@vercel/backends) drops pnpm-style symlinked
// dependencies, so `node_modules` cannot be relied on at runtime. Instead we
// bundle the compiled server and all pure-JS dependencies into a single
// file with esbuild, and copy the few native/external packages (argon2 and
// its dependency closure) as real directories inside .deploy/node_modules.
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const apiDir = path.join(__dirname, "..");
// NOTE: the output dir must not start with a dot — Vercel's function
// packager skips dot-directories, which silently drops the bundle.
const deployDir = path.join(apiDir, "deploy");
const nmOut = path.join(deployDir, "node_modules");

// Packages that cannot be bundled (native addons / dynamic loading).
const EXTERNALS = ["argon2"];

fs.rmSync(deployDir, { recursive: true, force: true });
fs.mkdirSync(nmOut, { recursive: true });

const externalFlags = EXTERNALS.map((m) => `--external:${m}`).join(" ");
execSync(
  `pnpm exec esbuild dist/server.js --bundle --platform=node --format=cjs ` +
    `--target=node20 --outfile="${path.join(deployDir, "server.js")}" ` +
    `${externalFlags} --log-level=warning`,
  { cwd: apiDir, stdio: "inherit", shell: true }
);

// Copy each external package — plus its `dependencies` closure — as real
// files so Node's resolver finds them without any symlinks.
// Resolve a package's real directory by walking node_modules upwards from
// `fromDir`, mirroring Node's own resolution (works for pnpm symlinks and
// packages whose package.json isn't exported via "exports").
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
const queue = EXTERNALS.map((name) => ({ name, from: apiDir }));
while (queue.length) {
  const { name, from } = queue.shift();
  if (seen.has(name)) continue;
  seen.add(name);

  const pkgDir = resolvePkgDir(name, from);
  const pkgJsonPath = path.join(pkgDir, "package.json");
  const dest = path.join(nmOut, name);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(pkgDir, dest, { recursive: true, dereference: true });

  const pj = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
  for (const dep of Object.keys(pj.dependencies || {})) {
    if (!seen.has(dep)) queue.push({ name: dep, from: pkgDir });
  }
}

console.log("Vercel deploy artifact written to", deployDir);

// Vercel's services builder prefers entrypoints found inside build-output
// directories (dist/, build/, output/) over the bundled entrypoint. If
// dist/server.js survives, it becomes the lambda handler and is shipped
// without node_modules — every request then dies with
// "Cannot find module 'express'". Remove entrypoint-candidate files so the
// rolldown bundle (server.vercel.js -> deploy/server.js) is used instead.
// This only runs inside the Vercel build; local `pnpm build && pnpm start`
// is unaffected.
const distDir = path.join(apiDir, "dist");
for (const base of ["app", "index", "server", "main"]) {
  for (const prefix of ["", "src/"]) {
    for (const ext of ["js", "cjs", "mjs", "ts", "cts", "mts"]) {
      for (const suffix of ["", ".map"]) {
        fs.rmSync(path.join(distDir, `${prefix}${base}.${ext}${suffix}`), {
          force: true,
        });
      }
    }
  }
}
