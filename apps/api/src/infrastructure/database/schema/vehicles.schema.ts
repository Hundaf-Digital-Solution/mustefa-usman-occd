import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { VEHICLE_STATUS, type VehicleStatus } from "@occd/config";
import { branchesTable } from "./branches.schema.js";

/**
 * Vehicles Table - Delivery fleet assigned to branch distribution hubs
 */
export const vehiclesTable = pgTable(
  "vehicles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 50 }).notNull().unique(),
    plateNumber: varchar("plate_number", { length: 50 }).notNull().unique(),
    model: varchar("model", { length: 100 }),
    capacityCrates: integer("capacity_crates").default(100).notNull(),
    status: varchar("status", { length: 50 })
      .$type<VehicleStatus>()
      .default(VEHICLE_STATUS.ACTIVE)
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
    index("vehicles_branch_idx").on(table.branchId),
    index("vehicles_code_idx").on(table.code),
    index("vehicles_plate_number_idx").on(table.plateNumber),
    index("vehicles_status_idx").on(table.status),
  ],
);

export type VehicleRow = typeof vehiclesTable.$inferSelect;
export type NewVehicleRow = typeof vehiclesTable.$inferInsert;
