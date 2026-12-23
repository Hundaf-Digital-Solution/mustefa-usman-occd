import { randomUUID } from "node:crypto";
import {
  RecordVehicleLoadingInput,
  VehicleLoadingDocumentDto,
} from "@occd/contracts";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { DrizzleVehicleRepository } from "../../infrastructure/drizzle-vehicle.repository.js";
import { DrizzleDriverRepository } from "../../infrastructure/drizzle-driver.repository.js";
import { DrizzleVehicleBalanceRepository } from "../../infrastructure/drizzle-vehicle-balance.repository.js";
import { DrizzleVehicleLoadingRepository } from "../../infrastructure/drizzle-vehicle-loading.repository.js";
import { DrizzleWarehouseBalanceRepository } from "../../../inventory/infrastructure/drizzle-warehouse-balance.repository.js";
import { DrizzleInventoryMovementRepository } from "../../../inventory/infrastructure/drizzle-inventory-movement.repository.js";
import { VehicleInventoryBalanceEntity } from "../../domain/vehicle-balance.entity.js";
import {
  VehicleLoadingDocumentEntity,
  VehicleLoadingLineEntity,
} from "../../domain/vehicle-loading.entity.js";
import { InventoryMovementEntity } from "../../../inventory/domain/inventory-movement.entity.js";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export class RecordVehicleLoadingUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    input: RecordVehicleLoadingInput,
    loadedByUserId: string,
  ): Promise<VehicleLoadingDocumentDto> {
    // 1. Verify branch exists
    const branch = await this.branchReadPort.getBranchById(input.branchId);
    if (!branch) {
      throw new NotFoundError(`Branch with ID '${input.branchId}' not found.`);
    }

    // 2. Fetch catalog details for all requested variants to resolve unitsPerCrate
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

    // 3. Convert input lines to base units and crates
    const computedLines = input.items.map((item) => {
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

      if (totalUnits <= 0) {
        throw new BusinessRuleError(
          `Item total units for variant '${variant.sku}' must be greater than zero.`,
        );
      }

      return {
        variantId: item.variantId,
        crates,
        looseUnits,
        totalUnits,
        batchNumber: item.batchNumber ?? null,
        variant,
      };
    });

    // 4. Calculate total crates and aggregate required units per variant
    const totalCrates = computedLines.reduce(
      (sum, line) => sum + line.crates,
      0,
    );
    const requiredUnitsPerVariant = new Map<string, number>();
    for (const line of computedLines) {
      const current = requiredUnitsPerVariant.get(line.variantId) || 0;
      requiredUnitsPerVariant.set(line.variantId, current + line.totalUnits);
    }

    // Sort variant IDs lexicographically to prevent deadlocks across concurrent transactions
    const sortedVariantIds = [...requiredUnitsPerVariant.keys()].sort();

    // 5. Execute transactional loading manifest orchestration
    return await this.db.transaction(async (tx) => {
      const vehicleRepo = new DrizzleVehicleRepository(tx);
      const driverRepo = new DrizzleDriverRepository(tx);
      const vehicleBalanceRepo = new DrizzleVehicleBalanceRepository(tx);
      const warehouseBalanceRepo = new DrizzleWarehouseBalanceRepository(tx);
      const movementRepo = new DrizzleInventoryMovementRepository(tx);
      const loadingRepo = new DrizzleVehicleLoadingRepository(tx);

      // Verify vehicle
      const vehicle = await vehicleRepo.findById(input.vehicleId);
      if (!vehicle) {
        throw new NotFoundError(
          `Vehicle with ID '${input.vehicleId}' not found.`,
        );
      }
      if (vehicle.branchId !== input.branchId) {
        throw new BusinessRuleError(
          `Vehicle (${vehicle.code}) belongs to branch '${vehicle.branchId}', not loading branch '${input.branchId}'.`,
        );
      }
      vehicle.validateCanBeLoaded();
      vehicle.validateCrateCapacity(totalCrates);

      // Verify driver
      const driver = await driverRepo.findById(input.driverId);
      if (!driver) {
        throw new NotFoundError(
          `Driver with ID '${input.driverId}' not found.`,
        );
      }
      if (driver.branchId !== input.branchId) {
        throw new BusinessRuleError(
          `Driver belongs to branch '${driver.branchId}', not loading branch '${input.branchId}'.`,
        );
      }
      if (!driver.isActive) {
        throw new BusinessRuleError(
          `Driver profile for '${driver.licenseNumber}' is inactive.`,
        );
      }

      // If driver is not currently assigned to this vehicle, assign it
      if (driver.assignedVehicleId !== vehicle.id) {
        driver.assignVehicle({
          id: vehicle.id,
          branchId: vehicle.branchId,
          status: vehicle.status,
          isActive: vehicle.isActive,
        });
        await driverRepo.save(driver);
      }

      // --- PHASE 1: Lock Warehouse Balances (FOR UPDATE) & Debit Stock ---
      const warehouseBalances =
        await warehouseBalanceRepo.findManyByBranchAndVariantsForUpdate(
          input.branchId,
          sortedVariantIds,
        );

      for (const variantId of sortedVariantIds) {
        const requiredUnits = requiredUnitsPerVariant.get(variantId)!;
        const balance = warehouseBalances.get(variantId);
        const variantMeta = variantMap.get(variantId)!;

        if (!balance || balance.availableQuantity < requiredUnits) {
          const available = balance ? balance.availableQuantity : 0;
          throw new BusinessRuleError(
            `Insufficient warehouse inventory for ${variantMeta.productName} (${variantMeta.sku}). Available: ${available} base units, requested: ${requiredUnits} base units.`,
          );
        }

        balance.applyDelta(-requiredUnits);
        await warehouseBalanceRepo.save(balance);
      }

      // --- PHASE 2: Lock Vehicle Balances (FOR UPDATE) & Credit Stock ---
      const vehicleBalances =
        await vehicleBalanceRepo.findManyByVehicleAndVariantsForUpdate(
          input.vehicleId,
          sortedVariantIds,
        );

      for (const variantId of sortedVariantIds) {
        const requiredUnits = requiredUnitsPerVariant.get(variantId)!;
        let vBalance = vehicleBalances.get(variantId);

        if (!vBalance) {
          vBalance = VehicleInventoryBalanceEntity.create({
            vehicleId: input.vehicleId,
            variantId,
            quantityOnHand: 0,
          });
        }

        vBalance.credit(requiredUnits);
        await vehicleBalanceRepo.save(vBalance);
      }

      // --- PHASE 3: Create Document, Confirm & Persist Manifest ---
      const documentNumber = await loadingRepo.generateNextDocumentNumber(
        branch.code,
      );
      const documentId = randomUUID();

      const lineEntities = computedLines.map((line) =>
        VehicleLoadingLineEntity.create({
          id: randomUUID(),
          loadingDocumentId: documentId,
          variantId: line.variantId,
          crates: line.crates,
          looseUnits: line.looseUnits,
          totalUnits: line.totalUnits,
          batchNumber: line.batchNumber,
        }),
      );

      const document = VehicleLoadingDocumentEntity.create({
        id: documentId,
        documentNumber,
        branchId: input.branchId,
        vehicleId: input.vehicleId,
        driverId: input.driverId,
        notes: input.notes,
        loadedByUserId,
        lines: lineEntities,
      });

      // Transition to CONFIRMED
      document.confirm(loadedByUserId, vehicle.capacityCrates);
      await loadingRepo.save(document);

      // --- PHASE 4: Record Immutable Audit Movements ---
      for (const line of lineEntities) {
        // Warehouse Dispatch Movement
        await movementRepo.save(
          InventoryMovementEntity.create({
            movementType: STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
            variantId: line.variantId,
            quantityDelta: -line.totalUnits,
            sourceBranchId: input.branchId,
            destinationVehicleId: input.vehicleId,
            performedByUserId: loadedByUserId,
            referenceType: "VEHICLE_LOADING",
            referenceId: document.id,
            batchNumber: line.batchNumber,
            notes: `Vehicle loading ${document.documentNumber}`,
          }),
        );

        // Vehicle Intake Movement
        await movementRepo.save(
          InventoryMovementEntity.create({
            movementType: STOCK_MOVEMENT_TYPES.TRANSFER_IN,
            variantId: line.variantId,
            quantityDelta: line.totalUnits,
            sourceBranchId: input.branchId,
            destinationVehicleId: input.vehicleId,
            performedByUserId: loadedByUserId,
            referenceType: "VEHICLE_LOADING",
            referenceId: document.id,
            batchNumber: line.batchNumber,
            notes: `Vehicle loading ${document.documentNumber}`,
          }),
        );
      }

      return {
        id: document.id,
        documentNumber: document.documentNumber,
        branchId: document.branchId,
        branchName: branch.name,
        vehicleId: document.vehicleId,
        vehicleCode: vehicle.code,
        vehiclePlateNumber: vehicle.plateNumber,
        driverId: document.driverId,
        status: document.status,
        totalCrates: document.totalCrates,
        totalBaseUnits: document.totalBaseUnits,
        loadedByUserId: document.loadedByUserId,
        confirmedByUserId: document.confirmedByUserId,
        confirmedAt: document.confirmedAt,
        notes: document.notes,
        items: computedLines.map((l, index) => ({
          id: lineEntities[index]!.id,
          loadingDocumentId: document.id,
          variantId: l.variantId,
          crates: l.crates,
          looseUnits: l.looseUnits,
          totalUnits: l.totalUnits,
          batchNumber: l.batchNumber,
          variantSku: l.variant.sku,
          variantName: l.variant.variantName,
          productName: l.variant.productName,
          packagingType: l.variant.packagingType,
          unitsPerCrate: l.variant.unitsPerCrate,
          createdAt: lineEntities[index]!.createdAt,
        })),
        createdAt: document.createdAt,
        updatedAt: document.updatedAt,
      };
    });
  }
}
