import { CategoryEntity } from "../../domain/category.entity.js";

export interface CategoryFilterOptions {
  isActive?: boolean;
  search?: string;
}

/**
 * Port for Category entity persistence operations
 * Clean Architecture Application Port - Interface only, no database coupling
 */
export interface CategoryRepositoryPort {
  /**
   * Finds category by its unique UUID identifier
   */
  findById(id: string): Promise<CategoryEntity | null>;

  /**
   * Finds category by its unique code (e.g. "RGB", "PET")
   */
  findByCode(code: string): Promise<CategoryEntity | null>;

  /**
   * Lists categories matching optional status and search filters
   */
  list(filter?: CategoryFilterOptions): Promise<CategoryEntity[]>;

  /**
   * Persists a newly created category
   */
  create(category: CategoryEntity): Promise<CategoryEntity>;

  /**
   * Updates an existing category
   */
  update(category: CategoryEntity): Promise<CategoryEntity>;
}
