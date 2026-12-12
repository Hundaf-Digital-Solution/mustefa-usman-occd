export const API_CONFIG = {
  // Same-origin public path on Vercel (`/api` → api service). Local dev is an absolute URL.
  BASE_URL: (process.env.NEXT_PUBLIC_API_URL || "/api/v1").replace(/\/$/, ""),
  TIMEOUT_MS: 15000,
};
