import { env } from "./env.js";

/**
 * Browser origins allowed to call this API.
 * Development accepts every origin. Production accepts CORS_ORIGIN plus any
 * Vercel hostname for this repository's apps (production and preview projects).
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;

  const allowed = env.CORS_ORIGIN.split(",")
    .map((entry) => entry.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const normalizedOrigin = origin.replace(/\/$/, "");
  if (allowed.includes(normalizedOrigin)) return true;
  if (env.NODE_ENV === "development") return true;

  try {
    const url = new URL(normalizedOrigin);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".vercel.app") &&
      url.hostname.startsWith("mustefa-usman-occd")
    );
  } catch {
    return false;
  }
}
