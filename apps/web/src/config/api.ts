export const API_CONFIG = {
  // In Vercel services mode, client-side calls use relative /api/v1 URLs on the
  // same origin. The root vercel.json rewrites /api/(.*) to the api service.
  // Locally, calls go to the Express dev server on port 4000.
  BASE_URL: (
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.VERCEL === "1" ? "/api/v1" : "http://localhost:4000/api/v1")
  ).replace(/\/$/, ""),
  TIMEOUT_MS: 15000,
};
