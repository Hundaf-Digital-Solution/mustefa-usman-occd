import { eq, ilike, or, and, count, inArray, desc, asc } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import {
  productsTable,
  productVariantsTable,
  ProductRow,
  ProductVariantRow,
  ProductCategoryRow,
  BrandRow,
} from "../../../infrastructure/database/schema/products.schema.js";

type ProductWithRelations = ProductRow & {
  category?: ProductCategoryRow | null;
  brand?: BrandRow | null;
  variants?: ProductVariantRow[];
};
import {
  ProductRepositoryPort,
  ProductAggregate,
} from "../application/ports/product-repository.port.js";
import { ProductEntity } from "../domain/product.entity.js";
import { ProductVariantEntity } from "../domain/product-variant.entity.js";
import { CategoryEntity } from "../domain/category.entity.js";
import { BrandEntity } from "../domain/brand.entity.js";
import { ProductFilterOptions, PaginatedResult } from "../domain/product.types.js";

/**
 * Drizzle ORM implementation of ProductRepositoryPort
 */
export class DrizzleProductRepository implements ProductRepositoryPort {
  constructor(private readonly db: DatabaseInstance) {}

  async findById(id: string): Promise<ProductEntity | null> {
    const row = await this.db.query.productsTable.findFirst({
      where: (p, { eq }) => eq(p.id, id),
    });

    if (!row) return null;
    return this.mapToProductEntity(row);
  }

  async findByIdWithDetails(id: string): Promise<ProductAggregate | null> {
    const row = await this.db.query.productsTable.findFirst({
      where: (p, { eq }) => eq(p.id, id),
      with: {
        category: true,
        brand: true,
        variants: true,
      },
    });

    if (!row) return null;
    return this.mapToProductAggregate(row);
  }

  async findByCode(code: string): Promise<ProductEntity | null> {
    const normalized = code.trim();
    const row = await this.db.query.productsTable.findFirst({
      where: (p, { eq }) => eq(p.code, normalized),
    });

    if (!row) return null;
    return this.mapToProductEntity(row);
  }

  async list(filter: ProductFilterOptions): Promise<PaginatedResult<ProductAggregate>> {
    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(100, Math.max(1, filter.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filter.categoryId) {
      conditions.push(eq(productsTable.categoryId, filter.categoryId));
    }

    if (filter.brandId) {
      conditions.push(eq(productsTable.brandId, filter.brandId));
    }

    if (filter.isActive !== undefined) {
      conditions.push(eq(productsTable.isActive, filter.isActive));
    }

    if (filter.search) {
      const term = `%${filter.search.trim()}%`;
      conditions.push(
        or(
          ilike(productsTable.name, term),
          ilike(productsTable.code, term)
        )!
      );
    }

    if (filter.packagingType) {
      const matchingProductIdsSubquery = this.db
        .select({ productId: productVariantsTable.productId })
        .from(productVariantsTable)
        .where(eq(productVariantsTable.packagingType, filter.packagingType.trim()));

      conditions.push(inArray(productsTable.id, matchingProductIdsSubquery));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Count total matching records
    const [countResult] = await this.db
      .select({ count: count() })
      .from(productsTable)
      .where(whereClause);

    const total = Number(countResult?.count || 0);
    const totalPages = Math.ceil(total / limit);

    if (total === 0) {
      return {
        items: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
      };
    }

    // Determine sorting
    let orderByClause;
    const sortOrder = filter.sortOrder === "asc" ? asc : desc;
    if (filter.sortBy === "code") {
      orderByClause = sortOrder(productsTable.code);
    } else if (filter.sortBy === "name") {
      orderByClause = sortOrder(productsTable.name);
    } else {
      orderByClause = sortOrder(productsTable.createdAt);
    }

    // Retrieve paginated records with relations
    const rows = await this.db.query.productsTable.findMany({
      where: whereClause,
      limit,
      offset,
      orderBy: orderByClause,
      with: {
        category: true,
        brand: true,
        variants: true,
      },
    });

    const items = rows.map((row) => this.mapToProductAggregate(row));

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async create(product: ProductEntity): Promise<ProductEntity> {
    const primitives = product.toPrimitives();

    const [inserted] = await this.db
      .insert(productsTable)
      .values({
        id: primitives.id,
        categoryId: primitives.categoryId,
        brandId: primitives.brandId,
        code: primitives.code,
        name: primitives.name,
        description: primitives.description,
        isActive: primitives.isActive,
        createdAt: primitives.createdAt,
        updatedAt: primitives.updatedAt,
      })
      .returning();

    return this.mapToProductEntity(inserted!);
  }

  async update(product: ProductEntity): Promise<ProductEntity> {
    const primitives = product.toPrimitives();

    const [updated] = await this.db
      .update(productsTable)
      .set({
        categoryId: primitives.categoryId,
        brandId: primitives.brandId,
        name: primitives.name,
        description: primitives.description,
        isActive: primitives.isActive,
        updatedAt: primitives.updatedAt,
      })
      .where(eq(productsTable.id, primitives.id))
      .returning();

    if (!updated) {
      throw new Error(`Product with ID ${primitives.id} not found for update`);
    }

    return this.mapToProductEntity(updated);
  }

  async findVariantById(id: string): Promise<ProductVariantEntity | null> {
    const row = await this.db.query.productVariantsTable.findFirst({
      where: (v, { eq }) => eq(v.id, id),
    });

    if (!row) return null;
    return this.mapToVariantEntity(row);
  }

  async findVariantBySku(sku: string): Promise<ProductVariantEntity | null> {
    const normalized = sku.trim();
    const row = await this.db.query.productVariantsTable.findFirst({
      where: (v, { eq }) => eq(v.sku, normalized),
    });

    if (!row) return null;
    return this.mapToVariantEntity(row);
  }

  async listVariantsByProductId(
    productId: string,
    filter?: { isActive?: boolean }
  ): Promise<ProductVariantEntity[]> {
    const conditions = [eq(productVariantsTable.productId, productId)];

    if (filter?.isActive !== undefined) {
      conditions.push(eq(productVariantsTable.isActive, filter.isActive));
    }

    const rows = await this.db
      .select()
      .from(productVariantsTable)
      .where(and(...conditions))
      .orderBy(asc(productVariantsTable.name));

    return rows.map((row) => this.mapToVariantEntity(row));
  }

  async createVariant(variant: ProductVariantEntity): Promise<ProductVariantEntity> {
    const primitives = variant.toPrimitives();

    const [inserted] = await this.db
      .insert(productVariantsTable)
      .values({
        id: primitives.id,
        productId: primitives.productId,
        sku: primitives.sku,
        name: primitives.name,
        sizeVolume: primitives.sizeVolume,
        packagingType: primitives.packagingType,
        unitsPerCrate: primitives.unitsPerCrate,
        unitPrice: primitives.unitPrice,
        supplierProductCode: primitives.supplierProductCode,
        containerVolumeMl: primitives.containerVolumeMl,
        isReturnable: primitives.isReturnable,
        crateDepositPrice: primitives.crateDepositPrice,
        bottleDepositPrice: primitives.bottleDepositPrice,
        isActive: primitives.isActive,
        createdAt: primitives.createdAt,
        updatedAt: primitives.updatedAt,
      })
      .returning();

    return this.mapToVariantEntity(inserted!);
  }

  async updateVariant(variant: ProductVariantEntity): Promise<ProductVariantEntity> {
    const primitives = variant.toPrimitives();

    const [updated] = await this.db
      .update(productVariantsTable)
      .set({
        name: primitives.name,
        sizeVolume: primitives.sizeVolume,
        packagingType: primitives.packagingType,
        unitsPerCrate: primitives.unitsPerCrate,
        unitPrice: primitives.unitPrice,
        supplierProductCode: primitives.supplierProductCode,
        containerVolumeMl: primitives.containerVolumeMl,
        isReturnable: primitives.isReturnable,
        crateDepositPrice: primitives.crateDepositPrice,
        bottleDepositPrice: primitives.bottleDepositPrice,
        isActive: primitives.isActive,
        updatedAt: primitives.updatedAt,
      })
      .where(eq(productVariantsTable.id, primitives.id))
      .returning();

    if (!updated) {
      throw new Error(`Variant with ID ${primitives.id} not found for update`);
    }

    return this.mapToVariantEntity(updated);
  }

  private mapToProductEntity(row: ProductRow): ProductEntity {
    return ProductEntity.reconstitute({
      id: row.id,
      categoryId: row.categoryId,
      brandId: row.brandId,
      code: row.code,
      name: row.name,
      description: row.description,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  private mapToVariantEntity(row: ProductVariantRow): ProductVariantEntity {
    return ProductVariantEntity.reconstitute({
      id: row.id,
      productId: row.productId,
      sku: row.sku,
      name: row.name,
      sizeVolume: row.sizeVolume,
      packagingType: row.packagingType,
      unitsPerCrate: row.unitsPerCrate,
      unitPrice: row.unitPrice,
      supplierProductCode: row.supplierProductCode,
      containerVolumeMl: row.containerVolumeMl,
      isReturnable: row.isReturnable,
      crateDepositPrice: row.crateDepositPrice,
      bottleDepositPrice: row.bottleDepositPrice,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  private mapToProductAggregate(row: ProductWithRelations): ProductAggregate {
    return {
      product: this.mapToProductEntity(row),
      category: row.category
        ? CategoryEntity.reconstitute({
            id: row.category.id,
            code: row.category.code,
            name: row.category.name,
            description: row.category.description,
            isActive: row.category.isActive,
            createdAt: row.category.createdAt,
            updatedAt: row.category.updatedAt,
          })
        : null,
      brand: row.brand
        ? BrandEntity.reconstitute({
            id: row.brand.id,
            code: row.brand.code,
            name: row.brand.name,
            description: row.brand.description,
            isActive: row.brand.isActive,
            createdAt: row.brand.createdAt,
            updatedAt: row.brand.updatedAt,
          })
        : null,
      variants: Array.isArray(row.variants)
        ? row.variants.map((v: ProductVariantRow) => this.mapToVariantEntity(v))
        : [],
    };
  }
}
