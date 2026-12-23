import {
  ApproveStockAllocationInput,
  StockAllocationRequestDto,
} from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { DrizzleStockAllocationRepository } from "../../infrastructure/drizzle-stock-allocation.repository.js";
import { toStockAllocationRequestDto } from "../daily-stock-session.mapper.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export interface ApproveStockAllocationCommand extends ApproveStockAllocationInput {
  id: string;
  allocations?: { variantId: string; approvedUnits: number }[];
}

export class ApproveStockAllocationUseCase {
  constructor(private readonly db: DatabaseInstance) {}

  async execute(
    input: ApproveStockAllocationCommand,
    reviewedByUserId: string,
  ): Promise<StockAllocationRequestDto> {
    const allocationRepo = new DrizzleStockAllocationRepository(this.db);
    const request = await allocationRepo.findById(input.id);

    if (!request) {
      throw new NotFoundError(
        `Stock allocation request with ID '${input.id}' not found.`,
      );
    }

    request.approve(
      reviewedByUserId,
      input.allocations,
      input.notes ?? undefined,
    );
    const saved = await allocationRepo.save(request);
    return toStockAllocationRequestDto(saved);
  }
}
