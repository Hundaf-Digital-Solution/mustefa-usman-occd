import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  boolean,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

/**
 * Suppliers Table - Global enterprise vendor registry for beverage manufacturers
 * (e.g., BGI Ethiopia, Coca-Cola Sabco, Harar Brewery, Bedele)
 */
export const suppliersTable = pgTable(
  "suppliers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 150 }).notNull(),
    tradeName: varchar("trade_name", { length: 150 }),
    tin: varchar("tin", { length: 50 }),
    contactPerson: varchar("contact_person", { length: 100 }),
    phone: varchar("phone", { length: 50 }).notNull(),
    email: varchar("email", { length: 150 }),
    address: text("address"),
    paymentTermsDays: integer("payment_terms_days").default(0).notNull(),
    creditLimit: numeric("credit_limit", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    currentPayableBalance: numeric("current_payable_balance", {
      precision: 15,
      scale: 2,
    })
      .default("0.00")
      .notNull(),
    advanceBalance: numeric("advance_balance", { precision: 15, scale: 2 })
      .default("0.00")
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
    index("suppliers_code_idx").on(table.code),
    index("suppliers_name_idx").on(table.name),
    index("suppliers_phone_idx").on(table.phone),
  ],
);

export type SupplierRow = typeof suppliersTable.$inferSelect;
export type NewSupplierRow = typeof suppliersTable.$inferInsert;
