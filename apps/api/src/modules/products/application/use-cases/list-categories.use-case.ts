import {
  CategoryRepositoryPort,
  CategoryFilterOptions,
} from "../ports/category-repository.port.js";
import { CategoryEntity } from "../../domain/category.entity.js";

/**
 * Use case to list and search product categories
 */
export class ListCategoriesUseCase {
  constructor(private readonly categoryRepository: CategoryRepositoryPort) {}

  async execute(filter?: CategoryFilterOptions): Promise<CategoryEntity[]> {
    return await this.categoryRepository.list(filter);
  }
}
