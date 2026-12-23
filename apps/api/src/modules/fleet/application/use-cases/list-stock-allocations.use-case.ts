import {
  ListStockAllocationsQuery,
  StockAllocationRequestDto,
  PaginatedResult,
} from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { DrizzleStockAllocationRepository } from "../../infrastructure/drizzle-stock-allocation.repository.js";
import { toStockAllocationRequestDto } from "../daily-stock-session.mapper.js";

export class ListStockAllocationsUseCase {
  constructor(private readonly db: DatabaseInstance) {}

  async execute(
    query: ListStockAllocationsQuery,
  ): Promise<PaginatedResult<StockAllocationRequestDto>> {
    const allocationRepo = new DrizzleStockAllocationRepository(this.db);
    const result = await allocationRepo.list(query);

    return {
      items: result.items.map(toStockAllocationRequestDto),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
