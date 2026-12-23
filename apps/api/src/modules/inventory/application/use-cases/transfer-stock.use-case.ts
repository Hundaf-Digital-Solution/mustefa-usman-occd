import { randomUUID } from "node:crypto";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import { type StockTransferResultDto } from "@occd/contracts";
import { InventoryTransactionPort } from "../ports/inventory-transaction.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { BranchReadPort, BranchReadModel } from "../ports/branch-read.port.js";
import { WarehouseInventoryBalanceEntity } from "../../domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../../domain/inventory-movement.entity.js";
import { toBaseUnits } from "../../domain/inventory.types.js";
import { InventoryDtoMapper } from "./inventory-dto.mapper.js";
import {
  ValidationError,
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export interface TransferStockItemCommand {
  variantId: string;
  units?: number;
  crates?: number;
  looseUnits?: number;
  batchNumber?: string | null;
}

export interface TransferStockCommand {
  sourceBranchId: string;
  destinationBranchId: string;
  notes?: string | null;
  items: TransferStockItemCommand[];
  performedByUserId?: string | null;
}

/**
 * Use case to execute inter-branch warehouse inventory transfers
 * Guarantees atomic dual-branch balance updates and paired TRANSFER_OUT / TRANSFER_IN movements.
 */
export class TransferStockUseCase {
  constructor(
    private readonly transactionPort: InventoryTransactionPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort?: BranchReadPort,
  ) {}

  async execute(
    command: TransferStockCommand,
  ): Promise<StockTransferResultDto> {
    const sourceBranchId = command.sourceBranchId?.trim();
    const destinationBranchId = command.destinationBranchId?.trim();

    if (!sourceBranchId) {
      throw new ValidationError("Source branch ID is required");
    }
    if (!destinationBranchId) {
      throw new ValidationError("Destination branch ID is required");
    }
    if (sourceBranchId === destinationBranchId) {
      throw new ValidationError(
        "Source and destination branches cannot be the same",
      );
    }
    if (!Array.isArray(command.items) || command.items.length === 0) {
      throw new ValidationError(
        "Transfer manifest must contain at least one item",
      );
    }

    let sourceBranch: BranchReadModel | null = null;
    let destinationBranch: BranchReadModel | null = null;

    if (this.branchReadPort) {
      sourceBranch = await this.branchReadPort.getBranchById(sourceBranchId);
      if (!sourceBranch) {
        throw new NotFoundError(
          `Source branch with ID ${sourceBranchId} not found`,
        );
      }
      if (!sourceBranch.isActive) {
        throw new BusinessRuleError(
          `Cannot transfer stock from inactive source branch ${sourceBranch.name}`,
        );
      }

      destinationBranch =
        await this.branchReadPort.getBranchById(destinationBranchId);
      if (!destinationBranch) {
        throw new NotFoundError(
          `Destination branch with ID ${destinationBranchId} not found`,
        );
      }
      if (!destinationBranch.isActive) {
        throw new BusinessRuleError(
          `Cannot transfer stock to inactive destination branch ${destinationBranch.name}`,
        );
      }
    }

    const variantIds = Array.from(
      new Set(command.items.map((i) => i.variantId.trim())),
    );
    const variants = await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(variants.map((v) => [v.variantId, v]));

    for (const item of command.items) {
      if (!variantMap.has(item.variantId.trim())) {
        throw new NotFoundError(
          `Product variant with ID ${item.variantId} not found in catalog`,
        );
      }
    }

    const transferId = randomUUID();

    return await this.transactionPort.runInTransaction(async (uow) => {
      const sourceBalances =
        await uow.warehouseBalances.findManyByBranchAndVariantsForUpdate(
          sourceBranchId,
          variantIds,
        );
      const destBalances =
        await uow.warehouseBalances.findManyByBranchAndVariantsForUpdate(
          destinationBranchId,
          variantIds,
        );

      const sourceBalancesToPersist = new Map<
        string,
        WarehouseInventoryBalanceEntity
      >(sourceBalances);
      const destBalancesToPersist = new Map<
        string,
        WarehouseInventoryBalanceEntity
      >(destBalances);

      const sourceMovements: InventoryMovementEntity[] = [];
      const destMovements: InventoryMovementEntity[] = [];
      let totalUnitsTransferred = 0;

      for (const item of command.items) {
        const itemVariantId = item.variantId.trim();
        const variant = variantMap.get(itemVariantId)!;
        const units = toBaseUnits(
          {
            units: item.units,
            crates: item.crates,
            looseUnits: item.looseUnits,
          },
          variant.unitsPerCrate,
        );

        if (units <= 0) {
          throw new ValidationError(
            `Transfer quantity for variant ${variant.sku} must be greater than zero`,
          );
        }

        totalUnitsTransferred += units;

        const sourceBalance = sourceBalancesToPersist.get(itemVariantId);
        if (!sourceBalance || sourceBalance.availableQuantity < units) {
          const available = sourceBalance ? sourceBalance.availableQuantity : 0;
          throw new BusinessRuleError(
            `Insufficient available stock for variant ${variant.sku} at source branch. Required: ${units}, Available: ${available}`,
          );
        }

        sourceBalance.applyDelta(-units);

        let destBalance = destBalancesToPersist.get(itemVariantId);
        if (!destBalance) {
          destBalance = WarehouseInventoryBalanceEntity.create({
            branchId: destinationBranchId,
            variantId: itemVariantId,
            quantityOnHand: units,
            quantityReserved: 0,
          });
          destBalancesToPersist.set(itemVariantId, destBalance);
        } else {
          destBalance.applyDelta(units);
        }

        const outMovement = InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
          variantId: itemVariantId,
          quantityDelta: -units,
          sourceBranchId,
          destinationBranchId,
          performedByUserId: command.performedByUserId ?? null,
          referenceType: "STOCK_TRANSFER",
          referenceId: transferId,
          batchNumber: item.batchNumber?.trim() || null,
          notes:
            command.notes?.trim() ||
            `Inter-branch transfer to ${destinationBranch?.name ?? destinationBranchId}`,
        });
        sourceMovements.push(outMovement);

        const inMovement = InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.TRANSFER_IN,
          variantId: itemVariantId,
          quantityDelta: units,
          sourceBranchId,
          destinationBranchId,
          performedByUserId: command.performedByUserId ?? null,
          referenceType: "STOCK_TRANSFER",
          referenceId: transferId,
          batchNumber: item.batchNumber?.trim() || null,
          notes:
            command.notes?.trim() ||
            `Inter-branch transfer from ${sourceBranch?.name ?? sourceBranchId}`,
        });
        destMovements.push(inMovement);
      }

      const allBalances = [
        ...Array.from(sourceBalancesToPersist.values()),
        ...Array.from(destBalancesToPersist.values()),
      ];
      await uow.warehouseBalances.saveBatch(allBalances);

      const allMovements = [...sourceMovements, ...destMovements];
      const savedMovements = await uow.movements.saveBatch(allMovements);

      const savedSourceMovements = savedMovements.filter(
        (m) => m.movementType === STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
      );
      const savedDestMovements = savedMovements.filter(
        (m) => m.movementType === STOCK_MOVEMENT_TYPES.TRANSFER_IN,
      );

      return {
        transferId,
        sourceBranchId,
        destinationBranchId,
        itemsCount: command.items.length,
        totalUnitsTransferred,
        sourceMovements: savedSourceMovements.map((m) =>
          InventoryDtoMapper.toInventoryMovementDto(
            m,
            variantMap.get(m.variantId),
            {
              sourceBranch,
              destinationBranch,
            },
          ),
        ),
        destinationMovements: savedDestMovements.map((m) =>
          InventoryDtoMapper.toInventoryMovementDto(
            m,
            variantMap.get(m.variantId),
            {
              sourceBranch,
              destinationBranch,
            },
          ),
        ),
        createdAt: new Date(),
      };
    });
  }
}
