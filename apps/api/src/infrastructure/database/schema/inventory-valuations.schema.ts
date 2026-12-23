import {
  pgTable,
  uuid,
  numeric,
  integer,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { productVariantsTable } from "./products.schema.js";

/**
 * Inventory Valuations Table - Moving Weighted Average Cost (AVCO) ledger
 * Tracks real-time acquisition cost and inventory asset valuation per branch per variant.
 */
export const inventoryValuationsTable = pgTable(
  "inventory_valuations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityOnHand: integer("quantity_on_hand").default(0).notNull(),
    totalCostValue: numeric("total_cost_value", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    averageUnitCost: numeric("average_unit_cost", { precision: 15, scale: 4 })
      .default("0.0000")
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("inventory_valuations_branch_variant_uidx").on(
      table.branchId,
      table.variantId,
    ),
    index("inventory_valuations_branch_idx").on(table.branchId),
    index("inventory_valuations_variant_idx").on(table.variantId),
  ],
);

export type InventoryValuationRow =
  typeof inventoryValuationsTable.$inferSelect;
export type NewInventoryValuationRow =
  typeof inventoryValuationsTable.$inferInsert;
