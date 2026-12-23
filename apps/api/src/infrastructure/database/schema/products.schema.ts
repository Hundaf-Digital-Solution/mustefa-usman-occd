import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  numeric,
  index,
} from "drizzle-orm/pg-core";

/**
 * Product Categories (e.g., Returnable Glass Bottle (RGB), PET Plastic, Mineral Water)
 */
export const productCategoriesTable = pgTable(
  "product_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("product_categories_code_idx").on(table.code)],
);

/**
 * Beverage Brands (e.g., Coca-Cola, Sprite, Fanta, Ambo Wuha)
 */
export const brandsTable = pgTable(
  "brands",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("brands_code_idx").on(table.code)],
);

/**
 * Products (e.g., Coca-Cola Original, Sprite Lemon-Lime)
 */
export const productsTable = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => productCategoriesTable.id, { onDelete: "restrict" }),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brandsTable.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 150 }).notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("products_category_idx").on(table.categoryId),
    index("products_brand_idx").on(table.brandId),
    index("products_code_idx").on(table.code),
  ],
);

/**
 * Product Variants / Packaging Sizes (e.g., 350ml RGB Glass Bottle, 500ml PET Plastic)
 */
export const productVariantsTable = pgTable(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => productsTable.id, { onDelete: "restrict" }),
    sku: varchar("sku", { length: 64 }).notNull().unique(),
    name: varchar("name", { length: 150 }).notNull(),
    sizeVolume: varchar("size_volume", { length: 50 }).notNull(),
    packagingType: varchar("packaging_type", { length: 50 }).notNull(),
    unitsPerCrate: integer("units_per_crate").default(1).notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    supplierProductCode: varchar("supplier_product_code", { length: 50 }),
    containerVolumeMl: integer("container_volume_ml"),
    isReturnable: boolean("is_returnable").default(true).notNull(),
    crateDepositPrice: numeric("crate_deposit_price", {
      precision: 12,
      scale: 2,
    })
      .default("0.00")
      .notNull(),
    bottleDepositPrice: numeric("bottle_deposit_price", {
      precision: 12,
      scale: 2,
    })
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
    index("product_variants_product_idx").on(table.productId),
    index("product_variants_sku_idx").on(table.sku),
    index("product_variants_packaging_idx").on(table.packagingType),
    index("product_variants_supplier_code_idx").on(table.supplierProductCode),
  ],
);

export type ProductCategoryRow = typeof productCategoriesTable.$inferSelect;
export type BrandRow = typeof brandsTable.$inferSelect;
export type ProductRow = typeof productsTable.$inferSelect;
export type ProductVariantRow = typeof productVariantsTable.$inferSelect;
