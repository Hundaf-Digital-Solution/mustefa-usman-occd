/**
 * Centralized Schema Registry for Drizzle ORM
 * 
 * Note: Database tables are organized strictly by business module domain.
 * During Phase 1 initialization, schemas are deliberately stubbed to establish
 * the database connection, migration configuration, and typing foundation.
 * 
 * Future module schemas will be imported and re-exported from this file:
 * - auth.schema.ts
 * - users.schema.ts
 * - roles.schema.ts
 * - branches.schema.ts
 * - products.schema.ts
 * - inventory.schema.ts
 * - vehicles.schema.ts
 * - drivers.schema.ts
 * - customers.schema.ts
 * - sales.schema.ts
 * - payments.schema.ts
 * - credit.schema.ts
 * - reconciliation.schema.ts
 * - reports.schema.ts
 * - audit.schema.ts
 */

// Foundation schema definition placeholder for Drizzle Kit migration verification
import { pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

export const systemMigrationsTable = pgTable("_system_migrations_meta", {
  id: varchar("id", { length: 64 }).primaryKey(),
  appliedAt: timestamp("applied_at", { withTimezone: true }).defaultNow().notNull(),
});
