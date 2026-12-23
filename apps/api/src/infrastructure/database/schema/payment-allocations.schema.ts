import {
  pgTable,
  uuid,
  numeric,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { paymentsTable } from "./payments.schema.js";
import { salesTable } from "./sales.schema.js";

/**
 * Payment Allocations Table - Multi-invoice settlement engine linkage
 */
export const paymentAllocationsTable = pgTable(
  "payment_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => paymentsTable.id, { onDelete: "cascade" }),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => salesTable.id, { onDelete: "cascade" }),
    allocatedAmount: numeric("allocated_amount", {
      precision: 12,
      scale: 2,
    }).notNull(),
    allocatedAt: timestamp("allocated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_allocations_payment").on(table.paymentId),
    index("idx_allocations_sale").on(table.saleId),
    index("idx_allocations_created_at").on(table.allocatedAt),
    check("chk_allocation_amount_positive", sql`allocated_amount > 0`),
  ],
);
