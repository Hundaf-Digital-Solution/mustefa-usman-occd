import { env } from "./env.js";

export const databaseConfig = {
  url: env.DATABASE_URL,
  maxConnections: env.NODE_ENV === "production" ? 20 : 10,
  idleTimeout: 30, // seconds
  connectTimeout: 10, // seconds
};
