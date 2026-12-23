import { StockAllocationRequestDto } from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { DrizzleStockAllocationRepository } from "../../infrastructure/drizzle-stock-allocation.repository.js";
import { toStockAllocationRequestDto } from "../daily-stock-session.mapper.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetStockAllocationUseCase {
  constructor(private readonly db: DatabaseInstance) {}

  async execute(id: string): Promise<StockAllocationRequestDto> {
    const allocationRepo = new DrizzleStockAllocationRepository(this.db);
    const request = await allocationRepo.findById(id);

    if (!request) {
      throw new NotFoundError(
        `Stock allocation request with ID '${id}' not found.`,
      );
    }

    return toStockAllocationRequestDto(request);
  }
}
