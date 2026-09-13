import {
  BrandRepositoryPort,
  BrandFilterOptions,
} from "../ports/brand-repository.port.js";
import { BrandEntity } from "../../domain/brand.entity.js";

/**
 * Use case to list and search beverage brands
 */
export class ListBrandsUseCase {
  constructor(private readonly brandRepository: BrandRepositoryPort) {}

  async execute(filter?: BrandFilterOptions): Promise<BrandEntity[]> {
    return await this.brandRepository.list(filter);
  }
}
