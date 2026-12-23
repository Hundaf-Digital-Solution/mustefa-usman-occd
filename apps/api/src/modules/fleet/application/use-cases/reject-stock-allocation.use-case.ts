import {
  RejectStockAllocationInput,
  StockAllocationRequestDto,
} from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { DrizzleStockAllocationRepository } from "../../infrastructure/drizzle-stock-allocation.repository.js";
import { toStockAllocationRequestDto } from "../daily-stock-session.mapper.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export interface RejectStockAllocationCommand extends RejectStockAllocationInput {
  id: string;
}

export class RejectStockAllocationUseCase {
  constructor(private readonly db: DatabaseInstance) {}

  async execute(
    input: RejectStockAllocationCommand,
    reviewedByUserId: string,
  ): Promise<StockAllocationRequestDto> {
    const allocationRepo = new DrizzleStockAllocationRepository(this.db);
    const request = await allocationRepo.findById(input.id);

    if (!request) {
      throw new NotFoundError(
        `Stock allocation request with ID '${input.id}' not found.`,
      );
    }

    request.reject(reviewedByUserId, input.rejectionReason);
    const saved = await allocationRepo.save(request);
    return toStockAllocationRequestDto(saved);
  }
}
