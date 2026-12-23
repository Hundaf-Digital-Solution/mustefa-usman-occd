import { VehicleLoadingDocumentEntity } from "../../domain/vehicle-loading.entity.js";
import {
  VehicleLoadingFilterOptions,
  PaginatedResult,
} from "../../domain/fleet.types.js";

/**
 * Port for Vehicle Loading Document persistence operations
 * Clean Architecture Application Port - Zero framework/ORM dependencies
 */
export interface VehicleLoadingRepositoryPort {
  /**
   * Finds a loading document by unique UUID including its line items
   */
  findById(id: string): Promise<VehicleLoadingDocumentEntity | null>;

  /**
   * Finds a loading document by document number
   */
  findByDocumentNumber(
    documentNumber: string,
  ): Promise<VehicleLoadingDocumentEntity | null>;

  /**
   * Queries and returns a paginated list of vehicle loading documents
   */
  list(
    filter?: VehicleLoadingFilterOptions,
  ): Promise<PaginatedResult<VehicleLoadingDocumentEntity>>;

  /**
   * Persists or updates a vehicle loading document and its associated lines
   */
  save(
    document: VehicleLoadingDocumentEntity,
  ): Promise<VehicleLoadingDocumentEntity>;

  /**
   * Generates next sequential document number for vehicle loading (e.g. VLD-AA-20260909-0001)
   */
  generateNextDocumentNumber(branchCode: string): Promise<string>;
}
