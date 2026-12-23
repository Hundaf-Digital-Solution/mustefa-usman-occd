import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
  jsonb,
} from "drizzle-orm/pg-core";

/**
 * Audit Logs Table - Append-only, immutable ledger of security-relevant
 * and operational events (logins, stock loading, sales, payments,
 * adjustments, reconciliation actions, configuration changes).
 *
 * Rows are insert-only by design: the application exposes no update or
 * delete path, and actor/branch references intentionally carry no foreign
 * key so the ledger survives user deactivation or branch archival.
 */
export const auditLogsTable = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    actorUserId: uuid("actor_user_id"),
    actorUsername: varchar("actor_username", { length: 64 }),
    actorRole: varchar("actor_role", { length: 50 }),
    branchId: uuid("branch_id"),
    method: varchar("method", { length: 10 }).notNull(),
    path: varchar("path", { length: 500 }).notNull(),
    statusCode: integer("status_code"),
    durationMs: integer("duration_ms"),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 500 }),
    correlationId: varchar("correlation_id", { length: 64 }),
    details: jsonb("details").$type<Record<string, unknown>>(),
  },
  (table) => [
    index("audit_logs_occurred_at_idx").on(table.occurredAt),
    index("audit_logs_actor_idx").on(table.actorUserId),
    index("audit_logs_branch_idx").on(table.branchId),
    index("audit_logs_path_idx").on(table.path),
  ],
);

export type AuditLogRow = typeof auditLogsTable.$inferSelect;
export type NewAuditLogRow = typeof auditLogsTable.$inferInsert;
