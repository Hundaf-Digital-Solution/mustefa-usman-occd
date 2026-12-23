/**
 * Read model representing warehouse stock availability for downstream contexts
 */
export interface VariantStockAvailability {
  variantId: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
}

/**
 * Public Inter-Module Read Port for Warehouse Inventory
 *
 * Downstream bounded contexts (Sales Orders, Driver Vehicle Staging, Daily Reconciliation)
 * MUST consume inventory stock data strictly through this port.
 * Direct queries to inventory_* database tables are forbidden across module boundaries.
 */
export interface InventoryReadPort {
  /**
   * Retrieves the net available quantity for a single variant at a branch warehouse depot
   */
  getAvailableStock(branchId: string, variantId: string): Promise<number>;

  /**
   * Checks whether all requested line items can be fulfilled from available stock
   */
  checkStockAvailability(
    branchId: string,
    items: Array<{ variantId: string; quantity: number }>,
  ): Promise<boolean>;

  /**
   * Batch retrieves stock availability for variants at a branch warehouse depot
   */
  getWarehouseBalances(
    branchId: string,
    variantIds?: string[],
  ): Promise<VariantStockAvailability[]>;
}
