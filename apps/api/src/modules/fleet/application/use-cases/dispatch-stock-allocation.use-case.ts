import {
  DispatchStockAllocationInput,
  StockAllocationRequestDto,
} from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { DrizzleStockAllocationRepository } from "../../infrastructure/drizzle-stock-allocation.repository.js";
import { DrizzleDailyStockSessionRepository } from "../../infrastructure/drizzle-daily-stock-session.repository.js";
import { RecordVehicleLoadingUseCase } from "./record-vehicle-loading.use-case.js";
import { toStockAllocationRequestDto } from "../daily-stock-session.mapper.js";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";
import { STOCK_ALLOCATION_STATUS } from "@occd/config";

export interface DispatchStockAllocationCommand extends DispatchStockAllocationInput {
  id: string;
}

export class DispatchStockAllocationUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    input: DispatchStockAllocationCommand,
    dispatchedByUserId: string,
  ): Promise<StockAllocationRequestDto> {
    const allocationRepo = new DrizzleStockAllocationRepository(this.db);
    const sessionRepo = new DrizzleDailyStockSessionRepository(this.db);

    const request = await allocationRepo.findById(input.id);
    if (!request) {
      throw new NotFoundError(
        `Stock allocation request with ID '${input.id}' not found.`,
      );
    }

    if (request.status !== STOCK_ALLOCATION_STATUS.APPROVED) {
      throw new BusinessRuleError(
        `Cannot dispatch allocation request '${request.requestNumber}' in status '${request.status}'. Must be APPROVED.`,
      );
    }

    const session = await sessionRepo.findById(request.sessionId);
    if (!session) {
      throw new NotFoundError(
        `Stock session with ID '${request.sessionId}' not found.`,
      );
    }

    // Build loading items from approved units
    const loadingItems = request.lines.map((line) => ({
      variantId: line.variantId,
      units: line.approvedTotalUnits ?? line.requestedTotalUnits,
    }));

    // Record the vehicle loading document and inventory transfer (deduct warehouse, credit vehicle)
    const recordLoadingUseCase = new RecordVehicleLoadingUseCase(
      this.db,
      this.branchReadPort,
      this.productReadPort,
    );

    const loadingResult = await recordLoadingUseCase.execute(
      {
        branchId: request.branchId,
        vehicleId: request.vehicleId,
        driverId: request.driverId,
        items: loadingItems,
        notes: `Mid-day top-up dispatch for request ${request.requestNumber}`,
      },
      dispatchedByUserId,
    );

    // Update request state
    request.dispatch(loadingResult.id);
    const savedRequest = await allocationRepo.save(request);

    // Update session top-up tallies
    session.addTopUpAllocation(
      loadingResult.totalCrates,
      loadingResult.totalBaseUnits,
      (loadingResult.items ?? []).map((i) => ({
        variantId: i.variantId,
        units: i.totalUnits,
      })),
    );
    await sessionRepo.save(session);

    return toStockAllocationRequestDto(savedRequest);
  }
}
