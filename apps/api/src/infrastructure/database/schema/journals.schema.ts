import {
  pgTable,
  uuid,
  varchar,
  text,
  date,
  numeric,
  integer,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { branchesTable } from "./branches.schema.js";
import { usersTable } from "./users.schema.js";
import { customersTable } from "./customers.schema.js";
import { accountingPeriodsTable } from "./fiscal-calendar.schema.js";
import { chartOfAccountsTable } from "./chart-of-accounts.schema.js";
import { type JournalStatus, type JournalSourceModule } from "@occd/config";

/**
 * Journal Entries Table - Double-entry General Ledger transaction headers
 */
export const journalEntriesTable = pgTable(
  "journal_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entryNumber: varchar("entry_number", { length: 50 }).notNull().unique(),
    branchId: uuid("branch_id").references(() => branchesTable.id, {
      onDelete: "restrict",
    }),
    periodId: uuid("period_id")
      .notNull()
      .references(() => accountingPeriodsTable.id, { onDelete: "restrict" }),
    entryDate: date("entry_date").notNull(),
    status: varchar("status", { length: 20 })
      .$type<JournalStatus>()
      .default("POSTED")
      .notNull(),
    sourceModule: varchar("source_module", { length: 30 })
      .$type<JournalSourceModule>()
      .notNull(),
    sourceReference: varchar("source_reference", { length: 100 }).notNull(),
    narration: text("narration").notNull(),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    reversedByEntryId: uuid("reversed_by_entry_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_journal_entries_branch").on(table.branchId),
    index("idx_journal_entries_period").on(table.periodId),
    index("idx_journal_entries_date").on(table.entryDate),
    index("idx_journal_entries_source").on(
      table.sourceModule,
      table.sourceReference,
    ),
    index("idx_journal_entries_status").on(table.status),
  ],
);

/**
 * Journal Lines Table - Balanced debits and credits with multi-dimensional tags
 */
export const journalLinesTable = pgTable(
  "journal_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    journalEntryId: uuid("journal_entry_id")
      .notNull()
      .references(() => journalEntriesTable.id, { onDelete: "restrict" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => chartOfAccountsTable.id, { onDelete: "restrict" }),
    lineNumber: integer("line_number").notNull(),
    debitAmount: numeric("debit_amount", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    creditAmount: numeric("credit_amount", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    branchId: uuid("branch_id").references(() => branchesTable.id, {
      onDelete: "restrict",
    }),
    customerId: uuid("customer_id").references(() => customersTable.id, {
      onDelete: "restrict",
    }),
    memo: varchar("memo", { length: 255 }),
  },
  (table) => [
    index("idx_journal_lines_entry").on(table.journalEntryId),
    index("idx_journal_lines_account").on(table.accountId),
    index("idx_journal_lines_customer").on(table.customerId),
    index("idx_journal_lines_branch").on(table.branchId),
    check(
      "chk_journal_line_non_negative",
      sql`debit_amount >= 0 AND credit_amount >= 0`,
    ),
    check(
      "chk_journal_line_debit_xor_credit",
      sql`(debit_amount > 0 AND credit_amount = 0) OR (credit_amount > 0 AND debit_amount = 0)`,
    ),
  ],
);
