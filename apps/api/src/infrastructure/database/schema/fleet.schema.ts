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
  VEHICLE_LOADING_STATUS,
  type VehicleLoadingStatus,
  type VehicleReturnType,
} from "@occd/config";
import { branchesTable } from "./branches.schema.js";
import { vehiclesTable } from "./vehicles.schema.js";
import { driversTable } from "./drivers.schema.js";
import { usersTable } from "./users.schema.js";
import { productVariantsTable } from "./products.schema.js";

/**
 * Vehicle Loading Documents Table
 *
 * Header record representing inventory dispatch from warehouse to a mobile delivery vehicle.
 */
export const vehicleLoadingDocumentsTable = pgTable(
  "vehicle_loading_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentNumber: varchar("document_number", { length: 50 })
      .notNull()
      .unique(),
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
      .$type<VehicleLoadingStatus>()
      .default(VEHICLE_LOADING_STATUS.DRAFT)
      .notNull(),
    totalCrates: integer("total_crates").default(0).notNull(),
    totalBaseUnits: integer("total_base_units").default(0).notNull(),
    loadedByUserId: uuid("loaded_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    confirmedByUserId: uuid("confirmed_by_user_id").references(
      () => usersTable.id,
      { onDelete: "restrict" },
    ),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_loading_doc_number").on(table.documentNumber),
    index("idx_loading_doc_branch").on(table.branchId),
    index("idx_loading_doc_vehicle").on(table.vehicleId),
    index("idx_loading_doc_driver").on(table.driverId),
    index("idx_loading_doc_status").on(table.status),
    index("idx_loading_doc_created_at").on(table.createdAt),
  ],
);

/**
 * Vehicle Loading Lines Table
 *
 * Multi-item lines detailing product variants, crates, loose units, and base units loaded on vehicle.
 */
export const vehicleLoadingLinesTable = pgTable(
  "vehicle_loading_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    loadingDocumentId: uuid("loading_document_id")
      .notNull()
      .references(() => vehicleLoadingDocumentsTable.id, {
        onDelete: "cascade",
      }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    crates: integer("crates").default(0).notNull(),
    looseUnits: integer("loose_units").default(0).notNull(),
    totalUnits: integer("total_units").notNull(),
    batchNumber: varchar("batch_number", { length: 100 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_loading_lines_doc").on(table.loadingDocumentId),
    index("idx_loading_lines_variant").on(table.variantId),
  ],
);

/**
 * Vehicle Return Documents Table
 *
 * Header record representing evening return of mobile inventory and logging of breakage/damaged stock.
 */
export const vehicleReturnDocumentsTable = pgTable(
  "vehicle_return_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentNumber: varchar("document_number", { length: 50 })
      .notNull()
      .unique(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehiclesTable.id, { onDelete: "restrict" }),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => driversTable.id, { onDelete: "restrict" }),
    status: varchar("status", { length: 50 }).default("CONFIRMED").notNull(),
    totalSaleableUnits: integer("total_saleable_units").default(0).notNull(),
    totalDamagedUnits: integer("total_damaged_units").default(0).notNull(),
    receivedByUserId: uuid("received_by_user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_return_doc_number").on(table.documentNumber),
    index("idx_return_doc_branch").on(table.branchId),
    index("idx_return_doc_vehicle").on(table.vehicleId),
    index("idx_return_doc_driver").on(table.driverId),
    index("idx_return_doc_created_at").on(table.createdAt),
  ],
);

/**
 * Vehicle Return Lines Table
 *
 * Multi-item lines detailing returned inventory classified as SALEABLE or DAMAGED.
 */
export const vehicleReturnLinesTable = pgTable(
  "vehicle_return_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    returnDocumentId: uuid("return_document_id")
      .notNull()
      .references(() => vehicleReturnDocumentsTable.id, {
        onDelete: "cascade",
      }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    returnType: varchar("return_type", { length: 50 })
      .$type<VehicleReturnType>()
      .notNull(),
    crates: integer("crates").default(0).notNull(),
    looseUnits: integer("loose_units").default(0).notNull(),
    totalUnits: integer("total_units").notNull(),
    batchNumber: varchar("batch_number", { length: 100 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_return_lines_doc").on(table.returnDocumentId),
    index("idx_return_lines_variant").on(table.variantId),
    index("idx_return_lines_type").on(table.returnType),
  ],
);

export type VehicleLoadingDocumentRow =
  typeof vehicleLoadingDocumentsTable.$inferSelect;
export type NewVehicleLoadingDocumentRow =
  typeof vehicleLoadingDocumentsTable.$inferInsert;
export type VehicleLoadingLineRow =
  typeof vehicleLoadingLinesTable.$inferSelect;
export type NewVehicleLoadingLineRow =
  typeof vehicleLoadingLinesTable.$inferInsert;

export type VehicleReturnDocumentRow =
  typeof vehicleReturnDocumentsTable.$inferSelect;
export type NewVehicleReturnDocumentRow =
  typeof vehicleReturnDocumentsTable.$inferInsert;
export type VehicleReturnLineRow = typeof vehicleReturnLinesTable.$inferSelect;
export type NewVehicleReturnLineRow =
  typeof vehicleReturnLinesTable.$inferInsert;
