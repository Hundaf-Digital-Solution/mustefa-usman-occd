import { eq, and } from "drizzle-orm";
import {
  inventoryValuationsTable,
  type InventoryValuationRow,
} from "../../../infrastructure/database/schema/inventory-valuations.schema.js";
import { type InventoryValuationRepositoryPort } from "../application/ports/inventory-valuation-repository.port.js";
import { InventoryValuation } from "../domain/inventory-valuation.entity.js";
import { type db } from "../../../infrastructure/database/client.js";

type DbClient = typeof db;

export class DrizzleInventoryValuationRepository implements InventoryValuationRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async findByBranchAndVariant(
    branchId: string,
    variantId: string,
    client?: unknown,
  ): Promise<InventoryValuation | null> {
    const db = this.getClient(client);

    const rows = await db
      .select()
      .from(inventoryValuationsTable)
      .where(
        and(
          eq(inventoryValuationsTable.branchId, branchId),
          eq(inventoryValuationsTable.variantId, variantId),
        ),
      )
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByBranchAndVariantForUpdate(
    branchId: string,
    variantId: string,
    client?: unknown,
  ): Promise<InventoryValuation | null> {
    const db = this.getClient(client);

    const rows = await db
      .select()
      .from(inventoryValuationsTable)
      .where(
        and(
          eq(inventoryValuationsTable.branchId, branchId),
          eq(inventoryValuationsTable.variantId, variantId),
        ),
      )
      .for("update")
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async save(
    valuation: InventoryValuation,
    client?: unknown,
  ): Promise<InventoryValuation> {
    const db = this.getClient(client);
    const json = valuation.toJSON();

    await db
      .insert(inventoryValuationsTable)
      .values({
        id: json.id,
        branchId: json.branchId,
        variantId: json.variantId,
        quantityOnHand: json.quantityOnHand,
        totalCostValue: json.totalCostValue,
        averageUnitCost: json.averageUnitCost,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: [
          inventoryValuationsTable.branchId,
          inventoryValuationsTable.variantId,
        ],
        set: {
          quantityOnHand: json.quantityOnHand,
          totalCostValue: json.totalCostValue,
          averageUnitCost: json.averageUnitCost,
          updatedAt: json.updatedAt,
        },
      });

    return valuation;
  }

  async listByBranch(
    branchId: string,
    client?: unknown,
  ): Promise<InventoryValuation[]> {
    const db = this.getClient(client);

    const rows = await db
      .select()
      .from(inventoryValuationsTable)
      .where(eq(inventoryValuationsTable.branchId, branchId));

    return rows.map((r) => this.mapToEntity(r));
  }

  private mapToEntity(row: InventoryValuationRow): InventoryValuation {
    return new InventoryValuation({
      id: row.id,
      branchId: row.branchId,
      variantId: row.variantId,
      quantityOnHand: row.quantityOnHand,
      totalCostValue: row.totalCostValue,
      averageUnitCost: row.averageUnitCost,
      updatedAt: row.updatedAt,
    });
  }
}
