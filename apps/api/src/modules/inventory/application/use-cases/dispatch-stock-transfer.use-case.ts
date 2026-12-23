import { StockTransferRepositoryPort } from "../ports/stock-transfer-repository.port.js";
import { InventoryTransactionPort } from "../ports/inventory-transaction.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { BranchReadPort } from "../ports/branch-read.port.js";
import { InventoryMovementEntity } from "../../domain/inventory-movement.entity.js";
import { toBaseUnits } from "../../domain/inventory.types.js";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import { StockTransferDto } from "@occd/contracts";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export interface DispatchStockTransferItemCmd {
  variantId: string;
  units?: number;
  crates?: number;
  looseUnits?: number;
  batchNumber?: string | null;
}

export interface DispatchStockTransferCommand {
  transferId: string;
  performedByUserId: string;
  vehicleId?: string | null;
  driverId?: string | null;
  notes?: string | null;
  dispatchedItems?: DispatchStockTransferItemCmd[];
}

export class DispatchStockTransferUseCase {
  constructor(
    private readonly transferRepo: StockTransferRepositoryPort,
    private readonly transactionPort: InventoryTransactionPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(
    command: DispatchStockTransferCommand,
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

    // Resolve dispatched units per variant
    const resolvedDispatchedItems: {
      variantId: string;
      quantityDispatched: number;
      batchNumber?: string | null;
    }[] = [];

    if (command.dispatchedItems && command.dispatchedItems.length > 0) {
      for (const cmdItem of command.dispatchedItems) {
        const variant = variantMap.get(cmdItem.variantId);
        if (!variant) {
          throw new NotFoundError(
            `Variant with ID ${cmdItem.variantId} not found`,
          );
        }
        const units = toBaseUnits(
          {
            units: cmdItem.units,
            crates: cmdItem.crates,
            looseUnits: cmdItem.looseUnits,
          },
          variant.unitsPerCrate,
        );
        resolvedDispatchedItems.push({
          variantId: cmdItem.variantId,
          quantityDispatched: units,
          batchNumber: cmdItem.batchNumber,
        });
      }
    } else {
      // Dispatch requested quantities by default
      for (const item of transfer.items) {
        resolvedDispatchedItems.push({
          variantId: item.variantId,
          quantityDispatched: item.quantityRequested,
          batchNumber: item.batchNumber,
        });
      }
    }

    // Execute in transaction: deduct from source warehouse, record TRANSFER_OUT movement, update transfer to IN_TRANSIT
    await this.transactionPort.runInTransaction(async (uow) => {
      const sourceBalances =
        await uow.warehouseBalances.findManyByBranchAndVariantsForUpdate(
          transfer.sourceBranchId,
          variantIds,
        );

      const movements: InventoryMovementEntity[] = [];

      for (const disp of resolvedDispatchedItems) {
        const variant = variantMap.get(disp.variantId)!;
        const sourceBalance = sourceBalances.get(disp.variantId);

        if (
          !sourceBalance ||
          sourceBalance.availableQuantity < disp.quantityDispatched
        ) {
          const available = sourceBalance ? sourceBalance.availableQuantity : 0;
          throw new BusinessRuleError(
            `Insufficient available stock for ${variant.sku} at source branch ${sourceBranch?.name ?? ""}. Required to dispatch: ${disp.quantityDispatched}, Available: ${available}`,
          );
        }

        // Deduct from source warehouse
        sourceBalance.applyDelta(-disp.quantityDispatched);

        // Record audit ledger movement for TRANSFER_OUT
        movements.push(
          InventoryMovementEntity.create({
            movementType: STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
            variantId: disp.variantId,
            quantityDelta: -disp.quantityDispatched,
            sourceBranchId: transfer.sourceBranchId,
            destinationBranchId: transfer.destinationBranchId,
            performedByUserId: command.performedByUserId,
            referenceType: "STOCK_TRANSFER",
            referenceId: transfer.id,
            batchNumber: disp.batchNumber ?? null,
            notes: `Dispatched in transfer ${transfer.transferNumber} to ${destBranch?.name ?? "destination"}`,
          }),
        );
      }

      // Save updated source balances
      await uow.warehouseBalances.saveBatch(
        Array.from(sourceBalances.values()),
      );

      // Save movement logs
      await uow.movements.saveBatch(movements);

      // Update transfer entity status to IN_TRANSIT
      transfer.dispatch({
        userId: command.performedByUserId,
        vehicleId: command.vehicleId,
        driverId: command.driverId,
        dispatchedItems: resolvedDispatchedItems,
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
        "Failed to retrieve dispatched transfer details",
      );
    }

    return detailed;
  }
}
