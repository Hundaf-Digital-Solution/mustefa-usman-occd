import { DatabaseInstance, db } from "../../../infrastructure/database/client.js";
import {
  InventoryTransactionPort,
  InventoryUnitOfWork,
} from "../application/ports/inventory-transaction.port.js";
import { DrizzleWarehouseBalanceRepository } from "./drizzle-warehouse-balance.repository.js";
import { DrizzleInventoryMovementRepository } from "./drizzle-inventory-movement.repository.js";

/**
 * Drizzle ORM implementation of InventoryTransactionPort
 * Coordinates atomic PostgreSQL transactions ensuring warehouse balances and movement audit
 * records commit or rollback together atomically under row-level locks.
 */
export class DrizzleInventoryTransactionAdapter implements InventoryTransactionPort {
  constructor(private readonly dbInstance: DatabaseInstance = db) {}

  async runInTransaction<T>(work: (uow: InventoryUnitOfWork) => Promise<T>): Promise<T> {
    return await this.dbInstance.transaction(async (tx) => {
      const uow: InventoryUnitOfWork = {
        warehouseBalances: new DrizzleWarehouseBalanceRepository(tx),
        movements: new DrizzleInventoryMovementRepository(tx),
      };
      return await work(uow);
    });
  }
}
