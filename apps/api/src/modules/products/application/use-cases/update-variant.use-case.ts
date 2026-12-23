import { ProductRepositoryPort } from "../ports/product-repository.port.js";
import { ProductVariantEntity } from "../../domain/product-variant.entity.js";
import {
  NotFoundError,
  ValidationError,
} from "../../../../shared/errors/app-error.js";

export interface UpdateVariantInput {
  variantId: string;
  name?: string;
  sizeVolume?: string;
  packagingType?: string;
  unitsPerCrate?: number;
  unitPrice?: string | number;
  supplierProductCode?: string | null;
  containerVolumeMl?: number | null;
  isReturnable?: boolean;
  crateDepositPrice?: string | number | null;
  bottleDepositPrice?: string | number | null;
  isActive?: boolean;
}

/**
 * Use case to update packaging variant attributes, pricing, and active status
 */
export class UpdateVariantUseCase {
  constructor(private readonly productRepository: ProductRepositoryPort) {}

  async execute(input: UpdateVariantInput): Promise<ProductVariantEntity> {
    const variantId = input.variantId?.trim();
    if (!variantId) {
      throw new ValidationError("Variant ID is required for update");
    }

    // 1. Verify variant exists
    const variant = await this.productRepository.findVariantById(variantId);
    if (!variant) {
      throw new NotFoundError(`Variant with ID '${variantId}' not found`);
    }

    // 2. Update mutable domain properties (preserves id, productId, sku, createdAt)
    variant.updateDetails({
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
    });

    // 3. Handle soft deactivation / activation
    if (input.isActive === false) {
      variant.deactivate();
    } else if (input.isActive === true) {
      variant.activate();
    }

    // 4. Persist updated variant
    return await this.productRepository.updateVariant(variant);
  }
}
