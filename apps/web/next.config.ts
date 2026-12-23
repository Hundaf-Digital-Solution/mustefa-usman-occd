import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// In Vercel services mode, client-side API calls use relative /api/v1 URLs
// on the same origin. The root vercel.json rewrites /api/(.*) to the api service.
// Locally, calls go to the Express dev server on port 4000.
const apiUrl = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.VERCEL === "1" ? "/api/v1" : "http://localhost:4000/api/v1")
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
  async rewrites() {
    const backendUrl = process.env.API_URL?.replace(/\/$/, "");
    if (!backendUrl) return [];
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
