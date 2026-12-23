import { eq, and, asc } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import {
  productVariantsTable,
  productsTable,
  productCategoriesTable,
  brandsTable,
  ProductVariantRow,
  ProductRow,
  ProductCategoryRow,
  BrandRow,
} from "../../../infrastructure/database/schema/products.schema.js";

type VariantWithProductRelations = ProductVariantRow & {
  product: ProductRow & {
    category?: ProductCategoryRow | null;
    brand?: BrandRow | null;
  };
};
import {
  ProductReadPort,
  ProductVariantReadModel,
} from "../application/ports/product-read.port.js";

/**
 * Drizzle ORM implementation of ProductReadPort
 *
 * Provides safe, optimized read access for downstream bounded contexts
 * (Inventory, Sales, Driver Loading, Reconciliation).
 */
export class DrizzleProductReadAdapter implements ProductReadPort {
  constructor(private readonly db: DatabaseInstance) {}

  async getVariantById(
    variantId: string,
  ): Promise<ProductVariantReadModel | null> {
    const row = await this.db.query.productVariantsTable.findFirst({
      where: (v) => eq(v.id, variantId),
      with: {
        product: {
          with: {
            category: true,
            brand: true,
          },
        },
      },
    });

    if (!row || !row.product) return null;
    return this.mapToReadModel(row);
  }

  async getVariantBySku(sku: string): Promise<ProductVariantReadModel | null> {
    const normalized = sku.trim();
    const row = await this.db.query.productVariantsTable.findFirst({
      where: (v) => eq(v.sku, normalized),
      with: {
        product: {
          with: {
            category: true,
            brand: true,
          },
        },
      },
    });

    if (!row || !row.product) return null;
    return this.mapToReadModel(row);
  }

  async getVariantsByIds(
    variantIds: string[],
  ): Promise<ProductVariantReadModel[]> {
    if (variantIds.length === 0) return [];

    const rows = await this.db.query.productVariantsTable.findMany({
      where: (v, { inArray }) => inArray(v.id, variantIds),
      with: {
        product: {
          with: {
            category: true,
            brand: true,
          },
        },
      },
    });

    return rows
      .filter((r) => r.product !== null && r.product !== undefined)
      .map((r) => this.mapToReadModel(r));
  }

  async getActiveCatalogVariants(): Promise<ProductVariantReadModel[]> {
    const rows = await this.db
      .select({
        variantId: productVariantsTable.id,
        productId: productsTable.id,
        productCode: productsTable.code,
        productName: productsTable.name,
        categoryId: productCategoriesTable.id,
        categoryCode: productCategoriesTable.code,
        categoryName: productCategoriesTable.name,
        brandId: brandsTable.id,
        brandCode: brandsTable.code,
        brandName: brandsTable.name,
        sku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
        packagingType: productVariantsTable.packagingType,
        sizeVolume: productVariantsTable.sizeVolume,
        unitsPerCrate: productVariantsTable.unitsPerCrate,
        unitPrice: productVariantsTable.unitPrice,
        supplierProductCode: productVariantsTable.supplierProductCode,
        containerVolumeMl: productVariantsTable.containerVolumeMl,
        isReturnable: productVariantsTable.isReturnable,
        crateDepositPrice: productVariantsTable.crateDepositPrice,
        bottleDepositPrice: productVariantsTable.bottleDepositPrice,
        variantActive: productVariantsTable.isActive,
        productActive: productsTable.isActive,
        categoryActive: productCategoriesTable.isActive,
        brandActive: brandsTable.isActive,
      })
      .from(productVariantsTable)
      .innerJoin(
        productsTable,
        eq(productVariantsTable.productId, productsTable.id),
      )
      .innerJoin(
        productCategoriesTable,
        eq(productsTable.categoryId, productCategoriesTable.id),
      )
      .innerJoin(brandsTable, eq(productsTable.brandId, brandsTable.id))
      .where(
        and(
          eq(productVariantsTable.isActive, true),
          eq(productsTable.isActive, true),
          eq(productCategoriesTable.isActive, true),
          eq(brandsTable.isActive, true),
        ),
      )
      .orderBy(asc(productsTable.name), asc(productVariantsTable.name));

    return rows.map((r) => ({
      variantId: r.variantId,
      productId: r.productId,
      productCode: r.productCode,
      productName: r.productName,
      categoryId: r.categoryId,
      categoryCode: r.categoryCode,
      categoryName: r.categoryName,
      brandId: r.brandId,
      brandCode: r.brandCode,
      brandName: r.brandName,
      sku: r.sku,
      variantName: r.variantName,
      packagingType: r.packagingType,
      sizeVolume: r.sizeVolume,
      unitsPerCrate: r.unitsPerCrate,
      unitPrice: r.unitPrice,
      supplierProductCode: r.supplierProductCode,
      containerVolumeMl: r.containerVolumeMl,
      isReturnable: r.isReturnable,
      crateDepositPrice: r.crateDepositPrice,
      bottleDepositPrice: r.bottleDepositPrice,
      isActive: true,
    }));
  }

  private mapToReadModel(
    row: VariantWithProductRelations,
  ): ProductVariantReadModel {
    const product = row.product;
    const category = product?.category;
    const brand = product?.brand;

    return {
      variantId: row.id,
      productId: product.id,
      productCode: product.code,
      productName: product.name,
      categoryId: category?.id || product.categoryId,
      categoryCode: category?.code || "",
      categoryName: category?.name || "",
      brandId: brand?.id || product.brandId,
      brandCode: brand?.code || "",
      brandName: brand?.name || "",
      sku: row.sku,
      variantName: row.name,
      packagingType: row.packagingType,
      sizeVolume: row.sizeVolume,
      unitsPerCrate: row.unitsPerCrate,
      unitPrice: row.unitPrice,
      supplierProductCode: row.supplierProductCode ?? null,
      containerVolumeMl: row.containerVolumeMl ?? null,
      isReturnable: row.isReturnable ?? true,
      crateDepositPrice: row.crateDepositPrice ?? "0.00",
      bottleDepositPrice: row.bottleDepositPrice ?? "0.00",
      isActive: row.isActive && (product?.isActive ?? true),
    };
  }
}
