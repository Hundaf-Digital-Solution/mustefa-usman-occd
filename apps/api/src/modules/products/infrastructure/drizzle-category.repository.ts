import { eq, ilike, or, and, asc } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import {
  productCategoriesTable,
  ProductCategoryRow,
} from "../../../infrastructure/database/schema/products.schema.js";
import {
  CategoryRepositoryPort,
  CategoryFilterOptions,
} from "../application/ports/category-repository.port.js";
import { CategoryEntity } from "../domain/category.entity.js";

/**
 * Drizzle ORM implementation of CategoryRepositoryPort
 */
export class DrizzleCategoryRepository implements CategoryRepositoryPort {
  constructor(private readonly db: DatabaseInstance) {}

  async findById(id: string): Promise<CategoryEntity | null> {
    const row = await this.db.query.productCategoriesTable.findFirst({
      where: (c, { eq }) => eq(c.id, id),
    });

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async findByCode(code: string): Promise<CategoryEntity | null> {
    const normalized = code.trim();
    const row = await this.db.query.productCategoriesTable.findFirst({
      where: (c, { eq }) => eq(c.code, normalized),
    });

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async list(filter?: CategoryFilterOptions): Promise<CategoryEntity[]> {
    const conditions = [];

    if (filter?.isActive !== undefined) {
      conditions.push(eq(productCategoriesTable.isActive, filter.isActive));
    }

    if (filter?.search) {
      const term = `%${filter.search.trim()}%`;
      conditions.push(
        or(
          ilike(productCategoriesTable.name, term),
          ilike(productCategoriesTable.code, term)
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await this.db
      .select()
      .from(productCategoriesTable)
      .where(whereClause)
      .orderBy(asc(productCategoriesTable.name));

    return rows.map((row) => this.mapToEntity(row));
  }

  async create(category: CategoryEntity): Promise<CategoryEntity> {
    const primitives = category.toPrimitives();

    const [inserted] = await this.db
      .insert(productCategoriesTable)
      .values({
        id: primitives.id,
        code: primitives.code,
        name: primitives.name,
        description: primitives.description,
        isActive: primitives.isActive,
        createdAt: primitives.createdAt,
        updatedAt: primitives.updatedAt,
      })
      .returning();

    return this.mapToEntity(inserted!);
  }

  async update(category: CategoryEntity): Promise<CategoryEntity> {
    const primitives = category.toPrimitives();

    const [updated] = await this.db
      .update(productCategoriesTable)
      .set({
        name: primitives.name,
        description: primitives.description,
        isActive: primitives.isActive,
        updatedAt: primitives.updatedAt,
      })
      .where(eq(productCategoriesTable.id, primitives.id))
      .returning();

    if (!updated) {
      throw new Error(`Category with ID ${primitives.id} not found for update`);
    }

    return this.mapToEntity(updated);
  }

  private mapToEntity(row: ProductCategoryRow): CategoryEntity {
    return CategoryEntity.reconstitute({
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
