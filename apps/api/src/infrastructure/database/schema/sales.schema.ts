import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { vehiclesTable } from "./vehicles.schema.js";
import { driversTable } from "./drivers.schema.js";
import { usersTable } from "./users.schema.js";
import { customersTable } from "./customers.schema.js";
import { productVariantsTable } from "./products.schema.js";
import { type SalesChannel } from "@occd/config";

/**
 * Sales Table - Sales transactions supporting Vehicle Direct-Store Delivery & Branch Counter channels
 */
export const salesTable = pgTable(
  "sales",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    saleNumber: varchar("sale_number", { length: 64 }).notNull().unique(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    channel: varchar("channel", { length: 50 }).$type<SalesChannel>().notNull(),
    vehicleId: uuid("vehicle_id").references(() => vehiclesTable.id, {
      onDelete: "restrict",
    }),
    driverId: uuid("driver_id").references(() => driversTable.id, {
      onDelete: "restrict",
    }),
    soldByUserId: uuid("sold_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customersTable.id, { onDelete: "restrict" }),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    discountAmount: numeric("discount_amount", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    netAmount: numeric("net_amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    outstandingAmount: numeric("outstanding_amount", {
      precision: 12,
      scale: 2,
    })
      .default("0.00")
      .notNull(),
    paymentStatus: varchar("payment_status", { length: 50 })
      .default("PENDING")
      .notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_sales_branch").on(table.branchId),
    index("idx_sales_channel").on(table.channel),
    index("idx_sales_customer").on(table.customerId),
    index("idx_sales_sold_by").on(table.soldByUserId),
    index("idx_sales_vehicle").on(table.vehicleId),
    index("idx_sales_driver").on(table.driverId),
    index("idx_sales_sale_number").on(table.saleNumber),
    index("idx_sales_created_at").on(table.createdAt),
  ],
);

/**
 * Sale Items Table - Line items for sales transactions linking to specific product variants
 */
export const saleItemsTable = pgTable(
  "sale_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => salesTable.id, { onDelete: "restrict" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_sale_items_sale").on(table.saleId),
    index("idx_sale_items_variant").on(table.variantId),
  ],
);

export type SaleRow = typeof salesTable.$inferSelect;
export type NewSaleRow = typeof salesTable.$inferInsert;
export type SaleItemRow = typeof saleItemsTable.$inferSelect;
export type NewSaleItemRow = typeof saleItemsTable.$inferInsert;
