import { eq, and, inArray } from "drizzle-orm";
import {
  DatabaseInstance,
  db,
} from "../../../infrastructure/database/client.js";
import { inventoryWarehouseBalancesTable } from "../../../infrastructure/database/schema/inventory.schema.js";
import {
  InventoryReadPort,
  VariantStockAvailability,
} from "../application/ports/inventory-read.port.js";

/**
 * Drizzle ORM implementation of InventoryReadPort
 * Exposes lightweight, read-only warehouse stock queries for downstream modules
 * without allowing external contexts to bypass domain boundaries.
 */
export class DrizzleInventoryReadAdapter implements InventoryReadPort {
  constructor(private readonly dbInstance: DatabaseInstance = db) {}

  async getAvailableStock(
    branchId: string,
    variantId: string,
  ): Promise<number> {
    const rows = await this.dbInstance
      .select({
        quantityOnHand: inventoryWarehouseBalancesTable.quantityOnHand,
        quantityReserved: inventoryWarehouseBalancesTable.quantityReserved,
      })
      .from(inventoryWarehouseBalancesTable)
      .where(
        and(
          eq(inventoryWarehouseBalancesTable.branchId, branchId),
          eq(inventoryWarehouseBalancesTable.variantId, variantId),
        ),
      )
      .limit(1);

    if (rows.length === 0) return 0;
    const item = rows[0]!;
    return Math.max(0, item.quantityOnHand - item.quantityReserved);
  }

  async checkStockAvailability(
    branchId: string,
    items: Array<{ variantId: string; quantity: number }>,
  ): Promise<boolean> {
    if (items.length === 0) return true;

    const variantIds = items.map((i) => i.variantId);
    const balances = await this.getWarehouseBalances(branchId, variantIds);
    const balanceMap = new Map<string, number>();
    for (const b of balances) {
      balanceMap.set(b.variantId, b.availableQuantity);
    }

    for (const item of items) {
      const available = balanceMap.get(item.variantId) ?? 0;
      if (available < item.quantity) {
        return false;
      }
    }

    return true;
  }

  async getWarehouseBalances(
    branchId: string,
    variantIds?: string[],
  ): Promise<VariantStockAvailability[]> {
    const conditions = [eq(inventoryWarehouseBalancesTable.branchId, branchId)];

    if (variantIds && variantIds.length > 0) {
      conditions.push(
        inArray(inventoryWarehouseBalancesTable.variantId, variantIds),
      );
    }

    const rows = await this.dbInstance
      .select({
        variantId: inventoryWarehouseBalancesTable.variantId,
        quantityOnHand: inventoryWarehouseBalancesTable.quantityOnHand,
        quantityReserved: inventoryWarehouseBalancesTable.quantityReserved,
      })
      .from(inventoryWarehouseBalancesTable)
      .where(and(...conditions));

    return rows.map((row) => ({
      variantId: row.variantId,
      quantityOnHand: row.quantityOnHand,
      quantityReserved: row.quantityReserved,
      availableQuantity: Math.max(0, row.quantityOnHand - row.quantityReserved),
    }));
  }
}
