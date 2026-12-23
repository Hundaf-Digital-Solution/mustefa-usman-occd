import {
  StartDailyStockSessionInput,
  DailyStockSessionDto,
} from "@occd/contracts";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { DrizzleDailyStockSessionRepository } from "../../infrastructure/drizzle-daily-stock-session.repository.js";
import { DrizzleVehicleRepository } from "../../infrastructure/drizzle-vehicle.repository.js";
import { DrizzleDriverRepository } from "../../infrastructure/drizzle-driver.repository.js";
import {
  DailyStockSessionEntity,
  DailyStockSessionItemEntity,
} from "../../domain/daily-stock-session.entity.js";
import { RecordVehicleLoadingUseCase } from "./record-vehicle-loading.use-case.js";
import { toDailyStockSessionDto } from "../daily-stock-session.mapper.js";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export class StartDailyStockSessionUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    input: StartDailyStockSessionInput,
    openedByUserId: string,
  ): Promise<DailyStockSessionDto> {
    // 1. Verify branch exists
    const branch = await this.branchReadPort.getBranchById(input.branchId);
    if (!branch) {
      throw new NotFoundError(`Branch with ID '${input.branchId}' not found.`);
    }

    const sessionRepo = new DrizzleDailyStockSessionRepository(this.db);
    const vehicleRepo = new DrizzleVehicleRepository(this.db);
    const driverRepo = new DrizzleDriverRepository(this.db);

    // 2. Verify vehicle exists
    const vehicle = await vehicleRepo.findById(input.vehicleId);
    if (!vehicle) {
      throw new NotFoundError(
        `Vehicle with ID '${input.vehicleId}' not found.`,
      );
    }
    if (vehicle.branchId !== input.branchId) {
      throw new BusinessRuleError(
        `Vehicle '${vehicle.code}' belongs to branch '${vehicle.branchId}', not session branch '${input.branchId}'.`,
      );
    }

    // 3. Verify driver exists
    const driver = await driverRepo.findById(input.driverId);
    if (!driver) {
      throw new NotFoundError(`Driver with ID '${input.driverId}' not found.`);
    }
    if (driver.branchId !== input.branchId) {
      throw new BusinessRuleError(
        `Driver belongs to branch '${driver.branchId}', not session branch '${input.branchId}'.`,
      );
    }
    if (!driver.isActive) {
      throw new BusinessRuleError(`Driver '${driver.id}' is inactive.`);
    }

    const sessionDate: string =
      input.sessionDate ?? new Date().toISOString().split("T")[0]!;

    // 4. Check for existing open session for this vehicle on this date
    const existingSession = await sessionRepo.findActiveSession(
      input.branchId,
      input.vehicleId,
      sessionDate,
    );
    if (existingSession) {
      throw new BusinessRuleError(
        `An active stock session (${existingSession.sessionNumber}) already exists for vehicle '${vehicle.plateNumber}' on ${sessionDate}.`,
      );
    }

    // 5. If morning loading items are supplied, execute loading workflow
    let openingLoadingDocumentId: string | null = null;
    let totalMorningLoadedCrates = 0;
    let totalMorningLoadedUnits = 0;
    const sessionItems: DailyStockSessionItemEntity[] = [];

    if (input.items && input.items.length > 0) {
      const recordLoadingUseCase = new RecordVehicleLoadingUseCase(
        this.db,
        this.branchReadPort,
        this.productReadPort,
      );

      const loadingResult = await recordLoadingUseCase.execute(
        {
          branchId: input.branchId,
          vehicleId: input.vehicleId,
          driverId: input.driverId,
          items: input.items,
          notes: `Morning opening load for session date ${sessionDate}`,
        },
        openedByUserId,
      );

      openingLoadingDocumentId = loadingResult.id;
      totalMorningLoadedCrates = loadingResult.totalCrates;
      totalMorningLoadedUnits = loadingResult.totalBaseUnits;

      if (loadingResult.items) {
        for (const item of loadingResult.items) {
          sessionItems.push(
            DailyStockSessionItemEntity.create({
              variantId: item.variantId,
              morningLoadedUnits: item.totalUnits,
            }),
          );
        }
      }
    }

    // 6. Generate next session number
    const sessionNumber = await sessionRepo.generateNextSessionNumber(
      branch.code,
    );

    // 7. Create domain entity and save
    const sessionEntity = DailyStockSessionEntity.create({
      sessionNumber,
      sessionDate,
      branchId: input.branchId,
      vehicleId: input.vehicleId,
      driverId: input.driverId,
      openingLoadingDocumentId,
      totalMorningLoadedCrates,
      totalMorningLoadedUnits,
      notes: input.notes ?? null,
      openedByUserId,
      items: sessionItems,
    });

    const savedSession = await sessionRepo.save(sessionEntity);
    return toDailyStockSessionDto(savedSession);
  }
}
