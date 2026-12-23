import { randomUUID } from "node:crypto";
import {
  RecordVehicleReturnInput,
  VehicleReturnDocumentDto,
  VEHICLE_RETURN_TYPE,
} from "@occd/contracts";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { DrizzleVehicleRepository } from "../../infrastructure/drizzle-vehicle.repository.js";
import { DrizzleDriverRepository } from "../../infrastructure/drizzle-driver.repository.js";
import { DrizzleVehicleBalanceRepository } from "../../infrastructure/drizzle-vehicle-balance.repository.js";
import { DrizzleVehicleReturnRepository } from "../../infrastructure/drizzle-vehicle-return.repository.js";
import { DrizzleWarehouseBalanceRepository } from "../../../inventory/infrastructure/drizzle-warehouse-balance.repository.js";
import { DrizzleInventoryMovementRepository } from "../../../inventory/infrastructure/drizzle-inventory-movement.repository.js";
import { WarehouseInventoryBalanceEntity } from "../../../inventory/domain/warehouse-balance.entity.js";
import {
  VehicleReturnDocumentEntity,
  VehicleReturnLineEntity,
} from "../../domain/vehicle-return.entity.js";
import { InventoryMovementEntity } from "../../../inventory/domain/inventory-movement.entity.js";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export class RecordVehicleReturnUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    input: RecordVehicleReturnInput,
    receivedByUserId: string,
  ): Promise<VehicleReturnDocumentDto> {
    // 1. Verify branch exists
    const branch = await this.branchReadPort.getBranchById(input.branchId);
    if (!branch) {
      throw new NotFoundError(`Branch with ID '${input.branchId}' not found.`);
    }

    // 2. Fetch catalog details for all requested variants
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
        returnType: item.returnType,
        crates,
        looseUnits,
        totalUnits,
        batchNumber: item.batchNumber ?? null,
        variant,
      };
    });

    // 4. Aggregate required debits per variant
    const totalUnitsPerVariant = new Map<string, number>();
    const saleableUnitsPerVariant = new Map<string, number>();

    for (const line of computedLines) {
      const currentTotal = totalUnitsPerVariant.get(line.variantId) || 0;
      totalUnitsPerVariant.set(line.variantId, currentTotal + line.totalUnits);

      if (line.returnType === VEHICLE_RETURN_TYPE.SALEABLE) {
        const currentSaleable =
          saleableUnitsPerVariant.get(line.variantId) || 0;
        saleableUnitsPerVariant.set(
          line.variantId,
          currentSaleable + line.totalUnits,
        );
      }
    }

    // Sort variant IDs lexicographically to prevent deadlocks
    const sortedVariantIds = [...totalUnitsPerVariant.keys()].sort();

    // 5. Execute transactional return reconciliation
    return await this.db.transaction(async (tx) => {
      const vehicleRepo = new DrizzleVehicleRepository(tx);
      const driverRepo = new DrizzleDriverRepository(tx);
      const vehicleBalanceRepo = new DrizzleVehicleBalanceRepository(tx);
      const warehouseBalanceRepo = new DrizzleWarehouseBalanceRepository(tx);
      const movementRepo = new DrizzleInventoryMovementRepository(tx);
      const returnRepo = new DrizzleVehicleReturnRepository(tx);

      // Verify vehicle
      const vehicle = await vehicleRepo.findById(input.vehicleId);
      if (!vehicle) {
        throw new NotFoundError(
          `Vehicle with ID '${input.vehicleId}' not found.`,
        );
      }
      if (vehicle.branchId !== input.branchId) {
        throw new BusinessRuleError(
          `Vehicle (${vehicle.code}) belongs to branch '${vehicle.branchId}', not return branch '${input.branchId}'.`,
        );
      }

      // Verify driver
      const driver = await driverRepo.findById(input.driverId);
      if (!driver) {
        throw new NotFoundError(
          `Driver with ID '${input.driverId}' not found.`,
        );
      }
      if (driver.branchId !== input.branchId) {
        throw new BusinessRuleError(
          `Driver belongs to branch '${driver.branchId}', not return branch '${input.branchId}'.`,
        );
      }

      // --- PHASE 1: Lock Vehicle Balances (FOR UPDATE) & Debit Stock ---
      const vehicleBalances =
        await vehicleBalanceRepo.findManyByVehicleAndVariantsForUpdate(
          input.vehicleId,
          sortedVariantIds,
        );

      for (const variantId of sortedVariantIds) {
        const returnUnits = totalUnitsPerVariant.get(variantId)!;
        const vBalance = vehicleBalances.get(variantId);
        const variantMeta = variantMap.get(variantId)!;

        if (!vBalance || vBalance.quantityOnHand < returnUnits) {
          const onHand = vBalance ? vBalance.quantityOnHand : 0;
          throw new BusinessRuleError(
            `Cannot return stock: vehicle does not hold sufficient mobile inventory for ${variantMeta.productName} (${variantMeta.sku}). On hand: ${onHand} base units, attempted return: ${returnUnits} base units.`,
          );
        }

        vBalance.debit(returnUnits);
        await vehicleBalanceRepo.save(vBalance);
      }

      // --- PHASE 2: Lock Warehouse Balances (FOR UPDATE) & Credit Saleable Stock ---
      const saleableVariantIds = [...saleableUnitsPerVariant.keys()].sort();
      if (saleableVariantIds.length > 0) {
        const warehouseBalances =
          await warehouseBalanceRepo.findManyByBranchAndVariantsForUpdate(
            input.branchId,
            saleableVariantIds,
          );

        for (const variantId of saleableVariantIds) {
          const saleableUnits = saleableUnitsPerVariant.get(variantId)!;
          let wBalance = warehouseBalances.get(variantId);

          if (!wBalance) {
            wBalance = WarehouseInventoryBalanceEntity.create({
              branchId: input.branchId,
              variantId,
              quantityOnHand: 0,
            });
          }

          wBalance.applyDelta(saleableUnits);
          await warehouseBalanceRepo.save(wBalance);
        }
      }

      // --- PHASE 3: Create Document & Persist Manifest ---
      const documentNumber = await returnRepo.generateNextDocumentNumber(
        branch.code,
      );
      const documentId = randomUUID();

      const lineEntities = computedLines.map((line) =>
        VehicleReturnLineEntity.create({
          id: randomUUID(),
          returnDocumentId: documentId,
          variantId: line.variantId,
          returnType: line.returnType,
          crates: line.crates,
          looseUnits: line.looseUnits,
          totalUnits: line.totalUnits,
          batchNumber: line.batchNumber,
        }),
      );

      const document = VehicleReturnDocumentEntity.create({
        id: documentId,
        documentNumber,
        branchId: input.branchId,
        vehicleId: input.vehicleId,
        driverId: input.driverId,
        receivedByUserId,
        notes: input.notes,
        lines: lineEntities,
      });

      await returnRepo.save(document);

      // --- PHASE 4: Record Immutable Audit Movements ---
      for (const line of lineEntities) {
        if (line.returnType === VEHICLE_RETURN_TYPE.SALEABLE) {
          // Saleable return: credited to warehouse stock
          await movementRepo.save(
            InventoryMovementEntity.create({
              movementType: STOCK_MOVEMENT_TYPES.RETURN_STOCK,
              variantId: line.variantId,
              quantityDelta: line.totalUnits,
              sourceVehicleId: input.vehicleId,
              destinationBranchId: input.branchId,
              performedByUserId: receivedByUserId,
              referenceType: "VEHICLE_RETURN",
              referenceId: document.id,
              batchNumber: line.batchNumber,
              notes: `Saleable vehicle return ${document.documentNumber}`,
            }),
          );
        } else {
          // Damaged return: recorded as return damage write-off
          await movementRepo.save(
            InventoryMovementEntity.create({
              movementType: STOCK_MOVEMENT_TYPES.RETURN_DAMAGE,
              variantId: line.variantId,
              quantityDelta: -line.totalUnits,
              sourceVehicleId: input.vehicleId,
              performedByUserId: receivedByUserId,
              referenceType: "VEHICLE_RETURN",
              referenceId: document.id,
              batchNumber: line.batchNumber,
              notes: `Damaged bottle write-off from vehicle return ${document.documentNumber}`,
            }),
          );
        }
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
        totalSaleableUnits: document.totalSaleableUnits,
        totalDamagedUnits: document.totalDamagedUnits,
        receivedByUserId: document.receivedByUserId,
        notes: document.notes,
        items: computedLines.map((l, index) => ({
          id: lineEntities[index]!.id,
          returnDocumentId: document.id,
          variantId: l.variantId,
          returnType: l.returnType,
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
      };
    });
  }
}
