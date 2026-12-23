import { eq, and, count, inArray, desc, lte } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import {
  inventoryWarehouseBalancesTable,
  WarehouseBalanceRow,
} from "../../../infrastructure/database/schema/inventory.schema.js";
import { WarehouseBalanceRepositoryPort } from "../application/ports/warehouse-balance-repository.port.js";
import { WarehouseInventoryBalanceEntity } from "../domain/warehouse-balance.entity.js";
import {
  WarehouseBalanceFilterOptions,
  PaginatedResult,
} from "../domain/inventory.types.js";

export type DbClient =
  | DatabaseInstance
  | Parameters<Parameters<DatabaseInstance["transaction"]>[0]>[0];

/**
 * Drizzle ORM implementation of WarehouseBalanceRepositoryPort
 * Supports pessimistic row-level locking (FOR UPDATE) within transaction contexts
 */
export class DrizzleWarehouseBalanceRepository implements WarehouseBalanceRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findByBranchAndVariant(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null> {
    const rows = await this.db
      .select()
      .from(inventoryWarehouseBalancesTable)
      .where(
        and(
          eq(inventoryWarehouseBalancesTable.branchId, branchId),
          eq(inventoryWarehouseBalancesTable.variantId, variantId),
        ),
      )
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByBranchAndVariantForUpdate(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null> {
    const rows = await this.db
      .select()
      .from(inventoryWarehouseBalancesTable)
      .where(
        and(
          eq(inventoryWarehouseBalancesTable.branchId, branchId),
          eq(inventoryWarehouseBalancesTable.variantId, variantId),
        ),
      )
      .for("update")
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findManyByBranchAndVariantsForUpdate(
    branchId: string,
    variantIds: string[],
  ): Promise<Map<string, WarehouseInventoryBalanceEntity>> {
    const map = new Map<string, WarehouseInventoryBalanceEntity>();
    if (variantIds.length === 0) return map;

    const rows = await this.db
      .select()
      .from(inventoryWarehouseBalancesTable)
      .where(
        and(
          eq(inventoryWarehouseBalancesTable.branchId, branchId),
          inArray(inventoryWarehouseBalancesTable.variantId, variantIds),
        ),
      )
      .for("update");

    for (const row of rows) {
      map.set(row.variantId, this.mapToEntity(row));
    }

    return map;
  }

  async listByBranch(
    branchId: string,
    filter?: WarehouseBalanceFilterOptions,
  ): Promise<PaginatedResult<WarehouseInventoryBalanceEntity>> {
    const page = Math.max(1, filter?.page || 1);
    const limit = Math.min(100, Math.max(1, filter?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [eq(inventoryWarehouseBalancesTable.branchId, branchId)];

    if (filter?.variantId) {
      conditions.push(
        eq(inventoryWarehouseBalancesTable.variantId, filter.variantId),
      );
    }

    if (filter?.variantIds) {
      if (filter.variantIds.length === 0) {
        return {
          items: [],
          total: 0,
          page,
          limit,
          totalPages: 0,
        };
      }
      conditions.push(
        inArray(inventoryWarehouseBalancesTable.variantId, filter.variantIds),
      );
    }

    if (filter?.lowStockOnly) {
      // Default low stock threshold: 24 base units (1 crate)
      conditions.push(lte(inventoryWarehouseBalancesTable.quantityOnHand, 24));
    }

    const whereClause = and(...conditions);

    // Total count query
    const [totalResult] = await this.db
      .select({ count: count() })
      .from(inventoryWarehouseBalancesTable)
      .where(whereClause);

    const total = Number(totalResult?.count || 0);

    // Rows query
    const rows = await this.db
      .select()
      .from(inventoryWarehouseBalancesTable)
      .where(whereClause)
      .limit(limit)
      .offset(offset)
      .orderBy(desc(inventoryWarehouseBalancesTable.updatedAt));

    return {
      items: rows.map((r) => this.mapToEntity(r)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async save(
    balance: WarehouseInventoryBalanceEntity,
  ): Promise<WarehouseInventoryBalanceEntity> {
    await this.db
      .insert(inventoryWarehouseBalancesTable)
      .values({
        id: balance.id,
        branchId: balance.branchId,
        variantId: balance.variantId,
        quantityOnHand: balance.quantityOnHand,
        quantityReserved: balance.quantityReserved,
        updatedAt: balance.updatedAt,
      })
      .onConflictDoUpdate({
        target: [
          inventoryWarehouseBalancesTable.branchId,
          inventoryWarehouseBalancesTable.variantId,
        ],
        set: {
          quantityOnHand: balance.quantityOnHand,
          quantityReserved: balance.quantityReserved,
          updatedAt: balance.updatedAt,
        },
      });

    return balance;
  }

  async saveBatch(
    balances: WarehouseInventoryBalanceEntity[],
  ): Promise<WarehouseInventoryBalanceEntity[]> {
    for (const balance of balances) {
      await this.save(balance);
    }
    return balances;
  }

  private mapToEntity(
    row: WarehouseBalanceRow,
  ): WarehouseInventoryBalanceEntity {
    return WarehouseInventoryBalanceEntity.reconstitute({
      id: row.id,
      branchId: row.branchId,
      variantId: row.variantId,
      quantityOnHand: row.quantityOnHand,
      quantityReserved: row.quantityReserved,
      updatedAt: row.updatedAt,
    });
  }
}
