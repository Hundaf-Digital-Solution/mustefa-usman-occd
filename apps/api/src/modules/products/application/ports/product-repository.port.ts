import { ProductEntity } from "../../domain/product.entity.js";
import { ProductVariantEntity } from "../../domain/product-variant.entity.js";
import { CategoryEntity } from "../../domain/category.entity.js";
import { BrandEntity } from "../../domain/brand.entity.js";
import {
  ProductFilterOptions,
  PaginatedResult,
} from "../../domain/product.types.js";

/**
 * Composite Product view including related Category, Brand, and Variants
 */
export interface ProductAggregate {
  product: ProductEntity;
  category?: CategoryEntity | null;
  brand?: BrandEntity | null;
  variants: ProductVariantEntity[];
}

/**
 * Port for Product and Product Variant persistence operations
 * Clean Architecture Application Port - Interface only, no database coupling
 */
export interface ProductRepositoryPort {
  /**
   * Finds a product entity by its unique UUID
   */
  findById(id: string): Promise<ProductEntity | null>;

  /**
   * Finds a product by its unique UUID along with associated category, brand, and variants
   */
  findByIdWithDetails(id: string): Promise<ProductAggregate | null>;

  /**
   * Finds a product entity by its unique code (e.g. "CC_REG")
   */
  findByCode(code: string): Promise<ProductEntity | null>;

  /**
   * Queries and returns a paginated list of products matching filter criteria
   */
  list(
    filter: ProductFilterOptions,
  ): Promise<PaginatedResult<ProductAggregate>>;

  /**
   * Persists a newly created product
   */
  create(product: ProductEntity): Promise<ProductEntity>;

  /**
   * Updates an existing product entity
   */
  update(product: ProductEntity): Promise<ProductEntity>;

  /**
   * Finds a product variant by its unique UUID
   */
  findVariantById(id: string): Promise<ProductVariantEntity | null>;

  /**
   * Finds a product variant by its unique SKU (e.g. "CC-RGB-350")
   */
  findVariantBySku(sku: string): Promise<ProductVariantEntity | null>;

  /**
   * Lists all variants associated with a given product ID
   */
  listVariantsByProductId(
    productId: string,
    filter?: { isActive?: boolean },
  ): Promise<ProductVariantEntity[]>;

  /**
   * Persists a newly created product variant
   */
  createVariant(variant: ProductVariantEntity): Promise<ProductVariantEntity>;

  /**
   * Updates an existing product variant
   */
  updateVariant(variant: ProductVariantEntity): Promise<ProductVariantEntity>;
}
