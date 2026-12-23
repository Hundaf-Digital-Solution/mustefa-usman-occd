import { eq, and, inArray, sum } from "drizzle-orm";
import {
  inventoryVehicleBalancesTable,
  VehicleBalanceRow,
} from "../../../infrastructure/database/schema/inventory.schema.js";
import { VehicleBalanceRepositoryPort } from "../application/ports/vehicle-balance-repository.port.js";
import { VehicleInventoryBalanceEntity } from "../domain/vehicle-balance.entity.js";
import { VehicleBalanceFilterOptions } from "../domain/fleet.types.js";
import { type DbClient } from "./fleet-infrastructure.types.js";

/**
 * Drizzle ORM implementation of VehicleBalanceRepositoryPort
 * Supports pessimistic row-level locking (FOR UPDATE) within transaction contexts
 */
export class DrizzleVehicleBalanceRepository implements VehicleBalanceRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findByVehicleAndVariant(
    vehicleId: string,
    variantId: string,
  ): Promise<VehicleInventoryBalanceEntity | null> {
    const rows = await this.db
      .select()
      .from(inventoryVehicleBalancesTable)
      .where(
        and(
          eq(inventoryVehicleBalancesTable.vehicleId, vehicleId),
          eq(inventoryVehicleBalancesTable.variantId, variantId),
        ),
      )
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByVehicleAndVariantForUpdate(
    vehicleId: string,
    variantId: string,
  ): Promise<VehicleInventoryBalanceEntity | null> {
    const rows = await this.db
      .select()
      .from(inventoryVehicleBalancesTable)
      .where(
        and(
          eq(inventoryVehicleBalancesTable.vehicleId, vehicleId),
          eq(inventoryVehicleBalancesTable.variantId, variantId),
        ),
      )
      .for("update")
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findManyByVehicleAndVariantsForUpdate(
    vehicleId: string,
    variantIds: string[],
  ): Promise<Map<string, VehicleInventoryBalanceEntity>> {
    const map = new Map<string, VehicleInventoryBalanceEntity>();
    if (variantIds.length === 0) return map;

    const rows = await this.db
      .select()
      .from(inventoryVehicleBalancesTable)
      .where(
        and(
          eq(inventoryVehicleBalancesTable.vehicleId, vehicleId),
          inArray(inventoryVehicleBalancesTable.variantId, variantIds),
        ),
      )
      .for("update");

    for (const row of rows) {
      map.set(row.variantId, this.mapToEntity(row));
    }

    return map;
  }

  async listByVehicle(
    vehicleId: string,
    filter?: VehicleBalanceFilterOptions,
  ): Promise<VehicleInventoryBalanceEntity[]> {
    const conditions = [eq(inventoryVehicleBalancesTable.vehicleId, vehicleId)];

    if (filter?.variantId) {
      conditions.push(
        eq(inventoryVehicleBalancesTable.variantId, filter.variantId),
      );
    }

    const rows = await this.db
      .select()
      .from(inventoryVehicleBalancesTable)
      .where(and(...conditions));

    return rows.map((r) => this.mapToEntity(r));
  }

  async getTotalUnitsOnVehicle(vehicleId: string): Promise<number> {
    const [result] = await this.db
      .select({ total: sum(inventoryVehicleBalancesTable.quantityOnHand) })
      .from(inventoryVehicleBalancesTable)
      .where(eq(inventoryVehicleBalancesTable.vehicleId, vehicleId));

    return Number(result?.total || 0);
  }

  async save(
    balance: VehicleInventoryBalanceEntity,
  ): Promise<VehicleInventoryBalanceEntity> {
    const prim = balance.toPrimitives();

    await this.db
      .insert(inventoryVehicleBalancesTable)
      .values({
        id: prim.id,
        vehicleId: prim.vehicleId,
        variantId: prim.variantId,
        quantityOnHand: prim.quantityOnHand,
        updatedAt: prim.updatedAt,
      })
      .onConflictDoUpdate({
        target: [
          inventoryVehicleBalancesTable.vehicleId,
          inventoryVehicleBalancesTable.variantId,
        ],
        set: {
          quantityOnHand: prim.quantityOnHand,
          updatedAt: prim.updatedAt,
        },
      });

    return balance;
  }

  async saveBatch(
    balances: VehicleInventoryBalanceEntity[],
  ): Promise<VehicleInventoryBalanceEntity[]> {
    for (const balance of balances) {
      await this.save(balance);
    }
    return balances;
  }

  private mapToEntity(row: VehicleBalanceRow): VehicleInventoryBalanceEntity {
    return VehicleInventoryBalanceEntity.reconstitute({
      id: row.id,
      vehicleId: row.vehicleId,
      variantId: row.variantId,
      quantityOnHand: row.quantityOnHand,
      updatedAt: row.updatedAt,
    });
  }
}
