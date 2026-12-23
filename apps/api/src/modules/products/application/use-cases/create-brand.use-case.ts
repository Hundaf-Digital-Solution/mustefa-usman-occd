import { BrandRepositoryPort } from "../ports/brand-repository.port.js";
import { BrandEntity } from "../../domain/brand.entity.js";
import {
  ConflictError,
  ValidationError,
} from "../../../../shared/errors/app-error.js";

export interface CreateBrandInput {
  code: string;
  name: string;
  description?: string | null;
}

/**
 * Use case to register a new beverage brand
 */
export class CreateBrandUseCase {
  constructor(private readonly brandRepository: BrandRepositoryPort) {}

  async execute(input: CreateBrandInput): Promise<BrandEntity> {
    const code = input.code?.trim();
    if (!code) {
      throw new ValidationError("Brand code is required");
    }

    // 1. Check code uniqueness
    const existing = await this.brandRepository.findByCode(code);
    if (existing) {
      throw new ConflictError(`Brand code '${code}' is already in use`);
    }

    // 2. Construct domain entity (enforces intrinsic format invariants)
    const brand = BrandEntity.create({
      code,
      name: input.name,
      description: input.description,
    });

    // 3. Persist and return
    return await this.brandRepository.create(brand);
  }
}
