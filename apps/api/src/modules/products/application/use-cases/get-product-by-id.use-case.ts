import {
  ProductRepositoryPort,
  ProductAggregate,
} from "../ports/product-repository.port.js";
import {
  NotFoundError,
  ValidationError,
} from "../../../../shared/errors/app-error.js";

/**
 * Use case to retrieve a single product aggregate by its UUID
 */
export class GetProductByIdUseCase {
  constructor(private readonly productRepository: ProductRepositoryPort) {}

  async execute(id: string): Promise<ProductAggregate> {
    const normalizedId = id?.trim();
    if (!normalizedId) {
      throw new ValidationError("Product ID is required");
    }

    const productAggregate =
      await this.productRepository.findByIdWithDetails(normalizedId);
    if (!productAggregate) {
      throw new NotFoundError(`Product with ID '${normalizedId}' not found`);
    }

    return productAggregate;
  }
}
