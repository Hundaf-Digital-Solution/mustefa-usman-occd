import { VehicleInventoryBalanceEntity } from "../../domain/vehicle-balance.entity.js";
import { VehicleBalanceFilterOptions } from "../../domain/fleet.types.js";

/**
 * Port for Vehicle Inventory Balance persistence operations
 * Clean Architecture Application Port - Zero framework/ORM dependencies
 */
export interface VehicleBalanceRepositoryPort {
  /**
   * Finds a single mobile balance by vehicle UUID and product variant UUID
   */
  findByVehicleAndVariant(
    vehicleId: string,
    variantId: string,
  ): Promise<VehicleInventoryBalanceEntity | null>;

  /**
   * Finds a single mobile balance with a pessimistic row-level lock (FOR UPDATE)
   * Guaranteed to be executed within a database transaction context
   */
  findByVehicleAndVariantForUpdate(
    vehicleId: string,
    variantId: string,
  ): Promise<VehicleInventoryBalanceEntity | null>;

  /**
   * Finds multiple mobile balances with row-level locks for batch transactions (e.g. loading or return)
   */
  findManyByVehicleAndVariantsForUpdate(
    vehicleId: string,
    variantIds: string[],
  ): Promise<Map<string, VehicleInventoryBalanceEntity>>;

  /**
   * Lists all current stock balances held on a vehicle
   */
  listByVehicle(
    vehicleId: string,
    filter?: VehicleBalanceFilterOptions,
  ): Promise<VehicleInventoryBalanceEntity[]>;

  /**
   * Calculates total base units of all variants currently on board a vehicle
   */
  getTotalUnitsOnVehicle(vehicleId: string): Promise<number>;

  /**
   * Persists or updates a vehicle inventory balance record
   */
  save(
    balance: VehicleInventoryBalanceEntity,
  ): Promise<VehicleInventoryBalanceEntity>;

  /**
   * Batch persists or updates multiple vehicle inventory balance records
   */
  saveBatch(
    balances: VehicleInventoryBalanceEntity[],
  ): Promise<VehicleInventoryBalanceEntity[]>;
}
