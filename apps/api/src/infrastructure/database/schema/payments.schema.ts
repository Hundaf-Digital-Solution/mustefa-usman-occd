import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { usersTable } from "./users.schema.js";
import { customersTable } from "./customers.schema.js";
import { salesTable } from "./sales.schema.js";
import { type PaymentMethod } from "@occd/config";

/**
 * Payments Table - Transactional payment receipts supporting Cash, Credit, Bank Transfer, and Mobile Money
 */
export const paymentsTable = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paymentNumber: varchar("payment_number", { length: 64 }).notNull().unique(),
    saleId: uuid("sale_id").references(() => salesTable.id, {
      onDelete: "restrict",
    }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customersTable.id, { onDelete: "restrict" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    receivedByUserId: uuid("received_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paymentMethod: varchar("payment_method", { length: 50 })
      .$type<PaymentMethod>()
      .notNull(),
    transactionReference: varchar("transaction_reference", { length: 150 }),
    notes: text("notes"),
    paymentDate: timestamp("payment_date", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_payments_sale").on(table.saleId),
    index("idx_payments_customer").on(table.customerId),
    index("idx_payments_branch").on(table.branchId),
    index("idx_payments_received_by").on(table.receivedByUserId),
    index("idx_payments_method").on(table.paymentMethod),
    index("idx_payments_payment_number").on(table.paymentNumber),
    index("idx_payments_date").on(table.paymentDate),
  ],
);

export type PaymentRow = typeof paymentsTable.$inferSelect;
export type NewPaymentRow = typeof paymentsTable.$inferInsert;
