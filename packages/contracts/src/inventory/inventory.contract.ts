import { z } from "zod";
import { STOCK_MOVEMENT_TYPES, type StockMovementType } from "@occd/config";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

export { STOCK_MOVEMENT_TYPES, type StockMovementType };

/**
 * ============================================================
 * Crate Breakdown Projection Contract
 * ============================================================
 * Inventory is stored strictly in base units (bottles/pieces).
 * This projection breaks down base units into crates + loose units
 * using the product variant's unitsPerCrate.
 */
export const CrateBreakdownSchema = z.object({
  crates: z.number().int().nonnegative(),
  looseUnits: z.number().int().nonnegative(),
  totalUnits: z.number().int().nonnegative(),
  formatted: z.string(),
});

export type CrateBreakdown = z.infer<typeof CrateBreakdownSchema>;

/**
 * ============================================================
 * Warehouse Inventory Balance Contracts
 * ============================================================
 */

export const WarehouseBalanceDtoSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantityOnHand: z.number().int().nonnegative(),
  quantityReserved: z.number().int().nonnegative(),
  availableQuantity: z.number().int().nonnegative(),
  // Physical Crate Breakdown Projections
  crates: z.number().int().nonnegative().optional(),
  looseUnits: z.number().int().nonnegative().optional(),
  displayQuantity: z.string().optional(),
  // Catalog Enrichment (populated from ProductReadPort / joins)
  productName: z.string().optional(),
  productCode: z.string().optional(),
  variantName: z.string().optional(),
  variantSku: z.string().optional(),
  packagingType: z.string().optional(),
  sizeVolume: z.string().optional(),
  unitsPerCrate: z.number().int().positive().optional(),
  branchName: z.string().optional(),
  branchCode: z.string().optional(),
  updatedAt: z.union([z.date(), z.string()]),
});

export type WarehouseBalanceDto = z.infer<typeof WarehouseBalanceDtoSchema>;

/**
 * Query schema for listing warehouse inventory balances with filtering & pagination
 */
export const InventoryBalancesQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  search: z.string().trim().optional(),
  packagingType: z.string().trim().optional(),
  lowStockOnly: z.coerce.boolean().optional(),
});

export type InventoryBalancesQuery = z.infer<typeof InventoryBalancesQuerySchema>;

/**
 * ============================================================
 * Inventory Movement Contracts
 * ============================================================
 */

export const InventoryMovementDtoSchema = z.object({
  id: z.string().uuid(),
  movementType: z.nativeEnum(STOCK_MOVEMENT_TYPES),
  variantId: z.string().uuid(),
  quantityDelta: z.number().int(), // signed integer (+ for inbound, - for outbound)
  sourceBranchId: z.string().uuid().nullable().optional(),
  sourceVehicleId: z.string().uuid().nullable().optional(),
  destinationBranchId: z.string().uuid().nullable().optional(),
  destinationVehicleId: z.string().uuid().nullable().optional(),
  performedByUserId: z.string().uuid().nullable().optional(),
  referenceType: z.string().nullable().optional(),
  referenceId: z.string().uuid().nullable().optional(),
  batchNumber: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  // Projection & enriched fields
  deltaCrates: z.number().int().optional(),
  deltaLooseUnits: z.number().int().optional(),
  variantSku: z.string().optional(),
  variantName: z.string().optional(),
  productName: z.string().optional(),
  performedByUserName: z.string().optional(),
  sourceBranchName: z.string().optional(),
  destinationBranchName: z.string().optional(),
  createdAt: z.union([z.date(), z.string()]),
});

export type InventoryMovementDto = z.infer<typeof InventoryMovementDtoSchema>;

/**
 * Query schema for querying inventory movement audit logs
 */
export const InventoryMovementsQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid("Invalid branch UUID").optional(),
  variantId: z.string().uuid("Invalid variant UUID").optional(),
  movementType: z.nativeEnum(STOCK_MOVEMENT_TYPES).optional(),
  referenceType: z.string().trim().optional(),
  referenceId: z.string().uuid("Invalid reference UUID").optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  performedByUserId: z.string().uuid("Invalid user UUID").optional(),
});

export type InventoryMovementsQuery = z.infer<typeof InventoryMovementsQuerySchema>;

/**
 * ============================================================
 * Stock Adjustment Contracts
 * ============================================================
 */

export const STOCK_ADJUSTMENT_TYPES = {
  ADJUSTMENT_ADD: "ADJUSTMENT_ADD",
  ADJUSTMENT_SUBTRACT: "ADJUSTMENT_SUBTRACT",
} as const;

export type StockAdjustmentType = (typeof STOCK_ADJUSTMENT_TYPES)[keyof typeof STOCK_ADJUSTMENT_TYPES];

export const RecordStockAdjustmentSchema = z
  .object({
    branchId: z.string().uuid("Invalid branch UUID"),
    variantId: z.string().uuid("Invalid variant UUID"),
    adjustmentType: z.enum(["ADJUSTMENT_ADD", "ADJUSTMENT_SUBTRACT"], {
      errorMap: () => ({ message: "Adjustment type must be ADJUSTMENT_ADD or ADJUSTMENT_SUBTRACT" }),
    }),
    units: z.number().int("Units must be an integer").positive("Units must be a positive integer").optional(),
    crates: z.number().int("Crates must be an integer").nonnegative("Crates cannot be negative").optional(),
    looseUnits: z.number().int("Loose units must be an integer").nonnegative("Loose units cannot be negative").optional(),
    reason: z
      .string()
      .trim()
      .min(2, "Adjustment reason is required (min 2 characters)")
      .max(100, "Reason must not exceed 100 characters"),
    notes: z.string().trim().max(500, "Notes must not exceed 500 characters").optional().nullable(),
    batchNumber: z.string().trim().max(100, "Batch number must not exceed 100 characters").optional().nullable(),
  })
  .refine(
    (data) => {
      const hasUnits = data.units !== undefined && data.units > 0;
      const hasCratesOrLoose =
        (data.crates !== undefined && data.crates > 0) || (data.looseUnits !== undefined && data.looseUnits > 0);
      return hasUnits || hasCratesOrLoose;
    },
    {
      message: "Must provide either positive units or positive crates/loose units",
      path: ["units"],
    }
  );

export type RecordStockAdjustmentInput = z.infer<typeof RecordStockAdjustmentSchema>;

export const StockAdjustmentResultDtoSchema = z.object({
  balance: WarehouseBalanceDtoSchema,
  movement: InventoryMovementDtoSchema,
});

export type StockAdjustmentResultDto = z.infer<typeof StockAdjustmentResultDtoSchema>;

/**
 * ============================================================
 * Stock Receipt Contracts (Factory / Supplier Shipments)
 * ============================================================
 */

export const StockReceiptItemSchema = z
  .object({
    variantId: z.string().uuid("Invalid variant UUID"),
    units: z.number().int("Units must be an integer").positive("Units must be a positive integer").optional(),
    crates: z.number().int("Crates must be an integer").nonnegative("Crates cannot be negative").optional(),
    looseUnits: z.number().int("Loose units must be an integer").nonnegative("Loose units cannot be negative").optional(),
    batchNumber: z.string().trim().max(100, "Batch number must not exceed 100 characters").optional().nullable(),
  })
  .refine(
    (data) => {
      const hasUnits = data.units !== undefined && data.units > 0;
      const hasCratesOrLoose =
        (data.crates !== undefined && data.crates > 0) || (data.looseUnits !== undefined && data.looseUnits > 0);
      return hasUnits || hasCratesOrLoose;
    },
    {
      message: "Must provide either positive units or positive crates/loose units for receipt item",
      path: ["units"],
    }
  );

export type StockReceiptItemInput = z.infer<typeof StockReceiptItemSchema>;

export const RecordStockReceiptSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID"),
  supplierReference: z.string().trim().max(100, "Supplier reference must not exceed 100 characters").optional().nullable(),
  notes: z.string().trim().max(500, "Notes must not exceed 500 characters").optional().nullable(),
  items: z.array(StockReceiptItemSchema).min(1, "Receipt must contain at least one item"),
});

export type RecordStockReceiptInput = z.infer<typeof RecordStockReceiptSchema>;

export const StockReceiptResultDtoSchema = z.object({
  receiptReference: z.string(),
  branchId: z.string().uuid(),
  itemsCount: z.number().int().nonnegative(),
  totalUnitsReceived: z.number().int().nonnegative(),
  movements: z.array(InventoryMovementDtoSchema),
  updatedBalances: z.array(WarehouseBalanceDtoSchema),
});

export type StockReceiptResultDto = z.infer<typeof StockReceiptResultDtoSchema>;

/**
 * ============================================================
 * Stock Transfer Contracts (Inter-Branch Depots)
 * ============================================================
 */

export const StockTransferItemSchema = z
  .object({
    variantId: z.string().uuid("Invalid variant UUID"),
    units: z.number().int("Units must be an integer").positive("Units must be a positive integer").optional(),
    crates: z.number().int("Crates must be an integer").nonnegative("Crates cannot be negative").optional(),
    looseUnits: z.number().int("Loose units must be an integer").nonnegative("Loose units cannot be negative").optional(),
    batchNumber: z.string().trim().max(100, "Batch number must not exceed 100 characters").optional().nullable(),
  })
  .refine(
    (data) => {
      const hasUnits = data.units !== undefined && data.units > 0;
      const hasCratesOrLoose =
        (data.crates !== undefined && data.crates > 0) || (data.looseUnits !== undefined && data.looseUnits > 0);
      return hasUnits || hasCratesOrLoose;
    },
    {
      message: "Must provide either positive units or positive crates/loose units for transfer item",
      path: ["units"],
    }
  );

export type StockTransferItemInput = z.infer<typeof StockTransferItemSchema>;

export const RecordStockTransferSchema = z
  .object({
    sourceBranchId: z.string().uuid("Invalid source branch UUID"),
    destinationBranchId: z.string().uuid("Invalid destination branch UUID"),
    notes: z.string().trim().max(500, "Notes must not exceed 500 characters").optional().nullable(),
    items: z.array(StockTransferItemSchema).min(1, "Transfer must contain at least one item"),
  })
  .refine((data) => data.sourceBranchId !== data.destinationBranchId, {
    message: "Source and destination branches cannot be the same",
    path: ["destinationBranchId"],
  });

export type RecordStockTransferInput = z.infer<typeof RecordStockTransferSchema>;

export const StockTransferResultDtoSchema = z.object({
  transferId: z.string().uuid(),
  sourceBranchId: z.string().uuid(),
  destinationBranchId: z.string().uuid(),
  itemsCount: z.number().int().nonnegative(),
  totalUnitsTransferred: z.number().int().nonnegative(),
  sourceMovements: z.array(InventoryMovementDtoSchema),
  destinationMovements: z.array(InventoryMovementDtoSchema),
  createdAt: z.union([z.date(), z.string()]),
});

export type StockTransferResultDto = z.infer<typeof StockTransferResultDtoSchema>;

/**
 * ============================================================
 * Opening Balance Contracts
 * ============================================================
 */

export const OpeningBalanceItemSchema = z.object({
  variantId: z.string().uuid("Invalid variant UUID"),
  units: z.number().int("Units must be an integer").nonnegative("Units cannot be negative").optional(),
  crates: z.number().int("Crates must be an integer").nonnegative("Crates cannot be negative").optional(),
  looseUnits: z.number().int("Loose units must be an integer").nonnegative("Loose units cannot be negative").optional(),
  batchNumber: z.string().trim().max(100, "Batch number must not exceed 100 characters").optional().nullable(),
});

export type OpeningBalanceItemInput = z.infer<typeof OpeningBalanceItemSchema>;

export const InitializeOpeningBalanceSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID"),
  notes: z.string().trim().max(500, "Notes must not exceed 500 characters").optional().nullable(),
  items: z.array(OpeningBalanceItemSchema).min(1, "Must provide at least one item for opening balance"),
});

export type InitializeOpeningBalanceInput = z.infer<typeof InitializeOpeningBalanceSchema>;

export const OpeningBalanceResultDtoSchema = z.object({
  branchId: z.string().uuid(),
  itemsCount: z.number().int().nonnegative(),
  balances: z.array(WarehouseBalanceDtoSchema),
  movements: z.array(InventoryMovementDtoSchema),
});

export type OpeningBalanceResultDto = z.infer<typeof OpeningBalanceResultDtoSchema>;
