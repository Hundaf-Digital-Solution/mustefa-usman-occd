import {
  ProductRepositoryPort,
  ProductAggregate,
} from "../ports/product-repository.port.js";
import {
  ProductFilterOptions,
  PaginatedResult,
} from "../../domain/product.types.js";

/**
 * Use case to list and filter products with pagination
 */
export class ListProductsUseCase {
  constructor(private readonly productRepository: ProductRepositoryPort) {}

  async execute(
    filter: ProductFilterOptions,
  ): Promise<PaginatedResult<ProductAggregate>> {
    return await this.productRepository.list(filter);
  }
}
