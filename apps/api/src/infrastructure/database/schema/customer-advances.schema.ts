import {
  pgTable,
  uuid,
  varchar,
  numeric,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { customersTable } from "./customers.schema.js";
import { paymentsTable } from "./payments.schema.js";
import { salesTable } from "./sales.schema.js";
import { usersTable } from "./users.schema.js";

export type CustomerAdvanceStatus = "ACTIVE" | "FULLY_CONSUMED";

/**
 * Customer Advances Table - Authoritative subledger records for prepayment liabilities (Account 2020)
 */
export const customerAdvancesTable = pgTable(
  "customer_advances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customersTable.id, { onDelete: "restrict" }),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => paymentsTable.id, { onDelete: "restrict" }),
    initialAmount: numeric("initial_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),
    consumedAmount: numeric("consumed_amount", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    remainingAmount: numeric("remaining_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),
    status: varchar("status", { length: 20 })
      .$type<CustomerAdvanceStatus>()
      .default("ACTIVE")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_customer_advances_customer").on(table.customerId),
    index("idx_customer_advances_payment").on(table.paymentId),
    index("idx_customer_advances_status").on(table.status),
    check("chk_advance_initial_positive", sql`initial_amount > 0`),
    check("chk_advance_remaining_non_negative", sql`remaining_amount >= 0`),
    check("chk_advance_consumed_non_negative", sql`consumed_amount >= 0`),
  ],
);

export type CustomerAdvanceRow = typeof customerAdvancesTable.$inferSelect;
export type NewCustomerAdvanceRow = typeof customerAdvancesTable.$inferInsert;

/**
 * Customer Advance Applications Table - Immutable audit trail of advance drawdowns against sales
 */
export const customerAdvanceApplicationsTable = pgTable(
  "customer_advance_applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    advanceId: uuid("advance_id")
      .notNull()
      .references(() => customerAdvancesTable.id, { onDelete: "restrict" }),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => salesTable.id, { onDelete: "restrict" }),
    appliedAmount: numeric("applied_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),
    appliedByUserId: uuid("applied_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    appliedAt: timestamp("applied_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_advance_apps_advance").on(table.advanceId),
    index("idx_advance_apps_sale").on(table.saleId),
    index("idx_advance_apps_applied_at").on(table.appliedAt),
    check("chk_advance_app_amount_positive", sql`applied_amount > 0`),
  ],
);

export type CustomerAdvanceApplicationRow =
  typeof customerAdvanceApplicationsTable.$inferSelect;
export type NewCustomerAdvanceApplicationRow =
  typeof customerAdvanceApplicationsTable.$inferInsert;
