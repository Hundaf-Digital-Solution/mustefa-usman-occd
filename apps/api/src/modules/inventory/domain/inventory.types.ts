import { type StockMovementType } from "@occd/config";
import { type CrateBreakdown } from "@occd/contracts";
import { ValidationError } from "../../../shared/errors/app-error.js";

/**
 * Primitive properties for Warehouse Inventory Balance persistence and mapping
 */
export interface WarehouseBalancePrimitive {
  id: string;
  branchId: string;
  variantId: string;
  quantityOnHand: number;
  quantityReserved: number;
  updatedAt: Date;
}

/**
 * Primitive properties for Inventory Movement persistence and mapping
 */
export interface InventoryMovementPrimitive {
  id: string;
  movementType: StockMovementType;
  variantId: string;
  quantityDelta: number;
  sourceBranchId: string | null;
  sourceVehicleId: string | null;
  destinationBranchId: string | null;
  destinationVehicleId: string | null;
  performedByUserId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  batchNumber: string | null;
  notes: string | null;
  createdAt: Date;
}

/**
 * Filter options for querying warehouse inventory balances
 */
export interface WarehouseBalanceFilterOptions {
  branchId?: string;
  variantId?: string;
  variantIds?: string[];
  packagingType?: string;
  search?: string;
  lowStockOnly?: boolean;
  page?: number;
  limit?: number;
}

/**
 * Filter options for querying inventory movements audit log
 */
export interface InventoryMovementFilterOptions {
  branchId?: string;
  variantId?: string;
  movementType?: StockMovementType;
  referenceType?: string;
  referenceId?: string;
  performedByUserId?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

/**
 * Filter options for querying stock transfers
 */
export interface StockTransferFilterOptions {
  sourceBranchId?: string;
  destinationBranchId?: string;
  branchId?: string;
  status?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

/**
 * Generic paginated result wrapper for inventory domain queries
 */
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Pure domain calculation rule: computes physical crate + loose units breakdown from base units
 */
export function calculateCrateBreakdown(
  totalUnits: number,
  unitsPerCrate: number,
): CrateBreakdown {
  if (!Number.isInteger(totalUnits) || totalUnits < 0) {
    throw new ValidationError(
      `Total units must be a non-negative integer. Received: ${totalUnits}`,
    );
  }
  if (!Number.isInteger(unitsPerCrate) || unitsPerCrate < 1) {
    throw new ValidationError(
      `Units per crate must be a positive integer (>= 1). Received: ${unitsPerCrate}`,
    );
  }

  const crates = Math.floor(totalUnits / unitsPerCrate);
  const looseUnits = totalUnits % unitsPerCrate;
  const formatted = `${crates} crates, ${looseUnits} units`;

  return {
    crates,
    looseUnits,
    totalUnits,
    formatted,
  };
}

/**
 * Pure domain calculation rule: converts flexible crate/loose unit inputs into canonical integer base units
 */
export function toBaseUnits(
  input: { units?: number; crates?: number; looseUnits?: number },
  unitsPerCrate: number,
): number {
  if (!Number.isInteger(unitsPerCrate) || unitsPerCrate < 1) {
    throw new ValidationError(
      `Units per crate must be a positive integer (>= 1). Received: ${unitsPerCrate}`,
    );
  }

  if (input.units !== undefined) {
    if (!Number.isInteger(input.units) || input.units < 0) {
      throw new ValidationError(
        `Units must be a non-negative integer. Received: ${input.units}`,
      );
    }
    return input.units;
  }

  const crates = input.crates ?? 0;
  const looseUnits = input.looseUnits ?? 0;

  if (!Number.isInteger(crates) || crates < 0) {
    throw new ValidationError(
      `Crates must be a non-negative integer. Received: ${crates}`,
    );
  }
  if (!Number.isInteger(looseUnits) || looseUnits < 0) {
    throw new ValidationError(
      `Loose units must be a non-negative integer. Received: ${looseUnits}`,
    );
  }

  return crates * unitsPerCrate + looseUnits;
}
