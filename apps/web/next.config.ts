import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// On Vercel the operations app is mounted at /app so the public website can own /.
// `pnpm dev` leaves this unset and keeps serving the app at the site root.
const isVercel = process.env.VERCEL === "1";

// Browser calls go to the public /api rewrite (same origin, so the auth cookie works).
// Service bindings are runtime-only inside server functions, and this app calls the
// API from the browser. Local dev keeps the Express port unless NEXT_PUBLIC_API_URL is set.
const apiUrl = (
  process.env.NEXT_PUBLIC_API_URL || (isVercel ? "/api/v1" : "http://localhost:4000/api/v1")
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(__dirname, "../../"),
  ...(isVercel ? { basePath: "/app" } : {}),
  env: {
    NEXT_PUBLIC_API_URL: apiUrl,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
