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
const deployDir = path.join(apiDir, ".deploy");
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
const seen = new Set();
const queue = [...EXTERNALS];
while (queue.length) {
  const name = queue.shift();
  if (seen.has(name)) continue;
  seen.add(name);

  const pkgJsonPath = fs.realpathSync(
    require.resolve(`${name}/package.json`, { paths: [apiDir] })
  );
  const pkgDir = path.dirname(pkgJsonPath);
  const dest = path.join(nmOut, name);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(pkgDir, dest, { recursive: true, dereference: true });

  const pj = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
  for (const dep of Object.keys(pj.dependencies || {})) {
    if (!seen.has(dep)) queue.push(dep);
  }
}

console.log("Vercel deploy artifact written to", deployDir);
