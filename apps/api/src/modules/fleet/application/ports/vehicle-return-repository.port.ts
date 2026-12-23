import { VehicleReturnDocumentEntity } from "../../domain/vehicle-return.entity.js";
import {
  VehicleReturnFilterOptions,
  PaginatedResult,
} from "../../domain/fleet.types.js";

/**
 * Port for Vehicle Return Document persistence operations
 * Clean Architecture Application Port - Zero framework/ORM dependencies
 */
export interface VehicleReturnRepositoryPort {
  /**
   * Finds a return document by unique UUID including its line items
   */
  findById(id: string): Promise<VehicleReturnDocumentEntity | null>;

  /**
   * Finds a return document by document number
   */
  findByDocumentNumber(
    documentNumber: string,
  ): Promise<VehicleReturnDocumentEntity | null>;

  /**
   * Queries and returns a paginated list of vehicle return documents
   */
  list(
    filter?: VehicleReturnFilterOptions,
  ): Promise<PaginatedResult<VehicleReturnDocumentEntity>>;

  /**
   * Persists or updates a vehicle return document and its associated lines
   */
  save(
    document: VehicleReturnDocumentEntity,
  ): Promise<VehicleReturnDocumentEntity>;

  /**
   * Generates next sequential document number for vehicle returns (e.g. VRD-AA-20260909-0001)
   */
  generateNextDocumentNumber(branchCode: string): Promise<string>;
}
