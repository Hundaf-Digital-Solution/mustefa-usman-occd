import {
  pgTable,
  uuid,
  varchar,
  numeric,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { chartOfAccountsTable } from "./chart-of-accounts.schema.js";
import { journalEntriesTable } from "./journals.schema.js";
import { type FinancialAccountType, type FinancialTxType } from "@occd/config";

/**
 * Financial Accounts Table - Provider-agnostic accounts for Cash Safes, Banks & Digital Wallets
 */
export const financialAccountsTable = pgTable(
  "financial_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    branchId: uuid("branch_id").references(() => branchesTable.id, {
      onDelete: "restrict",
    }),
    accountType: varchar("account_type", { length: 30 })
      .$type<FinancialAccountType>()
      .notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    institutionName: varchar("institution_name", { length: 100 }),
    accountIdentifier: varchar("account_identifier", { length: 100 }),
    glAccountId: uuid("gl_account_id")
      .notNull()
      .references(() => chartOfAccountsTable.id, { onDelete: "restrict" }),
    currentBalance: numeric("current_balance", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    currency: varchar("currency", { length: 3 }).default("ETB").notNull(),
    isCentral: boolean("is_central").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_fin_accounts_branch").on(table.branchId),
    index("idx_fin_accounts_type").on(table.accountType),
    index("idx_fin_accounts_gl").on(table.glAccountId),
    index("idx_fin_accounts_active").on(table.isActive),
  ],
);

/**
 * Financial Account Transactions Table - Transaction ledger for cash and bank operations
 */
export const financialAccountTransactionsTable = pgTable(
  "financial_account_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    financialAccountId: uuid("financial_account_id")
      .notNull()
      .references(() => financialAccountsTable.id, { onDelete: "restrict" }),
    journalEntryId: uuid("journal_entry_id")
      .notNull()
      .references(() => journalEntriesTable.id, { onDelete: "restrict" }),
    transactionType: varchar("transaction_type", { length: 30 })
      .$type<FinancialTxType>()
      .notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    runningBalance: numeric("running_balance", {
      precision: 12,
      scale: 2,
    }).notNull(),
    sourceReference: varchar("source_reference", { length: 100 }).notNull(),
    reconciled: boolean("reconciled").default(false).notNull(),
    reconciliationId: uuid("reconciliation_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_fin_tx_account").on(table.financialAccountId),
    index("idx_fin_tx_journal").on(table.journalEntryId),
    index("idx_fin_tx_created_at").on(table.createdAt),
    index("idx_fin_tx_reconciled").on(table.reconciled),
  ],
);
