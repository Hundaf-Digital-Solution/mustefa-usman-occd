import {
  RequestStockAllocationInput,
  StockAllocationRequestDto,
} from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { DrizzleStockAllocationRepository } from "../../infrastructure/drizzle-stock-allocation.repository.js";
import { DrizzleDailyStockSessionRepository } from "../../infrastructure/drizzle-daily-stock-session.repository.js";
import {
  StockAllocationRequestEntity,
  StockAllocationLineEntity,
} from "../../domain/stock-allocation.entity.js";
import { toStockAllocationRequestDto } from "../daily-stock-session.mapper.js";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";
import { STOCK_SESSION_STATUS } from "@occd/config";

export class RequestStockAllocationUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    input: RequestStockAllocationInput,
    requestedByUserId: string,
  ): Promise<StockAllocationRequestDto> {
    const sessionRepo = new DrizzleDailyStockSessionRepository(this.db);
    const session = await sessionRepo.findById(input.sessionId);
    if (!session) {
      throw new NotFoundError(
        `Stock session with ID '${input.sessionId}' not found.`,
      );
    }
    if (session.status !== STOCK_SESSION_STATUS.OPEN) {
      throw new BusinessRuleError(
        `Cannot request stock allocation for session '${session.sessionNumber}' with status '${session.status}'. Must be OPEN.`,
      );
    }

    const branch = await this.branchReadPort.getBranchById(session.branchId);
    if (!branch) {
      throw new NotFoundError(
        `Branch with ID '${session.branchId}' not found.`,
      );
    }

    // Resolve variant details
    const variantIds = [...new Set(input.items.map((i) => i.variantId))];
    const catalogVariants =
      await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(catalogVariants.map((v) => [v.variantId, v]));

    for (const vId of variantIds) {
      if (!variantMap.has(vId)) {
        throw new NotFoundError(
          `Product variant '${vId}' not found in product catalog.`,
        );
      }
    }

    // Build allocation lines
    const lines: StockAllocationLineEntity[] = [];
    for (const item of input.items) {
      const variant = variantMap.get(item.variantId)!;
      let totalUnits: number;
      let crates: number;
      let looseUnits: number;

      if (item.units !== undefined) {
        totalUnits = item.units;
        crates = Math.floor(totalUnits / variant.unitsPerCrate);
        looseUnits = totalUnits % variant.unitsPerCrate;
      } else {
        crates = item.crates ?? 0;
        looseUnits = item.looseUnits ?? 0;
        totalUnits = crates * variant.unitsPerCrate + looseUnits;
      }

      lines.push(
        StockAllocationLineEntity.create({
          variantId: item.variantId,
          requestedCrates: crates,
          requestedLooseUnits: looseUnits,
          requestedTotalUnits: totalUnits,
        }),
      );
    }

    const allocationRepo = new DrizzleStockAllocationRepository(this.db);
    const requestNumber = await allocationRepo.generateNextRequestNumber(
      branch.code,
    );

    const allocationEntity = StockAllocationRequestEntity.create({
      requestNumber,
      sessionId: input.sessionId,
      branchId: session.branchId,
      vehicleId: session.vehicleId,
      driverId: session.driverId,
      requestedByUserId,
      notes: input.notes ?? null,
      lines,
    });

    const saved = await allocationRepo.save(allocationEntity);
    return toStockAllocationRequestDto(saved);
  }
}
