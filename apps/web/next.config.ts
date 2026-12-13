import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// The operations app is its own Vercel project, so it is served at /.
// Local dev calls Express on port 4000. A Vercel build uses the public API project
// unless NEXT_PUBLIC_API_URL is set on that project.
const apiUrl = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.VERCEL === "1"
    ? "https://mustefa-usman-occd-api.vercel.app/api/v1"
    : "http://localhost:4000/api/v1")
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(__dirname, "../../"),
  env: {
    NEXT_PUBLIC_API_URL: apiUrl,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
