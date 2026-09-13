import { BrandEntity } from "../../domain/brand.entity.js";

export interface BrandFilterOptions {
  isActive?: boolean;
  search?: string;
}

/**
 * Port for Brand entity persistence operations
 * Clean Architecture Application Port - Interface only, no database coupling
 */
export interface BrandRepositoryPort {
  /**
   * Finds brand by its unique UUID identifier
   */
  findById(id: string): Promise<BrandEntity | null>;

  /**
   * Finds brand by its unique code (e.g. "COCA_COLA", "FANTA")
   */
  findByCode(code: string): Promise<BrandEntity | null>;

  /**
   * Lists brands matching optional status and search filters
   */
  list(filter?: BrandFilterOptions): Promise<BrandEntity[]>;

  /**
   * Persists a newly created brand
   */
  create(brand: BrandEntity): Promise<BrandEntity>;

  /**
   * Updates an existing brand
   */
  update(brand: BrandEntity): Promise<BrandEntity>;
}
