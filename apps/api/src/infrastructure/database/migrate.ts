import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrationClient } from "./client.js";
import { logger } from "../../config/logger.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigrations() {
  logger.info("Starting Drizzle database migrations...");

  try {
    const db = drizzle(migrationClient);
    const migrationsFolder = path.resolve(__dirname, "./migrations");

    await migrate(db, { migrationsFolder });
    logger.info("Drizzle migrations completed successfully.");
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, "Drizzle migration execution failed");
    process.exit(1);
  } finally {
    await migrationClient.end();
  }
}

runMigrations();
