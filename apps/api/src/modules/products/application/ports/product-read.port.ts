/**
 * Read model returned to downstream bounded contexts (Inventory, Sales, Driver Loading, Finance)
 * Intentionally lean and decoupled from persistence tables
 */
export interface ProductVariantReadModel {
  variantId: string;
  productId: string;
  productCode: string;
  productName: string;
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  brandId: string;
  brandCode: string;
  brandName: string;
  sku: string;
  variantName: string;
  packagingType: string;
  sizeVolume: string;
  unitsPerCrate: number;
  unitPrice: string; // Formatted 2-decimal catalog baseline price
  supplierProductCode?: string | null;
  containerVolumeMl?: number | null;
  isReturnable?: boolean;
  crateDepositPrice?: string;
  bottleDepositPrice?: string;
  isActive: boolean;
}

/**
 * Public Inter-Module Read Port
 * 
 * Downstream modules (Inventory, Sales, Driver Loading, Reconciliation) MUST interact
 * with the Products bounded context strictly through this port.
 * 
 * Direct queries to products_* Drizzle schemas or internal product repositories are forbidden.
 */
export interface ProductReadPort {
  /**
   * Retrieves a single variant read model by its UUID
   */
  getVariantById(variantId: string): Promise<ProductVariantReadModel | null>;

  /**
   * Retrieves a single variant read model by its unique SKU (e.g. "CC-RGB-350")
   */
  getVariantBySku(sku: string): Promise<ProductVariantReadModel | null>;

  /**
   * Batch retrieves multiple variants by their UUIDs (optimized for sales order line items or inventory manifests)
   */
  getVariantsByIds(variantIds: string[]): Promise<ProductVariantReadModel[]>;

  /**
   * Retrieves all active product variants available in the catalog (useful for driver loading sheet initialization)
   */
  getActiveCatalogVariants(): Promise<ProductVariantReadModel[]>;
}
