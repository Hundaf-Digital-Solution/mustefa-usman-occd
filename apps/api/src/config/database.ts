import { env } from "./env.js";

// Serverless functions (Vercel) are short-lived and can scale out to many
// instances, so each instance must hold a single database connection.
const isServerless = Boolean(process.env.VERCEL);

export const databaseConfig = {
  url: env.DATABASE_URL,
  maxConnections: isServerless ? 1 : env.NODE_ENV === "production" ? 20 : 10,
  idleTimeout: isServerless ? 20 : 30, // seconds
  connectTimeout: 10, // seconds
  // Pooled providers (Neon, PgBouncer, Supabase pooler) do not support
  // prepared statements across connections.
  prepare: !isServerless,
};
