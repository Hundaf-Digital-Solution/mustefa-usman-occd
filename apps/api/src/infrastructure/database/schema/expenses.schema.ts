import {
  pgTable,
  uuid,
  varchar,
  text,
  date,
  numeric,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { chartOfAccountsTable } from "./chart-of-accounts.schema.js";
import { financialAccountsTable } from "./financial-accounts.schema.js";
import { usersTable } from "./users.schema.js";
import { journalEntriesTable } from "./journals.schema.js";
import { type ExpenseStatus, type TransferStatus } from "@occd/config";

/**
 * Expenses Table - Operating expense vouchers and multi-level approval workflows
 */
export const expensesTable = pgTable(
  "expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    expenseNumber: varchar("expense_number", { length: 50 }).notNull().unique(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    categoryAccountId: uuid("category_account_id")
      .notNull()
      .references(() => chartOfAccountsTable.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    financialAccountId: uuid("financial_account_id")
      .notNull()
      .references(() => financialAccountsTable.id, { onDelete: "restrict" }),
    payee: varchar("payee", { length: 150 }).notNull(),
    description: text("description").notNull(),
    receiptReference: varchar("receipt_reference", { length: 100 }),
    status: varchar("status", { length: 20 })
      .$type<ExpenseStatus>()
      .default("PENDING")
      .notNull(),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    approvedByUserId: uuid("approved_by_user_id").references(
      () => usersTable.id,
      { onDelete: "restrict" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_expenses_branch").on(table.branchId),
    index("idx_expenses_status").on(table.status),
    index("idx_expenses_category").on(table.categoryAccountId),
    index("idx_expenses_fin_account").on(table.financialAccountId),
    index("idx_expenses_created_at").on(table.createdAt),
  ],
);

/**
 * Financial Transfers Table - Atomic movements between cash safes and bank accounts
 */
export const financialTransfersTable = pgTable(
  "financial_transfers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    transferNumber: varchar("transfer_number", { length: 50 })
      .notNull()
      .unique(),
    sourceAccountId: uuid("source_account_id")
      .notNull()
      .references(() => financialAccountsTable.id, { onDelete: "restrict" }),
    destinationAccountId: uuid("destination_account_id")
      .notNull()
      .references(() => financialAccountsTable.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    transferDate: date("transfer_date").notNull(),
    referenceNumber: varchar("reference_number", { length: 100 }),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntriesTable.id,
      { onDelete: "restrict" },
    ),
    status: varchar("status", { length: 20 })
      .$type<TransferStatus>()
      .default("COMPLETED")
      .notNull(),
    performedByUserId: uuid("performed_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_transfers_source").on(table.sourceAccountId),
    index("idx_transfers_destination").on(table.destinationAccountId),
    index("idx_transfers_status").on(table.status),
    index("idx_transfers_date").on(table.transferDate),
  ],
);
