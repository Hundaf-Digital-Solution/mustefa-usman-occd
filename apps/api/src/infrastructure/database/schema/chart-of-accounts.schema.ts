import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { type AccountCategory, type NormalBalance } from "@occd/config";

/**
 * Chart of Accounts Table - Unified organization-wide ledger account directory
 */
export const chartOfAccountsTable = pgTable(
  "chart_of_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 10 }).notNull().unique(),
    name: varchar("name", { length: 150 }).notNull(),
    category: varchar("category", { length: 20 })
      .$type<AccountCategory>()
      .notNull(),
    normalBalance: varchar("normal_balance", { length: 10 })
      .$type<NormalBalance>()
      .notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_coa_category").on(table.category),
    index("idx_coa_code").on(table.code),
    index("idx_coa_is_active").on(table.isActive),
  ],
);
