import {
  pgTable,
  uuid,
  varchar,
  integer,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import {
  STOCK_SESSION_STATUS,
  type StockSessionStatus,
  STOCK_ALLOCATION_STATUS,
  type StockAllocationStatus,
} from "@occd/config";
import { branchesTable } from "./branches.schema.js";
import { vehiclesTable } from "./vehicles.schema.js";
import { driversTable } from "./drivers.schema.js";
import { usersTable } from "./users.schema.js";
import { vehicleLoadingDocumentsTable } from "./fleet.schema.js";
import { productVariantsTable } from "./products.schema.js";

/**
 * Daily Stock Sessions Table - Morning Load, Mid-Day Top-Up, Route Sales, and End-of-Day Empties Reconciliation
 */
export const dailyStockSessionsTable = pgTable(
  "daily_stock_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionNumber: varchar("session_number", { length: 50 }).notNull().unique(),
    sessionDate: varchar("session_date", { length: 10 }).notNull(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehiclesTable.id, { onDelete: "restrict" }),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => driversTable.id, { onDelete: "restrict" }),
    status: varchar("status", { length: 50 })
      .$type<StockSessionStatus>()
      .default(STOCK_SESSION_STATUS.OPEN)
      .notNull(),
    openingLoadingDocumentId: uuid("opening_loading_document_id").references(
      () => vehicleLoadingDocumentsTable.id,
      { onDelete: "set null" },
    ),
    totalMorningLoadedCrates: integer("total_morning_loaded_crates")
      .default(0)
      .notNull(),
    totalMorningLoadedUnits: integer("total_morning_loaded_units")
      .default(0)
      .notNull(),
    totalTopUpCrates: integer("total_topup_crates").default(0).notNull(),
    totalTopUpUnits: integer("total_topup_units").default(0).notNull(),
    totalSoldCrates: integer("total_sold_crates").default(0).notNull(),
    totalSoldUnits: integer("total_sold_units").default(0).notNull(),
    totalSalesAmount: integer("total_sales_amount").default(0).notNull(),
    totalReturnedSaleableCrates: integer("total_returned_saleable_crates")
      .default(0)
      .notNull(),
    totalReturnedSaleableUnits: integer("total_returned_saleable_units")
      .default(0)
      .notNull(),
    totalReturnedDamagedCrates: integer("total_returned_damaged_crates")
      .default(0)
      .notNull(),
    totalReturnedDamagedUnits: integer("total_returned_damaged_units")
      .default(0)
      .notNull(),
    expectedEmptiesBottles: integer("expected_empties_bottles")
      .default(0)
      .notNull(),
    returnedEmptiesBottles: integer("returned_empties_bottles")
      .default(0)
      .notNull(),
    emptiesDiscrepancyBottles: integer("empties_discrepancy_bottles")
      .default(0)
      .notNull(),
    stockDiscrepancyUnits: integer("stock_discrepancy_units")
      .default(0)
      .notNull(),
    cashCollected: integer("cash_collected").default(0).notNull(),
    bankCollected: integer("bank_collected").default(0).notNull(),
    telebirrCollected: integer("telebirr_collected").default(0).notNull(),
    notes: text("notes"),
    openedByUserId: uuid("opened_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    closedByUserId: uuid("closed_by_user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    openedAt: timestamp("opened_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_daily_stock_sessions_number").on(table.sessionNumber),
    index("idx_daily_stock_sessions_date").on(table.sessionDate),
    index("idx_daily_stock_sessions_branch").on(table.branchId),
    index("idx_daily_stock_sessions_vehicle").on(table.vehicleId),
    index("idx_daily_stock_sessions_driver").on(table.driverId),
    index("idx_daily_stock_sessions_status").on(table.status),
    index("idx_daily_stock_sessions_opened_at").on(table.openedAt),
  ],
);

/**
 * Daily Stock Session Items Table - Variant Snapshot & Reconciliation Lines
 */
export const dailyStockSessionItemsTable = pgTable(
  "daily_stock_session_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => dailyStockSessionsTable.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    morningLoadedUnits: integer("morning_loaded_units").default(0).notNull(),
    topUpUnits: integer("topup_units").default(0).notNull(),
    soldUnits: integer("sold_units").default(0).notNull(),
    returnedSaleableUnits: integer("returned_saleable_units")
      .default(0)
      .notNull(),
    returnedDamagedUnits: integer("returned_damaged_units")
      .default(0)
      .notNull(),
    stockDiscrepancyUnits: integer("stock_discrepancy_units")
      .default(0)
      .notNull(),
    notes: text("notes"),
  },
  (table) => [
    index("idx_daily_stock_session_items_session").on(table.sessionId),
    index("idx_daily_stock_session_items_variant").on(table.variantId),
  ],
);

/**
 * Stock Allocation Requests Table - Mid-Day Field Top-Up Requests
 */
export const stockAllocationRequestsTable = pgTable(
  "stock_allocation_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestNumber: varchar("request_number", { length: 50 }).notNull().unique(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => dailyStockSessionsTable.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehiclesTable.id, { onDelete: "restrict" }),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => driversTable.id, { onDelete: "restrict" }),
    status: varchar("status", { length: 50 })
      .$type<StockAllocationStatus>()
      .default(STOCK_ALLOCATION_STATUS.REQUESTED)
      .notNull(),
    loadingDocumentId: uuid("loading_document_id").references(
      () => vehicleLoadingDocumentsTable.id,
      { onDelete: "set null" },
    ),
    totalCrates: integer("total_crates").default(0).notNull(),
    totalUnits: integer("total_units").default(0).notNull(),
    requestedByUserId: uuid("requested_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    reviewedByUserId: uuid("reviewed_by_user_id").references(
      () => usersTable.id,
      {
        onDelete: "set null",
      },
    ),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_stock_allocations_number").on(table.requestNumber),
    index("idx_stock_allocations_session").on(table.sessionId),
    index("idx_stock_allocations_branch").on(table.branchId),
    index("idx_stock_allocations_vehicle").on(table.vehicleId),
    index("idx_stock_allocations_driver").on(table.driverId),
    index("idx_stock_allocations_status").on(table.status),
    index("idx_stock_allocations_created_at").on(table.createdAt),
  ],
);

/**
 * Stock Allocation Lines Table - Requested & Approved Product Quantities
 */
export const stockAllocationLinesTable = pgTable(
  "stock_allocation_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => stockAllocationRequestsTable.id, {
        onDelete: "cascade",
      }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    requestedCrates: integer("requested_crates").default(0).notNull(),
    requestedLooseUnits: integer("requested_loose_units").default(0).notNull(),
    requestedTotalUnits: integer("requested_total_units").default(0).notNull(),
    approvedTotalUnits: integer("approved_total_units"),
  },
  (table) => [
    index("idx_stock_allocation_lines_request").on(table.requestId),
    index("idx_stock_allocation_lines_variant").on(table.variantId),
  ],
);

export type DailyStockSessionRow = typeof dailyStockSessionsTable.$inferSelect;
export type DailyStockSessionInsert =
  typeof dailyStockSessionsTable.$inferInsert;
export type DailyStockSessionItemRow =
  typeof dailyStockSessionItemsTable.$inferSelect;
export type DailyStockSessionItemInsert =
  typeof dailyStockSessionItemsTable.$inferInsert;
export type StockAllocationRequestRow =
  typeof stockAllocationRequestsTable.$inferSelect;
export type StockAllocationRequestInsert =
  typeof stockAllocationRequestsTable.$inferInsert;
export type StockAllocationLineRow =
  typeof stockAllocationLinesTable.$inferSelect;
export type StockAllocationLineInsert =
  typeof stockAllocationLinesTable.$inferInsert;
