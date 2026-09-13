import { InventoryValuation } from "../../domain/inventory-valuation.entity.js";

export interface InventoryValuationRepositoryPort {
  findByBranchAndVariant(branchId: string, variantId: string, client?: any): Promise<InventoryValuation | null>;
  findByBranchAndVariantForUpdate(branchId: string, variantId: string, client?: any): Promise<InventoryValuation | null>;
  save(valuation: InventoryValuation, client?: any): Promise<InventoryValuation>;
  listByBranch(branchId: string, client?: any): Promise<InventoryValuation[]>;
}
