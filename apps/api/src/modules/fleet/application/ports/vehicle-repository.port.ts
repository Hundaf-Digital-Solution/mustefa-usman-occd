import { VehicleEntity } from "../../domain/vehicle.entity.js";
import {
  VehicleFilterOptions,
  PaginatedResult,
} from "../../domain/fleet.types.js";

/**
 * Port for Vehicle persistence operations
 * Clean Architecture Application Port - Zero framework/ORM dependencies
 */
export interface VehicleRepositoryPort {
  /**
   * Finds a vehicle by unique UUID
   */
  findById(id: string): Promise<VehicleEntity | null>;

  /**
   * Finds a vehicle by unique uppercase code
   */
  findByCode(code: string): Promise<VehicleEntity | null>;

  /**
   * Finds a vehicle by unique license plate number
   */
  findByPlateNumber(plateNumber: string): Promise<VehicleEntity | null>;

  /**
   * Queries and returns a paginated list of vehicles matching filters
   */
  list(filter?: VehicleFilterOptions): Promise<PaginatedResult<VehicleEntity>>;

  /**
   * Persists or updates a vehicle record
   */
  save(vehicle: VehicleEntity): Promise<VehicleEntity>;

  /**
   * Checks existence of a vehicle by UUID
   */
  exists(id: string): Promise<boolean>;
}
