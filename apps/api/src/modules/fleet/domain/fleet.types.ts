import {
  type VehicleStatus,
  type VehicleLoadingStatus,
  type VehicleReturnType,
} from "@occd/config";
import { type CrateBreakdown } from "@occd/contracts";
import { ValidationError } from "../../../shared/errors/app-error.js";

/**
 * ============================================================
 * Fleet Domain Persistence Primitives
 * ============================================================
 */

export interface VehiclePrimitive {
  id: string;
  branchId: string;
  code: string;
  plateNumber: string;
  model: string | null;
  capacityCrates: number;
  status: VehicleStatus;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DriverPrimitive {
  id: string;
  userId: string;
  branchId: string;
  assignedVehicleId: string | null;
  licenseNumber: string;
  licenseExpiry: Date | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface VehicleBalancePrimitive {
  id: string;
  vehicleId: string;
  variantId: string;
  quantityOnHand: number;
  updatedAt: Date;
}

export interface VehicleLoadingLinePrimitive {
  id: string;
  loadingDocumentId: string;
  variantId: string;
  crates: number;
  looseUnits: number;
  totalUnits: number;
  batchNumber: string | null;
  createdAt: Date;
}

export interface VehicleLoadingDocumentPrimitive {
  id: string;
  documentNumber: string;
  branchId: string;
  vehicleId: string;
  driverId: string;
  status: VehicleLoadingStatus;
  totalCrates: number;
  totalBaseUnits: number;
  loadedByUserId: string;
  confirmedByUserId: string | null;
  confirmedAt: Date | null;
  notes: string | null;
  lines?: VehicleLoadingLinePrimitive[];
  createdAt: Date;
  updatedAt: Date;
}

export interface VehicleReturnLinePrimitive {
  id: string;
  returnDocumentId: string;
  variantId: string;
  returnType: VehicleReturnType;
  crates: number;
  looseUnits: number;
  totalUnits: number;
  batchNumber: string | null;
  createdAt: Date;
}

export interface VehicleReturnDocumentPrimitive {
  id: string;
  documentNumber: string;
  branchId: string;
  vehicleId: string;
  driverId: string;
  status: string;
  totalSaleableUnits: number;
  totalDamagedUnits: number;
  receivedByUserId: string;
  notes: string | null;
  lines?: VehicleReturnLinePrimitive[];
  createdAt: Date;
}

/**
 * ============================================================
 * Query & Filter Interfaces
 * ============================================================
 */

export interface VehicleFilterOptions {
  branchId?: string;
  status?: VehicleStatus;
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface DriverFilterOptions {
  branchId?: string;
  search?: string;
  hasVehicle?: boolean;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface VehicleBalanceFilterOptions {
  vehicleId?: string;
  variantId?: string;
  search?: string;
  packagingType?: string;
}

export interface VehicleLoadingFilterOptions {
  branchId?: string;
  vehicleId?: string;
  driverId?: string;
  status?: VehicleLoadingStatus;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

export interface VehicleReturnFilterOptions {
  branchId?: string;
  vehicleId?: string;
  driverId?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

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
