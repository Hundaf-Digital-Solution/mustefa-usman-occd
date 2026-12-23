import { WarehouseInventoryBalanceEntity } from "../../domain/warehouse-balance.entity.js";
import {
  WarehouseBalanceFilterOptions,
  PaginatedResult,
} from "../../domain/inventory.types.js";

/**
 * Port for Warehouse Inventory Balance persistence operations
 * Clean Architecture Application Port - Zero framework/ORM dependencies
 */
export interface WarehouseBalanceRepositoryPort {
  /**
   * Finds a single balance by branch UUID and product variant UUID
   */
  findByBranchAndVariant(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null>;

  /**
   * Finds a single balance with a pessimistic row-level lock (FOR UPDATE)
   * Guaranteed to be executed within a database transaction context
   */
  findByBranchAndVariantForUpdate(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null>;

  /**
   * Finds multiple balances with row-level locks for batch transactions (e.g. multi-item transfer or receipt)
   */
  findManyByBranchAndVariantsForUpdate(
    branchId: string,
    variantIds: string[],
  ): Promise<Map<string, WarehouseInventoryBalanceEntity>>;

  /**
   * Queries and returns a paginated list of warehouse balances for a given branch
   */
  listByBranch(
    branchId: string,
    filter?: WarehouseBalanceFilterOptions,
  ): Promise<PaginatedResult<WarehouseInventoryBalanceEntity>>;

  /**
   * Persists or updates a warehouse inventory balance record
   */
  save(
    balance: WarehouseInventoryBalanceEntity,
  ): Promise<WarehouseInventoryBalanceEntity>;

  /**
   * Batch persists or updates multiple warehouse inventory balance records
   */
  saveBatch(
    balances: WarehouseInventoryBalanceEntity[],
  ): Promise<WarehouseInventoryBalanceEntity[]>;
}
