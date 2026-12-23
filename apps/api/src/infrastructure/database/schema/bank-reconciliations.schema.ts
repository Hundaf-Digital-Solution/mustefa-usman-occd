import {
  pgTable,
  uuid,
  date,
  numeric,
  timestamp,
  index,
  varchar,
} from "drizzle-orm/pg-core";
import { financialAccountsTable } from "./financial-accounts.schema.js";
import { accountingPeriodsTable } from "./fiscal-calendar.schema.js";
import { usersTable } from "./users.schema.js";
import { type ReconciliationStatus } from "@occd/config";

/**
 * Bank Reconciliations Table - Statement matching batches and discrepancy auditing
 */
export const bankReconciliationsTable = pgTable(
  "bank_reconciliations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    financialAccountId: uuid("financial_account_id")
      .notNull()
      .references(() => financialAccountsTable.id, { onDelete: "restrict" }),
    periodId: uuid("period_id")
      .notNull()
      .references(() => accountingPeriodsTable.id, { onDelete: "restrict" }),
    statementDate: date("statement_date").notNull(),
    statementEndingBalance: numeric("statement_ending_balance", {
      precision: 12,
      scale: 2,
    }).notNull(),
    glEndingBalance: numeric("gl_ending_balance", {
      precision: 12,
      scale: 2,
    }).notNull(),
    difference: numeric("difference", { precision: 12, scale: 2 }).notNull(),
    status: varchar("status", { length: 20 })
      .$type<ReconciliationStatus>()
      .default("IN_PROGRESS")
      .notNull(),
    reconciledByUserId: uuid("reconciled_by_user_id").references(
      () => usersTable.id,
      { onDelete: "restrict" },
    ),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_reconciliations_account").on(table.financialAccountId),
    index("idx_reconciliations_period").on(table.periodId),
    index("idx_reconciliations_status").on(table.status),
  ],
);
