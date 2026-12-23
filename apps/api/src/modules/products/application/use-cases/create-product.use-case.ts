import {
  ProductRepositoryPort,
  ProductAggregate,
} from "../ports/product-repository.port.js";
import { CategoryRepositoryPort } from "../ports/category-repository.port.js";
import { BrandRepositoryPort } from "../ports/brand-repository.port.js";
import { ProductEntity } from "../../domain/product.entity.js";
import { ProductVariantEntity } from "../../domain/product-variant.entity.js";
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from "../../../../shared/errors/app-error.js";

export interface CreateVariantInputItem {
  sku: string;
  name: string;
  sizeVolume: string;
  packagingType: string;
  unitsPerCrate?: number;
  unitPrice: string | number;
  supplierProductCode?: string | null;
  containerVolumeMl?: number | null;
  isReturnable?: boolean;
  crateDepositPrice?: string | number | null;
  bottleDepositPrice?: string | number | null;
  isActive?: boolean;
}

export interface CreateProductInput {
  categoryId: string;
  brandId: string;
  code: string;
  name: string;
  description?: string | null;
  variants?: CreateVariantInputItem[];
}

/**
 * Use case to create a new product along with optional initial packaging variants
 */
export class CreateProductUseCase {
  constructor(
    private readonly productRepository: ProductRepositoryPort,
    private readonly categoryRepository: CategoryRepositoryPort,
    private readonly brandRepository: BrandRepositoryPort,
  ) {}

  async execute(input: CreateProductInput): Promise<ProductAggregate> {
    const categoryId = input.categoryId?.trim();
    const brandId = input.brandId?.trim();
    const code = input.code?.trim();

    if (!categoryId) {
      throw new ValidationError("Category ID is required");
    }
    if (!brandId) {
      throw new ValidationError("Brand ID is required");
    }
    if (!code) {
      throw new ValidationError("Product code is required");
    }

    // 1. Verify category exists
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) {
      throw new NotFoundError(`Category with ID '${categoryId}' not found`);
    }

    // 2. Verify brand exists
    const brand = await this.brandRepository.findById(brandId);
    if (!brand) {
      throw new NotFoundError(`Brand with ID '${brandId}' not found`);
    }

    // 3. Check product code uniqueness
    const existingProduct = await this.productRepository.findByCode(code);
    if (existingProduct) {
      throw new ConflictError(`Product code '${code}' is already in use`);
    }

    // 4. Validate initial variants for internal duplicate SKUs and existing database SKUs
    if (input.variants && input.variants.length > 0) {
      const seenSkus = new Set<string>();
      for (const v of input.variants) {
        const skuNormalized = v.sku?.trim().toUpperCase();
        if (!skuNormalized) {
          throw new ValidationError("Variant SKU cannot be empty");
        }
        if (seenSkus.has(skuNormalized)) {
          throw new ConflictError(
            `Duplicate SKU '${v.sku}' provided in variants list`,
          );
        }
        seenSkus.add(skuNormalized);

        const existingVariant =
          await this.productRepository.findVariantBySku(skuNormalized);
        if (existingVariant) {
          throw new ConflictError(`Variant SKU '${v.sku}' is already in use`);
        }
      }
    }

    // 5. Construct ProductEntity (enforces intrinsic domain invariants)
    const productEntity = ProductEntity.create({
      categoryId,
      brandId,
      code,
      name: input.name,
      description: input.description,
    });

    // 6. Persist product
    const createdProduct = await this.productRepository.create(productEntity);

    // 7. Persist initial variants if provided
    const createdVariants: ProductVariantEntity[] = [];
    if (input.variants && input.variants.length > 0) {
      for (const v of input.variants) {
        const variantEntity = ProductVariantEntity.create({
          productId: createdProduct.id,
          sku: v.sku,
          name: v.name,
          sizeVolume: v.sizeVolume,
          packagingType: v.packagingType,
          unitsPerCrate: v.unitsPerCrate,
          unitPrice: v.unitPrice,
          supplierProductCode: v.supplierProductCode,
          containerVolumeMl: v.containerVolumeMl,
          isReturnable: v.isReturnable,
          crateDepositPrice: v.crateDepositPrice,
          bottleDepositPrice: v.bottleDepositPrice,
          isActive: v.isActive,
        });

        const createdVariant =
          await this.productRepository.createVariant(variantEntity);
        createdVariants.push(createdVariant);
      }
    }

    return {
      product: createdProduct,
      category,
      brand,
      variants: createdVariants,
    };
  }
}
