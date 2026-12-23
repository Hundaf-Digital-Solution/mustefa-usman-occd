import { StockTransferRepositoryPort } from "../ports/stock-transfer-repository.port.js";
import { InventoryTransactionPort } from "../ports/inventory-transaction.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { BranchReadPort } from "../ports/branch-read.port.js";
import { WarehouseInventoryBalanceEntity } from "../../domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../../domain/inventory-movement.entity.js";
import { toBaseUnits } from "../../domain/inventory.types.js";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import { StockTransferDto } from "@occd/contracts";
import {
  NotFoundError,
  ValidationError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export interface ReceiveStockTransferItemCmd {
  variantId: string;
  receivedUnits?: number;
  receivedCrates?: number;
  receivedLooseUnits?: number;
  damagedUnits?: number;
  damagedCrates?: number;
  damagedLooseUnits?: number;
  notes?: string | null;
}

export interface ReceiveStockTransferCommand {
  transferId: string;
  performedByUserId: string;
  notes?: string | null;
  items: ReceiveStockTransferItemCmd[];
}

export class ReceiveStockTransferUseCase {
  constructor(
    private readonly transferRepo: StockTransferRepositoryPort,
    private readonly transactionPort: InventoryTransactionPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(
    command: ReceiveStockTransferCommand,
  ): Promise<StockTransferDto> {
    const transfer = await this.transferRepo.findById(command.transferId);
    if (!transfer) {
      throw new NotFoundError(
        `Stock transfer with ID ${command.transferId} not found`,
      );
    }

    const sourceBranch = await this.branchReadPort.getBranchById(
      transfer.sourceBranchId,
    );
    const destBranch = await this.branchReadPort.getBranchById(
      transfer.destinationBranchId,
    );

    const variantIds = transfer.items.map((i) => i.variantId);
    const variants = await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(variants.map((v) => [v.variantId, v]));

    // Resolve received and damaged base units per variant
    const resolvedReceivedItems: {
      variantId: string;
      quantityReceived: number;
      quantityDamaged: number;
      notes?: string | null;
    }[] = [];

    const cmdMap = new Map(command.items.map((i) => [i.variantId, i]));

    for (const item of transfer.items) {
      const variant = variantMap.get(item.variantId);
      if (!variant) {
        throw new NotFoundError(`Variant with ID ${item.variantId} not found`);
      }

      const cmdItem = cmdMap.get(item.variantId);
      if (!cmdItem) {
        throw new ValidationError(
          `Missing receiving quantities for variant ${variant.sku} in receipt command`,
        );
      }

      const receivedUnits = toBaseUnits(
        {
          units: cmdItem.receivedUnits,
          crates: cmdItem.receivedCrates,
          looseUnits: cmdItem.receivedLooseUnits,
        },
        variant.unitsPerCrate,
      );

      const hasDamagedInput =
        cmdItem.damagedUnits !== undefined ||
        cmdItem.damagedCrates !== undefined ||
        cmdItem.damagedLooseUnits !== undefined;

      const damagedUnits = hasDamagedInput
        ? toBaseUnits(
            {
              units: cmdItem.damagedUnits,
              crates: cmdItem.damagedCrates,
              looseUnits: cmdItem.damagedLooseUnits,
            },
            variant.unitsPerCrate,
          )
        : 0;

      if (receivedUnits < 0 || damagedUnits < 0) {
        throw new ValidationError(
          "Received and damaged units cannot be negative",
        );
      }

      if (receivedUnits + damagedUnits > item.quantityDispatched) {
        throw new BusinessRuleError(
          `Variant ${variant.sku}: accounted units (${receivedUnits} good + ${damagedUnits} damaged = ${
            receivedUnits + damagedUnits
          }) cannot exceed dispatched units (${item.quantityDispatched})`,
        );
      }

      resolvedReceivedItems.push({
        variantId: item.variantId,
        quantityReceived: receivedUnits,
        quantityDamaged: damagedUnits,
        notes: cmdItem.notes,
      });
    }

    // Execute in transaction: add good received stock to destination warehouse, log TRANSFER_IN and RETURN_DAMAGE, update transfer to RECEIVED
    await this.transactionPort.runInTransaction(async (uow) => {
      const destBalances =
        await uow.warehouseBalances.findManyByBranchAndVariantsForUpdate(
          transfer.destinationBranchId,
          variantIds,
        );

      const balancesToPersist: WarehouseInventoryBalanceEntity[] = [];
      const movements: InventoryMovementEntity[] = [];

      for (const rec of resolvedReceivedItems) {
        const variant = variantMap.get(rec.variantId)!;

        // 1. Add good units to destination warehouse
        if (rec.quantityReceived > 0) {
          let destBalance = destBalances.get(rec.variantId);
          if (!destBalance) {
            destBalance = WarehouseInventoryBalanceEntity.create({
              branchId: transfer.destinationBranchId,
              variantId: rec.variantId,
              quantityOnHand: rec.quantityReceived,
              quantityReserved: 0,
            });
            destBalances.set(rec.variantId, destBalance);
          } else {
            destBalance.applyDelta(rec.quantityReceived);
          }
          balancesToPersist.push(destBalance);

          // Audit movement: TRANSFER_IN
          movements.push(
            InventoryMovementEntity.create({
              movementType: STOCK_MOVEMENT_TYPES.TRANSFER_IN,
              variantId: rec.variantId,
              quantityDelta: rec.quantityReceived,
              sourceBranchId: transfer.sourceBranchId,
              destinationBranchId: transfer.destinationBranchId,
              performedByUserId: command.performedByUserId,
              referenceType: "STOCK_TRANSFER",
              referenceId: transfer.id,
              notes: `Received at ${destBranch?.name ?? "destination"} in transfer ${transfer.transferNumber} from ${sourceBranch?.name ?? "source"}`,
            }),
          );
        }

        // 2. Audit breakage/damaged units in transit
        if (rec.quantityDamaged > 0) {
          movements.push(
            InventoryMovementEntity.create({
              movementType: STOCK_MOVEMENT_TYPES.RETURN_DAMAGE,
              variantId: rec.variantId,
              quantityDelta: -rec.quantityDamaged,
              sourceBranchId: transfer.sourceBranchId,
              destinationBranchId: transfer.destinationBranchId,
              performedByUserId: command.performedByUserId,
              referenceType: "STOCK_TRANSFER",
              referenceId: transfer.id,
              notes: `Transit breakage for ${variant.sku} logged on transfer ${transfer.transferNumber} (${rec.quantityDamaged} units damaged): ${rec.notes ?? "In-transit transit damage"}`,
            }),
          );
        }
      }

      // Save balances
      if (balancesToPersist.length > 0) {
        await uow.warehouseBalances.saveBatch(balancesToPersist);
      }

      // Save movements
      if (movements.length > 0) {
        await uow.movements.saveBatch(movements);
      }

      // Update transfer entity status to RECEIVED
      transfer.receive({
        userId: command.performedByUserId,
        receivedItems: resolvedReceivedItems,
        notes: command.notes,
      });

      // Save transfer entity
      if (uow.stockTransfers) {
        await uow.stockTransfers.save(transfer);
      } else {
        await this.transferRepo.save(transfer);
      }
    });

    const detailed = await this.transferRepo.findByIdWithDetails(transfer.id);
    if (!detailed) {
      throw new BusinessRuleError(
        "Failed to retrieve received transfer details",
      );
    }

    return detailed;
  }
}
