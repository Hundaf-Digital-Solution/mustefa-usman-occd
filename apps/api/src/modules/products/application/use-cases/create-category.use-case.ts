import { CategoryRepositoryPort } from "../ports/category-repository.port.js";
import { CategoryEntity } from "../../domain/category.entity.js";
import {
  ConflictError,
  ValidationError,
} from "../../../../shared/errors/app-error.js";

export interface CreateCategoryInput {
  code: string;
  name: string;
  description?: string | null;
}

/**
 * Use case to register a new product category
 */
export class CreateCategoryUseCase {
  constructor(private readonly categoryRepository: CategoryRepositoryPort) {}

  async execute(input: CreateCategoryInput): Promise<CategoryEntity> {
    const code = input.code?.trim();
    if (!code) {
      throw new ValidationError("Category code is required");
    }

    // 1. Check code uniqueness
    const existing = await this.categoryRepository.findByCode(code);
    if (existing) {
      throw new ConflictError(`Category code '${code}' is already in use`);
    }

    // 2. Construct domain entity (enforces intrinsic format invariants)
    const category = CategoryEntity.create({
      code,
      name: input.name,
      description: input.description,
    });

    // 3. Persist and return
    return await this.categoryRepository.create(category);
  }
}
