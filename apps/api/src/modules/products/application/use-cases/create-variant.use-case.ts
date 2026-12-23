import { ProductRepositoryPort } from "../ports/product-repository.port.js";
import { ProductVariantEntity } from "../../domain/product-variant.entity.js";
import {
  NotFoundError,
  ConflictError,
  ValidationError,
} from "../../../../shared/errors/app-error.js";

export interface CreateVariantInput {
  productId: string;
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

/**
 * Use case to create a new variant / packaging SKU under an existing product
 */
export class CreateVariantUseCase {
  constructor(private readonly productRepository: ProductRepositoryPort) {}

  async execute(input: CreateVariantInput): Promise<ProductVariantEntity> {
    const productId = input.productId?.trim();
    const sku = input.sku?.trim();

    if (!productId) {
      throw new ValidationError("Product ID is required");
    }
    if (!sku) {
      throw new ValidationError("Variant SKU is required");
    }

    // 1. Verify parent product exists
    const parentProduct = await this.productRepository.findById(productId);
    if (!parentProduct) {
      throw new NotFoundError(
        `Parent product with ID '${productId}' not found`,
      );
    }

    // 2. Check SKU uniqueness
    const existingVariant = await this.productRepository.findVariantBySku(sku);
    if (existingVariant) {
      throw new ConflictError(`Variant SKU '${sku}' is already in use`);
    }

    // 3. Construct ProductVariantEntity (validates intrinsic domain invariants)
    const variantEntity = ProductVariantEntity.create({
      productId,
      sku,
      name: input.name,
      sizeVolume: input.sizeVolume,
      packagingType: input.packagingType,
      unitsPerCrate: input.unitsPerCrate,
      unitPrice: input.unitPrice,
      supplierProductCode: input.supplierProductCode,
      containerVolumeMl: input.containerVolumeMl,
      isReturnable: input.isReturnable,
      crateDepositPrice: input.crateDepositPrice,
      bottleDepositPrice: input.bottleDepositPrice,
      isActive: input.isActive,
    });

    // 4. Persist variant
    return await this.productRepository.createVariant(variantEntity);
  }
}
