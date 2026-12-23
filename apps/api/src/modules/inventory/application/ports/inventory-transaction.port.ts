import { WarehouseBalanceRepositoryPort } from "./warehouse-balance-repository.port.js";
import { InventoryMovementRepositoryPort } from "./inventory-movement-repository.port.js";
import { StockTransferRepositoryPort } from "./stock-transfer-repository.port.js";

/**
 * Transactional Unit of Work holding isolated, transaction-scoped repository instances
 */
export interface InventoryUnitOfWork {
  warehouseBalances: WarehouseBalanceRepositoryPort;
  movements: InventoryMovementRepositoryPort;
  stockTransfers?: StockTransferRepositoryPort;
}

/**
 * Transaction Port for coordinating ACID inventory operations across balances and ledger movements
 * Clean Architecture Application Port - Decouples use cases from database transaction APIs
 */
export interface InventoryTransactionPort {
  /**
   * Runs the supplied work function within an isolated database transaction.
   * Commits if the work resolves; automatically rolls back if an error is thrown.
   */
  runInTransaction<T>(
    work: (uow: InventoryUnitOfWork) => Promise<T>,
  ): Promise<T>;
}
