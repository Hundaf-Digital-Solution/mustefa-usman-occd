import { z } from "zod";
import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

const DEFAULT_DATABASE_URL =
  "postgres://occd_user:occd_secure_password@localhost:5432/occd_db";
const DEFAULT_JWT_SECRET =
  "default_insecure_jwt_secret_must_be_32_characters_long_min";

// Vercel Postgres / Neon integrations expose POSTGRES_URL instead of DATABASE_URL.
const databaseUrl =
  process.env.DATABASE_URL?.trim() ||
  process.env.POSTGRES_URL?.trim() ||
  process.env.POSTGRES_PRISMA_URL?.trim() ||
  DEFAULT_DATABASE_URL;

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().default(4000),
  API_HOST: z.string().default("0.0.0.0"),
  CORS_ORIGIN: z
    .string()
    .default(
      "http://localhost:3000,http://localhost:3001,http://localhost:3002,https://mustefa-usman-occd-web.vercel.app,https://mustefa-usman-occd-website.vercel.app",
    ),
  DATABASE_URL: z.string().url().default(DEFAULT_DATABASE_URL),
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters long for security")
    .default(DEFAULT_JWT_SECRET),
  JWT_EXPIRES_IN: z.string().default("7d"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
});

const parseEnv = () => {
  const result = EnvSchema.safeParse({
    ...process.env,
    DATABASE_URL: databaseUrl,
  });
  if (!result.success) {
    console.error(
      "❌ Invalid environment variables:",
      JSON.stringify(result.error.format(), null, 2),
    );
    throw new Error("Invalid environment configuration");
  }
  if (
    result.data.NODE_ENV === "production" &&
    result.data.JWT_SECRET === DEFAULT_JWT_SECRET
  ) {
    throw new Error(
      "JWT_SECRET must be set to a unique value of at least 32 characters in production.",
    );
  }
  return result.data;
};

export const env = parseEnv();
export type Env = z.infer<typeof EnvSchema>;
