import { InventoryMovementEntity } from "../../domain/inventory-movement.entity.js";
import {
  InventoryMovementFilterOptions,
  PaginatedResult,
} from "../../domain/inventory.types.js";

/**
 * Port for Inventory Movement persistence operations (append-only ledger)
 * Clean Architecture Application Port - Zero framework/ORM dependencies
 */
export interface InventoryMovementRepositoryPort {
  /**
   * Persists a newly recorded immutable inventory movement entry
   */
  save(movement: InventoryMovementEntity): Promise<InventoryMovementEntity>;

  /**
   * Persists a batch of inventory movement entries atomically
   */
  saveBatch(
    movements: InventoryMovementEntity[],
  ): Promise<InventoryMovementEntity[]>;

  /**
   * Queries and returns a paginated list of inventory movements matching filter criteria
   */
  list(
    filter: InventoryMovementFilterOptions,
  ): Promise<PaginatedResult<InventoryMovementEntity>>;

  /**
   * Retrieves a movement record by its unique UUID
   */
  findById(id: string): Promise<InventoryMovementEntity | null>;
}
