import { type StockAllocationStatus } from "@occd/config";
import { StockAllocationRequestEntity } from "../../domain/stock-allocation.entity.js";

export interface StockAllocationFilterOptions {
  sessionId?: string;
  branchId?: string;
  vehicleId?: string;
  driverId?: string;
  status?: StockAllocationStatus;
  page?: number;
  limit?: number;
}

export interface PaginatedStockAllocations {
  items: StockAllocationRequestEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StockAllocationRepositoryPort {
  findById(id: string): Promise<StockAllocationRequestEntity | null>;
  findByRequestNumber(
    requestNumber: string,
  ): Promise<StockAllocationRequestEntity | null>;
  list(
    filter?: StockAllocationFilterOptions,
  ): Promise<PaginatedStockAllocations>;
  save(
    request: StockAllocationRequestEntity,
  ): Promise<StockAllocationRequestEntity>;
  generateNextRequestNumber(branchCode: string): Promise<string>;
}
