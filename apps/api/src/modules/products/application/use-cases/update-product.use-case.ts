import {
  ProductRepositoryPort,
  ProductAggregate,
} from "../ports/product-repository.port.js";
import { CategoryRepositoryPort } from "../ports/category-repository.port.js";
import { BrandRepositoryPort } from "../ports/brand-repository.port.js";
import {
  NotFoundError,
  ValidationError,
} from "../../../../shared/errors/app-error.js";

export interface UpdateProductInput {
  id: string;
  name?: string;
  description?: string | null;
  categoryId?: string;
  brandId?: string;
  isActive?: boolean;
}

/**
 * Use case to update product metadata, category/brand classification, and active status
 */
export class UpdateProductUseCase {
  constructor(
    private readonly productRepository: ProductRepositoryPort,
    private readonly categoryRepository: CategoryRepositoryPort,
    private readonly brandRepository: BrandRepositoryPort,
  ) {}

  async execute(input: UpdateProductInput): Promise<ProductAggregate> {
    const id = input.id?.trim();
    if (!id) {
      throw new ValidationError("Product ID is required for update");
    }

    // 1. Verify product exists
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }

    // 2. Verify target category exists if categoryId is being changed
    if (input.categoryId !== undefined) {
      const targetCategoryId = input.categoryId.trim();
      const category = await this.categoryRepository.findById(targetCategoryId);
      if (!category) {
        throw new NotFoundError(
          `Category with ID '${targetCategoryId}' not found`,
        );
      }
    }

    // 3. Verify target brand exists if brandId is being changed
    if (input.brandId !== undefined) {
      const targetBrandId = input.brandId.trim();
      const brand = await this.brandRepository.findById(targetBrandId);
      if (!brand) {
        throw new NotFoundError(`Brand with ID '${targetBrandId}' not found`);
      }
    }

    // 4. Update mutable domain properties
    product.updateDetails({
      name: input.name,
      description: input.description,
      categoryId: input.categoryId,
      brandId: input.brandId,
    });

    // 5. Handle soft deactivation / activation
    if (input.isActive === false) {
      product.deactivate();
    } else if (input.isActive === true) {
      product.activate();
    }

    // 6. Persist changes
    await this.productRepository.update(product);

    // 7. Retrieve refreshed aggregate with relations
    const updatedAggregate =
      await this.productRepository.findByIdWithDetails(id);
    if (!updatedAggregate) {
      throw new NotFoundError(`Product with ID '${id}' not found after update`);
    }

    return updatedAggregate;
  }
}
