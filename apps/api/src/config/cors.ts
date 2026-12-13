import { env } from "./env.js";

/**
 * Browser origins allowed to call this API.
 * Development accepts every origin. Production accepts CORS_ORIGIN plus the
 * operations app on Vercel (including preview hostnames).
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;

  const allowed = env.CORS_ORIGIN.split(",").map((entry) => entry.trim()).filter(Boolean);
  if (allowed.includes(origin)) return true;
  if (env.NODE_ENV === "development") return true;

  try {
    const url = new URL(origin);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".vercel.app") &&
      url.hostname.startsWith("mustefa-usman-occd-web")
    );
  } catch {
    return false;
  }
}
