import { type VehicleStatus } from "@occd/config";

export interface VehicleReadDto {
  id: string;
  branchId: string;
  code: string;
  plateNumber: string;
  model: string | null;
  capacityCrates: number;
  status: VehicleStatus;
  isActive: boolean;
}

export interface DriverReadDto {
  id: string;
  userId: string;
  branchId: string;
  assignedVehicleId: string | null;
  licenseNumber: string;
  licenseExpiry: Date | null;
  isActive: boolean;
}

export interface VehicleBalanceReadDto {
  variantId: string;
  quantityOnHand: number;
}

/**
 * Inter-Module Read Port: Vehicle & Mobile Inventory
 *
 * Provides safe, decoupled read access to fleet and vehicle stock for downstream
 * contexts (Sales, Mobile Reconciliation, Branch Reporting) without leaking persistence concerns.
 */
export interface VehicleReadPort {
  /**
   * Retrieves vehicle details by UUID
   */
  getVehicleById(id: string): Promise<VehicleReadDto | null>;

  /**
   * Retrieves driver details by auth user UUID
   */
  getDriverByUserId(userId: string): Promise<DriverReadDto | null>;

  /**
   * Retrieves driver details by driver entity UUID
   */
  getDriverById(id: string): Promise<DriverReadDto | null>;

  /**
   * Retrieves quantity on hand (base units) for a specific variant on a vehicle
   */
  getVehicleBalance(vehicleId: string, variantId: string): Promise<number>;

  /**
   * Retrieves all product variant stock balances on a vehicle
   */
  getVehicleBalances(vehicleId: string): Promise<VehicleBalanceReadDto[]>;

  /**
   * Checks whether a vehicle is currently eligible and active for stock loading
   */
  isVehicleAvailableForLoading(
    vehicleId: string,
  ): Promise<{ available: boolean; reason?: string }>;
}
