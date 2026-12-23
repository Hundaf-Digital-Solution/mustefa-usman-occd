import { eq, and, count, ilike, desc, isNotNull, isNull } from "drizzle-orm";
import {
  driversTable,
  DriverRow,
} from "../../../infrastructure/database/schema/drivers.schema.js";
import { DriverRepositoryPort } from "../application/ports/driver-repository.port.js";
import { DriverEntity } from "../domain/driver.entity.js";
import { DriverFilterOptions, PaginatedResult } from "../domain/fleet.types.js";
import { type DbClient } from "./fleet-infrastructure.types.js";

/**
 * Drizzle ORM implementation of DriverRepositoryPort
 */
export class DrizzleDriverRepository implements DriverRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findById(id: string): Promise<DriverEntity | null> {
    const rows = await this.db
      .select()
      .from(driversTable)
      .where(eq(driversTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByUserId(userId: string): Promise<DriverEntity | null> {
    const rows = await this.db
      .select()
      .from(driversTable)
      .where(eq(driversTable.userId, userId))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByAssignedVehicleId(
    vehicleId: string,
  ): Promise<DriverEntity | null> {
    const rows = await this.db
      .select()
      .from(driversTable)
      .where(eq(driversTable.assignedVehicleId, vehicleId))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByLicenseNumber(
    licenseNumber: string,
  ): Promise<DriverEntity | null> {
    const rows = await this.db
      .select()
      .from(driversTable)
      .where(eq(driversTable.licenseNumber, licenseNumber.trim()))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async list(
    filter?: DriverFilterOptions,
  ): Promise<PaginatedResult<DriverEntity>> {
    const page = Math.max(1, filter?.page || 1);
    const limit = Math.min(100, Math.max(1, filter?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filter?.branchId) {
      conditions.push(eq(driversTable.branchId, filter.branchId));
    }
    if (filter?.isActive !== undefined) {
      conditions.push(eq(driversTable.isActive, filter.isActive));
    }
    if (filter?.hasVehicle === true) {
      conditions.push(isNotNull(driversTable.assignedVehicleId));
    } else if (filter?.hasVehicle === false) {
      conditions.push(isNull(driversTable.assignedVehicleId));
    }
    if (filter?.search) {
      const searchTerm = `%${filter.search.trim()}%`;
      conditions.push(ilike(driversTable.licenseNumber, searchTerm));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await this.db
      .select({ total: count() })
      .from(driversTable)
      .where(whereClause);

    const total = totalResult?.total || 0;
    const totalPages = Math.ceil(total / limit);

    const rows = await this.db
      .select()
      .from(driversTable)
      .where(whereClause)
      .orderBy(desc(driversTable.createdAt))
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

  async save(driver: DriverEntity): Promise<DriverEntity> {
    const prim = driver.toPrimitives();

    await this.db
      .insert(driversTable)
      .values({
        id: prim.id,
        userId: prim.userId,
        branchId: prim.branchId,
        assignedVehicleId: prim.assignedVehicleId,
        licenseNumber: prim.licenseNumber,
        licenseExpiry: prim.licenseExpiry,
        isActive: prim.isActive,
        createdAt: prim.createdAt,
        updatedAt: prim.updatedAt,
      })
      .onConflictDoUpdate({
        target: [driversTable.id],
        set: {
          assignedVehicleId: prim.assignedVehicleId,
          licenseNumber: prim.licenseNumber,
          licenseExpiry: prim.licenseExpiry,
          isActive: prim.isActive,
          updatedAt: prim.updatedAt,
        },
      });

    return driver;
  }

  async exists(id: string): Promise<boolean> {
    const [result] = await this.db
      .select({ total: count() })
      .from(driversTable)
      .where(eq(driversTable.id, id));

    return (result?.total || 0) > 0;
  }

  private mapToEntity(row: DriverRow): DriverEntity {
    return DriverEntity.reconstitute({
      id: row.id,
      userId: row.userId,
      branchId: row.branchId,
      assignedVehicleId: row.assignedVehicleId,
      licenseNumber: row.licenseNumber,
      licenseExpiry: row.licenseExpiry,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
