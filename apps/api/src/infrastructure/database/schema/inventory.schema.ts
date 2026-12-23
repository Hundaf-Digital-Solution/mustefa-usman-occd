import {
  pgTable,
  uuid,
  varchar,
  integer,
  text,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { vehiclesTable } from "./vehicles.schema.js";
import { productVariantsTable } from "./products.schema.js";
import { usersTable } from "./users.schema.js";
import { type StockMovementType } from "@occd/config";

/**
 * Warehouse Inventory Balances - Real-time cached stock per branch warehouse & variant
 */
export const inventoryWarehouseBalancesTable = pgTable(
  "inventory_warehouse_balances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityOnHand: integer("quantity_on_hand").default(0).notNull(),
    quantityReserved: integer("quantity_reserved").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("uq_warehouse_balance_branch_variant").on(
      table.branchId,
      table.variantId,
    ),
    index("idx_warehouse_balance_branch").on(table.branchId),
    index("idx_warehouse_balance_variant").on(table.variantId),
  ],
);

/**
 * Vehicle Mobile Inventory Balances - Real-time cached stock loaded on delivery vehicles
 */
export const inventoryVehicleBalancesTable = pgTable(
  "inventory_vehicle_balances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehiclesTable.id, { onDelete: "restrict" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityOnHand: integer("quantity_on_hand").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("uq_vehicle_balance_vehicle_variant").on(
      table.vehicleId,
      table.variantId,
    ),
    index("idx_vehicle_balance_vehicle").on(table.vehicleId),
    index("idx_vehicle_balance_variant").on(table.variantId),
  ],
);

/**
 * Inventory Movements - Append-only immutable audit trail for all stock transactions
 */
export const inventoryMovementsTable = pgTable(
  "inventory_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    movementType: varchar("movement_type", { length: 50 })
      .$type<StockMovementType>()
      .notNull(),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityDelta: integer("quantity_delta").notNull(),
    sourceBranchId: uuid("source_branch_id").references(
      () => branchesTable.id,
      { onDelete: "restrict" },
    ),
    sourceVehicleId: uuid("source_vehicle_id").references(
      () => vehiclesTable.id,
      { onDelete: "restrict" },
    ),
    destinationBranchId: uuid("destination_branch_id").references(
      () => branchesTable.id,
      { onDelete: "restrict" },
    ),
    destinationVehicleId: uuid("destination_vehicle_id").references(
      () => vehiclesTable.id,
      { onDelete: "restrict" },
    ),
    performedByUserId: uuid("performed_by_user_id").references(
      () => usersTable.id,
      { onDelete: "restrict" },
    ),
    referenceType: varchar("reference_type", { length: 50 }),
    referenceId: uuid("reference_id"),
    batchNumber: varchar("batch_number", { length: 100 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_inventory_movements_variant").on(table.variantId),
    index("idx_inventory_movements_type").on(table.movementType),
    index("idx_inventory_movements_created_at").on(table.createdAt),
    index("idx_inventory_movements_ref").on(table.referenceId),
    index("idx_inventory_movements_source_branch").on(table.sourceBranchId),
    index("idx_inventory_movements_dest_branch").on(table.destinationBranchId),
  ],
);

export type WarehouseBalanceRow =
  typeof inventoryWarehouseBalancesTable.$inferSelect;
export type VehicleBalanceRow =
  typeof inventoryVehicleBalancesTable.$inferSelect;
export type InventoryMovementRow = typeof inventoryMovementsTable.$inferSelect;
export type NewInventoryMovementRow =
  typeof inventoryMovementsTable.$inferInsert;
