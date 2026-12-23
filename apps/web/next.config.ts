import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// NEXT_PUBLIC_API_URL is what the browser uses for direct API calls.
// When running on Vercel, calls go through Next.js rewrites at /api/*,
// so the browser only ever sees same-origin relative URLs — no CORS issues.
// Locally, calls go directly to the Express dev server on port 4000.
const isVercel = process.env.VERCEL === "1";
const apiUrl = (
  process.env.NEXT_PUBLIC_API_URL ||
  (isVercel ? "/api/v1" : "http://localhost:4000/api/v1")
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
    // API_URL is set in Vercel project settings and points to the deployed
    // API project URL (e.g. https://mustefa-usman-occd-api.vercel.app).
    // This rewrite proxies all /api/* browser requests to the API project,
    // keeping everything on a single origin and eliminating CORS entirely.
    const backendUrl = (
      process.env.API_URL ||
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1$/, "") ||
      ""
    ).replace(/\/$/, "");

    if (!backendUrl || backendUrl.startsWith("/")) {
      // No backend URL configured: skip rewrites (e.g. during static export
      // or when NEXT_PUBLIC_API_URL is already a relative path like /api/v1).
      return [];
    }

    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
