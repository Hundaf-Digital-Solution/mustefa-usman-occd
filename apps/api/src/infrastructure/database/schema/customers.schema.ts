import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";

/**
 * Customers Table - Retailers, kiosks, cafes, and bulk buyers with credit tracking
 */
export const customersTable = pgTable(
  "customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 150 }).notNull(),
    businessName: varchar("business_name", { length: 150 }),
    phone: varchar("phone", { length: 50 }).notNull(),
    alternatePhone: varchar("alternate_phone", { length: 50 }),
    address: text("address"),
    creditLimit: numeric("credit_limit", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    currentCreditBalance: numeric("current_credit_balance", {
      precision: 12,
      scale: 2,
    })
      .default("0.00")
      .notNull(),
    advanceBalance: numeric("advance_balance", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("customers_branch_idx").on(table.branchId),
    index("customers_phone_idx").on(table.phone),
    index("customers_business_name_idx").on(table.businessName),
  ],
);

export type CustomerRow = typeof customersTable.$inferSelect;
export type NewCustomerRow = typeof customersTable.$inferInsert;
