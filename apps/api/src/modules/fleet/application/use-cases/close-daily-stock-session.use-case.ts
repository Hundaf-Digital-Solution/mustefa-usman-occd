import {
  CloseDailyStockSessionInput,
  DailyStockSessionDto,
  VehicleReturnDocumentDto,
  VEHICLE_RETURN_TYPE,
} from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { DrizzleDailyStockSessionRepository } from "../../infrastructure/drizzle-daily-stock-session.repository.js";
import { RecordVehicleReturnUseCase } from "./record-vehicle-return.use-case.js";
import { toDailyStockSessionDto } from "../daily-stock-session.mapper.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export interface CloseDailyStockSessionCommand extends CloseDailyStockSessionInput {
  id: string;
}

export class CloseDailyStockSessionUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    input: CloseDailyStockSessionCommand,
    closedByUserId: string,
  ): Promise<DailyStockSessionDto> {
    const sessionRepo = new DrizzleDailyStockSessionRepository(this.db);
    const session = await sessionRepo.findById(input.id);

    if (!session) {
      throw new NotFoundError(`Stock session with ID '${input.id}' not found.`);
    }

    let returnedSaleableCrates = 0;
    let returnedSaleableUnits = 0;
    let returnedDamagedCrates = 0;
    let returnedDamagedUnits = 0;
    const itemReturnsMap = new Map<
      string,
      {
        variantId: string;
        returnedSaleableUnits: number;
        returnedDamagedUnits: number;
        notes?: string;
      }
    >();

    // 1. If returns exist, execute vehicle return workflow to offload back to warehouse
    if (input.returnedItems && input.returnedItems.length > 0) {
      const returnUseCase = new RecordVehicleReturnUseCase(
        this.db,
        this.branchReadPort,
        this.productReadPort,
      );

      const returnDoc: VehicleReturnDocumentDto = await returnUseCase.execute(
        {
          branchId: session.branchId,
          vehicleId: session.vehicleId,
          driverId: session.driverId,
          items: input.returnedItems,
          notes: `End-of-day return for session ${session.sessionNumber}`,
        },
        closedByUserId,
      );

      for (const line of returnDoc.items ?? []) {
        if (!itemReturnsMap.has(line.variantId)) {
          itemReturnsMap.set(line.variantId, {
            variantId: line.variantId,
            returnedSaleableUnits: 0,
            returnedDamagedUnits: 0,
          });
        }
        const record = itemReturnsMap.get(line.variantId)!;

        if (line.returnType === VEHICLE_RETURN_TYPE.SALEABLE) {
          returnedSaleableCrates += line.crates;
          returnedSaleableUnits += line.totalUnits;
          record.returnedSaleableUnits += line.totalUnits;
        } else {
          returnedDamagedCrates += line.crates;
          returnedDamagedUnits += line.totalUnits;
          record.returnedDamagedUnits += line.totalUnits;
        }
      }
    }

    const returnedEmptiesBottles =
      (input.returnedEmptiesCrates ?? 0) * 24 +
      (input.returnedEmptiesLooseBottles ?? 0);

    // 2. Close and reconcile session domain entity
    session.closeAndReconcile({
      closedByUserId,
      returnedSaleableCrates,
      returnedSaleableUnits,
      returnedDamagedCrates,
      returnedDamagedUnits,
      returnedEmptiesBottles,
      itemReturns: Array.from(itemReturnsMap.values()),
      cashHandedIn: input.cashHandedIn ?? undefined,
      notes: input.notes ?? undefined,
    });

    const savedSession = await sessionRepo.save(session);
    return toDailyStockSessionDto(savedSession);
  }
}
