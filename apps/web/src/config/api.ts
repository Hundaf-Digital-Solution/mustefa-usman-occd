export const API_CONFIG = {
  // Local dev talks to the Express server. Vercel inlines NEXT_PUBLIC_API_URL at build time.
  BASE_URL: (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1").replace(/\/$/, ""),
  TIMEOUT_MS: 15000,
};
