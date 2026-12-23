import {
  pgTable,
  uuid,
  varchar,
  integer,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { vehiclesTable } from "./vehicles.schema.js";
import { driversTable } from "./drivers.schema.js";
import { usersTable } from "./users.schema.js";
import { productVariantsTable } from "./products.schema.js";
import { type StockTransferStatus, STOCK_TRANSFER_STATUS } from "@occd/config";

/**
 * Stock Transfers Table - Inter-Branch Transfer Orders with In-Transit State Isolation
 */
export const stockTransfersTable = pgTable(
  "stock_transfers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    transferNumber: varchar("transfer_number", { length: 50 })
      .notNull()
      .unique(),
    sourceBranchId: uuid("source_branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    destinationBranchId: uuid("destination_branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    status: varchar("status", { length: 30 })
      .$type<StockTransferStatus>()
      .default(STOCK_TRANSFER_STATUS.REQUESTED)
      .notNull(),
    vehicleId: uuid("vehicle_id").references(() => vehiclesTable.id, {
      onDelete: "set null",
    }),
    driverId: uuid("driver_id").references(() => driversTable.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    requestedByUserId: uuid("requested_by_user_id").references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    approvedByUserId: uuid("approved_by_user_id").references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    dispatchedByUserId: uuid("dispatched_by_user_id").references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    receivedByUserId: uuid("received_by_user_id").references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    requestedAt: timestamp("requested_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    dispatchedAt: timestamp("dispatched_at", { withTimezone: true }),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_stock_transfers_source").on(table.sourceBranchId),
    index("idx_stock_transfers_destination").on(table.destinationBranchId),
    index("idx_stock_transfers_status").on(table.status),
    index("idx_stock_transfers_created_at").on(table.createdAt),
    index("idx_stock_transfers_transfer_number").on(table.transferNumber),
  ],
);

/**
 * Stock Transfer Items Table - Individual product lines with requested, dispatched, received, and damaged units
 */
export const stockTransferItemsTable = pgTable(
  "stock_transfer_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    transferId: uuid("transfer_id")
      .notNull()
      .references(() => stockTransfersTable.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityRequested: integer("quantity_requested").notNull(),
    quantityDispatched: integer("quantity_dispatched").default(0).notNull(),
    quantityReceived: integer("quantity_received").default(0).notNull(),
    quantityDamaged: integer("quantity_damaged").default(0).notNull(),
    batchNumber: varchar("batch_number", { length: 100 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_stock_transfer_items_transfer").on(table.transferId),
    index("idx_stock_transfer_items_variant").on(table.variantId),
  ],
);

export type StockTransferRow = typeof stockTransfersTable.$inferSelect;
export type NewStockTransferRow = typeof stockTransfersTable.$inferInsert;
export type StockTransferItemRow = typeof stockTransferItemsTable.$inferSelect;
export type NewStockTransferItemRow =
  typeof stockTransferItemsTable.$inferInsert;
