/**
 * Centralized Schema Registry for Drizzle ORM
 *
 * Aggregates all business domain tables, constraints, and relationships
 * for the Mustefa Usman OCCD Modular Monolith persistence layer.
 */

// Foundation metadata table for migration tracking
import { pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

export const systemMigrationsTable = pgTable("_system_migrations_meta", {
  id: varchar("id", { length: 64 }).primaryKey(),
  appliedAt: timestamp("applied_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Domain Schemas
export * from "./branches.schema.js";
export * from "./products.schema.js";
export * from "./users.schema.js";
export * from "./auth-sessions.schema.js";
export * from "./vehicles.schema.js";
export * from "./drivers.schema.js";
export * from "./fleet.schema.js";
export * from "./customers.schema.js";
export * from "./inventory.schema.js";
export * from "./stock-transfers.schema.js";
export * from "./daily-stock-sessions.schema.js";
export * from "./sales.schema.js";
export * from "./payments.schema.js";
export * from "./document-sequences.schema.js";
export * from "./idempotency-keys.schema.js";

// Milestone 6: Finance & Accounting Schemas
export * from "./fiscal-calendar.schema.js";
export * from "./chart-of-accounts.schema.js";
export * from "./journals.schema.js";
export * from "./financial-accounts.schema.js";
export * from "./payment-allocations.schema.js";
export * from "./expenses.schema.js";
export * from "./bank-reconciliations.schema.js";
export * from "./customer-advances.schema.js";

// Milestone 7: Procurement, Costing & Inventory Valuation Schemas
export * from "./suppliers.schema.js";
export * from "./procurement.schema.js";
export * from "./inventory-valuations.schema.js";

// System Configuration & Policies
export * from "./system-settings.schema.js";

// Immutable Audit Trail
export * from "./audit-logs.schema.js";

// Relational Mappings
export * from "./relations.js";
