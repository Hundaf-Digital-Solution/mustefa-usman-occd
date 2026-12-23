import { drizzle, PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { databaseConfig } from "../../config/database.js";
import { logger } from "../../config/logger.js";
import * as schema from "./schema/index.js";

// Single connection client for migrations and administrative commands
export const migrationClient = postgres(databaseConfig.url, { max: 1 });

// Production pooled client
export const queryClient = postgres(databaseConfig.url, {
  max: databaseConfig.maxConnections,
  idle_timeout: databaseConfig.idleTimeout,
  connect_timeout: databaseConfig.connectTimeout,
  prepare: databaseConfig.prepare,
  onnotice: () => {}, // suppress notice spam in logs
});

// Centralized Drizzle database instance
export const db: PostgresJsDatabase<typeof schema> = drizzle(queryClient, {
  schema,
  logger: process.env.NODE_ENV === "development",
});

export type DatabaseInstance = typeof db;

/**
 * Health check helper for database connection
 */
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await queryClient`SELECT 1`;
    return true;
  } catch (error) {
    logger.error({ err: error }, "Database connection health check failed");
    return false;
  }
}

/**
 * Closes all database connections gracefully
 */
export async function closeDatabaseConnections(): Promise<void> {
  try {
    await queryClient.end({ timeout: 5 });
    await migrationClient.end({ timeout: 5 });
    logger.info("Database connection pools closed successfully");
  } catch (error) {
    logger.error(
      { err: error },
      "Error while closing database connection pools",
    );
  }
}
