import { InventoryValuation } from "../../domain/inventory-valuation.entity.js";

export interface InventoryValuationRepositoryPort {
  findByBranchAndVariant(
    branchId: string,
    variantId: string,
    client?: unknown,
  ): Promise<InventoryValuation | null>;
  findByBranchAndVariantForUpdate(
    branchId: string,
    variantId: string,
    client?: unknown,
  ): Promise<InventoryValuation | null>;
  save(
    valuation: InventoryValuation,
    client?: unknown,
  ): Promise<InventoryValuation>;
  listByBranch(branchId: string, client?: unknown): Promise<InventoryValuation[]>;
}
