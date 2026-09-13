import { eq, ilike, or, and, asc } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import {
  brandsTable,
  BrandRow,
} from "../../../infrastructure/database/schema/products.schema.js";
import {
  BrandRepositoryPort,
  BrandFilterOptions,
} from "../application/ports/brand-repository.port.js";
import { BrandEntity } from "../domain/brand.entity.js";

/**
 * Drizzle ORM implementation of BrandRepositoryPort
 */
export class DrizzleBrandRepository implements BrandRepositoryPort {
  constructor(private readonly db: DatabaseInstance) {}

  async findById(id: string): Promise<BrandEntity | null> {
    const row = await this.db.query.brandsTable.findFirst({
      where: (b, { eq }) => eq(b.id, id),
    });

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async findByCode(code: string): Promise<BrandEntity | null> {
    const normalized = code.trim();
    const row = await this.db.query.brandsTable.findFirst({
      where: (b, { eq }) => eq(b.code, normalized),
    });

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async list(filter?: BrandFilterOptions): Promise<BrandEntity[]> {
    const conditions = [];

    if (filter?.isActive !== undefined) {
      conditions.push(eq(brandsTable.isActive, filter.isActive));
    }

    if (filter?.search) {
      const term = `%${filter.search.trim()}%`;
      conditions.push(
        or(
          ilike(brandsTable.name, term),
          ilike(brandsTable.code, term)
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await this.db
      .select()
      .from(brandsTable)
      .where(whereClause)
      .orderBy(asc(brandsTable.name));

    return rows.map((row) => this.mapToEntity(row));
  }

  async create(brand: BrandEntity): Promise<BrandEntity> {
    const primitives = brand.toPrimitives();

    const [inserted] = await this.db
      .insert(brandsTable)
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

  async update(brand: BrandEntity): Promise<BrandEntity> {
    const primitives = brand.toPrimitives();

    const [updated] = await this.db
      .update(brandsTable)
      .set({
        name: primitives.name,
        description: primitives.description,
        isActive: primitives.isActive,
        updatedAt: primitives.updatedAt,
      })
      .where(eq(brandsTable.id, primitives.id))
      .returning();

    if (!updated) {
      throw new Error(`Brand with ID ${primitives.id} not found for update`);
    }

    return this.mapToEntity(updated);
  }

  private mapToEntity(row: BrandRow): BrandEntity {
    return BrandEntity.reconstitute({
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
