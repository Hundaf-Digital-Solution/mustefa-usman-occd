import { eq, and, count, or, desc, gte, lte } from "drizzle-orm";
import {
  inventoryMovementsTable,
  InventoryMovementRow,
} from "../../../infrastructure/database/schema/inventory.schema.js";
import { InventoryMovementRepositoryPort } from "../application/ports/inventory-movement-repository.port.js";
import { InventoryMovementEntity } from "../domain/inventory-movement.entity.js";
import {
  InventoryMovementFilterOptions,
  PaginatedResult,
} from "../domain/inventory.types.js";
import { DbClient } from "./drizzle-warehouse-balance.repository.js";

/**
 * Drizzle ORM implementation of InventoryMovementRepositoryPort
 * Appends immutable audit records into PostgreSQL inventory_movements table
 */
export class DrizzleInventoryMovementRepository implements InventoryMovementRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async save(
    movement: InventoryMovementEntity,
  ): Promise<InventoryMovementEntity> {
    await this.db.insert(inventoryMovementsTable).values({
      id: movement.id,
      movementType: movement.movementType,
      variantId: movement.variantId,
      quantityDelta: movement.quantityDelta,
      sourceBranchId: movement.sourceBranchId ?? null,
      sourceVehicleId: movement.sourceVehicleId ?? null,
      destinationBranchId: movement.destinationBranchId ?? null,
      destinationVehicleId: movement.destinationVehicleId ?? null,
      performedByUserId: movement.performedByUserId ?? null,
      referenceType: movement.referenceType ?? null,
      referenceId: movement.referenceId ?? null,
      batchNumber: movement.batchNumber ?? null,
      notes: movement.notes ?? null,
      createdAt: movement.createdAt,
    });

    return movement;
  }

  async saveBatch(
    movements: InventoryMovementEntity[],
  ): Promise<InventoryMovementEntity[]> {
    if (movements.length === 0) return [];

    await this.db.insert(inventoryMovementsTable).values(
      movements.map((m) => ({
        id: m.id,
        movementType: m.movementType,
        variantId: m.variantId,
        quantityDelta: m.quantityDelta,
        sourceBranchId: m.sourceBranchId ?? null,
        sourceVehicleId: m.sourceVehicleId ?? null,
        destinationBranchId: m.destinationBranchId ?? null,
        destinationVehicleId: m.destinationVehicleId ?? null,
        performedByUserId: m.performedByUserId ?? null,
        referenceType: m.referenceType ?? null,
        referenceId: m.referenceId ?? null,
        batchNumber: m.batchNumber ?? null,
        notes: m.notes ?? null,
        createdAt: m.createdAt,
      })),
    );

    return movements;
  }

  async list(
    filter: InventoryMovementFilterOptions,
  ): Promise<PaginatedResult<InventoryMovementEntity>> {
    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(100, Math.max(1, filter.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filter.branchId) {
      conditions.push(
        or(
          eq(inventoryMovementsTable.sourceBranchId, filter.branchId),
          eq(inventoryMovementsTable.destinationBranchId, filter.branchId),
        )!,
      );
    }

    if (filter.variantId) {
      conditions.push(eq(inventoryMovementsTable.variantId, filter.variantId));
    }

    if (filter.movementType) {
      conditions.push(
        eq(inventoryMovementsTable.movementType, filter.movementType),
      );
    }

    if (filter.referenceType) {
      conditions.push(
        eq(inventoryMovementsTable.referenceType, filter.referenceType),
      );
    }

    if (filter.referenceId) {
      conditions.push(
        eq(inventoryMovementsTable.referenceId, filter.referenceId),
      );
    }

    if (filter.performedByUserId) {
      conditions.push(
        eq(inventoryMovementsTable.performedByUserId, filter.performedByUserId),
      );
    }

    if (filter.startDate) {
      conditions.push(gte(inventoryMovementsTable.createdAt, filter.startDate));
    }

    if (filter.endDate) {
      conditions.push(lte(inventoryMovementsTable.createdAt, filter.endDate));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Total count
    const [totalResult] = await this.db
      .select({ count: count() })
      .from(inventoryMovementsTable)
      .where(whereClause);

    const total = Number(totalResult?.count || 0);

    // Rows
    const rows = await this.db
      .select()
      .from(inventoryMovementsTable)
      .where(whereClause)
      .limit(limit)
      .offset(offset)
      .orderBy(desc(inventoryMovementsTable.createdAt));

    return {
      items: rows.map((r) => this.mapToEntity(r)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findById(id: string): Promise<InventoryMovementEntity | null> {
    const rows = await this.db
      .select()
      .from(inventoryMovementsTable)
      .where(eq(inventoryMovementsTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  private mapToEntity(row: InventoryMovementRow): InventoryMovementEntity {
    return InventoryMovementEntity.reconstitute({
      id: row.id,
      movementType: row.movementType,
      variantId: row.variantId,
      quantityDelta: row.quantityDelta,
      sourceBranchId: row.sourceBranchId,
      sourceVehicleId: row.sourceVehicleId,
      destinationBranchId: row.destinationBranchId,
      destinationVehicleId: row.destinationVehicleId,
      performedByUserId: row.performedByUserId,
      referenceType: row.referenceType,
      referenceId: row.referenceId,
      batchNumber: row.batchNumber,
      notes: row.notes,
      createdAt: row.createdAt,
    });
  }
}
