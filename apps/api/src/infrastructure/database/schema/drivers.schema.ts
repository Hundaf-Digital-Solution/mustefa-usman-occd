import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users.schema.js";
import { branchesTable } from "./branches.schema.js";
import { vehiclesTable } from "./vehicles.schema.js";

/**
 * Drivers Table - Field sales drivers linked to user identities, branches, and assigned vehicles
 */
export const driversTable = pgTable(
  "drivers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    assignedVehicleId: uuid("assigned_vehicle_id").references(
      () => vehiclesTable.id,
      { onDelete: "set null" },
    ),
    licenseNumber: varchar("license_number", { length: 100 })
      .notNull()
      .unique(),
    licenseExpiry: timestamp("license_expiry", { withTimezone: true }),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("drivers_user_idx").on(table.userId),
    index("drivers_branch_idx").on(table.branchId),
    index("drivers_vehicle_idx").on(table.assignedVehicleId),
  ],
);

export type DriverRow = typeof driversTable.$inferSelect;
export type NewDriverRow = typeof driversTable.$inferInsert;
