import { DriverEntity } from "../../domain/driver.entity.js";
import {
  DriverFilterOptions,
  PaginatedResult,
} from "../../domain/fleet.types.js";

/**
 * Port for Driver persistence operations
 * Clean Architecture Application Port - Zero framework/ORM dependencies
 */
export interface DriverRepositoryPort {
  /**
   * Finds a driver by unique UUID
   */
  findById(id: string): Promise<DriverEntity | null>;

  /**
   * Finds a driver profile linked to a specific auth user UUID
   */
  findByUserId(userId: string): Promise<DriverEntity | null>;

  /**
   * Finds the driver currently assigned to a specific vehicle
   */
  findByAssignedVehicleId(vehicleId: string): Promise<DriverEntity | null>;

  /**
   * Finds a driver by unique license number
   */
  findByLicenseNumber(licenseNumber: string): Promise<DriverEntity | null>;

  /**
   * Queries and returns a paginated list of drivers matching filters
   */
  list(filter?: DriverFilterOptions): Promise<PaginatedResult<DriverEntity>>;

  /**
   * Persists or updates a driver record
   */
  save(driver: DriverEntity): Promise<DriverEntity>;

  /**
   * Checks existence of a driver by UUID
   */
  exists(id: string): Promise<boolean>;
}
