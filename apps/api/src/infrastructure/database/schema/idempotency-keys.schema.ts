import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users.schema.js";
import { branchesTable } from "./branches.schema.js";

/**
 * Idempotency Keys Table
 *
 * Guarantees exactly-once processing semantics for sales, payments, and credit operations.
 * Protects mobile clients and POS against network dropouts, retries, and double submission.
 */
export const idempotencyKeysTable = pgTable(
  "idempotency_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    operationType: varchar("operation_type", { length: 50 }).notNull(), // 'COUNTER_SALE', 'ROUTE_SALE', 'PAYMENT'
    idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    branchId: uuid("branch_id").references(() => branchesTable.id, {
      onDelete: "restrict",
    }),
    requestHash: varchar("request_hash", { length: 64 }).notNull(),
    status: varchar("status", { length: 30 }).notNull(), // 'PROCESSING', 'COMPLETED', 'FAILED'
    responseCode: integer("response_code"),
    responseData: text("response_data"),
    resourceId: uuid("resource_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("idempotency_op_key_idx").on(
      table.operationType,
      table.idempotencyKey,
    ),
    index("idempotency_user_idx").on(table.userId),
    index("idempotency_created_at_idx").on(table.createdAt),
  ],
);

export type IdempotencyKeyRow = typeof idempotencyKeysTable.$inferSelect;
export type NewIdempotencyKeyRow = typeof idempotencyKeysTable.$inferInsert;
