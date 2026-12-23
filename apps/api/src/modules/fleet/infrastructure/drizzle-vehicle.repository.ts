import { eq, and, count, or, ilike, desc } from "drizzle-orm";
import {
  vehiclesTable,
  VehicleRow,
} from "../../../infrastructure/database/schema/vehicles.schema.js";
import { VehicleRepositoryPort } from "../application/ports/vehicle-repository.port.js";
import { VehicleEntity } from "../domain/vehicle.entity.js";
import {
  VehicleFilterOptions,
  PaginatedResult,
} from "../domain/fleet.types.js";
import { type DbClient } from "./fleet-infrastructure.types.js";

/**
 * Drizzle ORM implementation of VehicleRepositoryPort
 */
export class DrizzleVehicleRepository implements VehicleRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findById(id: string): Promise<VehicleEntity | null> {
    const rows = await this.db
      .select()
      .from(vehiclesTable)
      .where(eq(vehiclesTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByCode(code: string): Promise<VehicleEntity | null> {
    const rows = await this.db
      .select()
      .from(vehiclesTable)
      .where(eq(vehiclesTable.code, code.trim().toUpperCase()))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByPlateNumber(plateNumber: string): Promise<VehicleEntity | null> {
    const rows = await this.db
      .select()
      .from(vehiclesTable)
      .where(eq(vehiclesTable.plateNumber, plateNumber.trim().toUpperCase()))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async list(
    filter?: VehicleFilterOptions,
  ): Promise<PaginatedResult<VehicleEntity>> {
    const page = Math.max(1, filter?.page || 1);
    const limit = Math.min(100, Math.max(1, filter?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filter?.branchId) {
      conditions.push(eq(vehiclesTable.branchId, filter.branchId));
    }
    if (filter?.status) {
      conditions.push(eq(vehiclesTable.status, filter.status));
    }
    if (filter?.isActive !== undefined) {
      conditions.push(eq(vehiclesTable.isActive, filter.isActive));
    }
    if (filter?.search) {
      const searchTerm = `%${filter.search.trim()}%`;
      conditions.push(
        or(
          ilike(vehiclesTable.code, searchTerm),
          ilike(vehiclesTable.plateNumber, searchTerm),
          ilike(vehiclesTable.model, searchTerm),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await this.db
      .select({ total: count() })
      .from(vehiclesTable)
      .where(whereClause);

    const total = totalResult?.total || 0;
    const totalPages = Math.ceil(total / limit);

    const rows = await this.db
      .select()
      .from(vehiclesTable)
      .where(whereClause)
      .orderBy(desc(vehiclesTable.createdAt))
      .limit(limit)
      .offset(offset);

    return {
      items: rows.map((r) => this.mapToEntity(r)),
      total,
      page,
      limit,
      totalPages,
    };
  }

  async save(vehicle: VehicleEntity): Promise<VehicleEntity> {
    const prim = vehicle.toPrimitives();

    await this.db
      .insert(vehiclesTable)
      .values({
        id: prim.id,
        branchId: prim.branchId,
        code: prim.code,
        plateNumber: prim.plateNumber,
        model: prim.model,
        capacityCrates: prim.capacityCrates,
        status: prim.status,
        isActive: prim.isActive,
        createdAt: prim.createdAt,
        updatedAt: prim.updatedAt,
      })
      .onConflictDoUpdate({
        target: [vehiclesTable.id],
        set: {
          code: prim.code,
          plateNumber: prim.plateNumber,
          model: prim.model,
          capacityCrates: prim.capacityCrates,
          status: prim.status,
          isActive: prim.isActive,
          updatedAt: prim.updatedAt,
        },
      });

    return vehicle;
  }

  async exists(id: string): Promise<boolean> {
    const [result] = await this.db
      .select({ total: count() })
      .from(vehiclesTable)
      .where(eq(vehiclesTable.id, id));

    return (result?.total || 0) > 0;
  }

  private mapToEntity(row: VehicleRow): VehicleEntity {
    return VehicleEntity.reconstitute({
      id: row.id,
      branchId: row.branchId,
      code: row.code,
      plateNumber: row.plateNumber,
      model: row.model,
      capacityCrates: row.capacityCrates,
      status: row.status,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
