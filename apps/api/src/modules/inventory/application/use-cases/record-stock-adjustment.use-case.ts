import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import { type StockAdjustmentResultDto } from "@occd/contracts";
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

export interface RecordStockAdjustmentCommand {
  branchId: string;
  variantId: string;
  adjustmentType: "ADJUSTMENT_ADD" | "ADJUSTMENT_SUBTRACT";
  units?: number;
  crates?: number;
  looseUnits?: number;
  reason: string;
  notes?: string | null;
  batchNumber?: string | null;
  performedByUserId?: string | null;
}

/**
 * Use case to record a physical warehouse stock adjustment (e.g. damage, leakage, recount)
 * Executes atomically under pessimistic row-level locking.
 */
export class RecordStockAdjustmentUseCase {
  constructor(
    private readonly transactionPort: InventoryTransactionPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort?: BranchReadPort,
  ) {}

  async execute(
    command: RecordStockAdjustmentCommand,
  ): Promise<StockAdjustmentResultDto> {
    const branchId = command.branchId?.trim();
    const variantId = command.variantId?.trim();
    const reason = command.reason?.trim();

    if (!branchId) {
      throw new ValidationError("Branch ID is required");
    }
    if (!variantId) {
      throw new ValidationError("Variant ID is required");
    }
    if (!reason || reason.length < 2) {
      throw new ValidationError(
        "Adjustment reason is required (minimum 2 characters)",
      );
    }
    if (
      command.adjustmentType !== "ADJUSTMENT_ADD" &&
      command.adjustmentType !== "ADJUSTMENT_SUBTRACT"
    ) {
      throw new ValidationError(
        "Adjustment type must be ADJUSTMENT_ADD or ADJUSTMENT_SUBTRACT",
      );
    }

    let branch: BranchReadModel | null = null;
    if (this.branchReadPort) {
      branch = await this.branchReadPort.getBranchById(branchId);
      if (!branch) {
        throw new NotFoundError(`Branch with ID ${branchId} not found`);
      }
      if (!branch.isActive) {
        throw new BusinessRuleError(
          `Cannot adjust stock for inactive branch ${branch.name}`,
        );
      }
    }

    const variant = await this.productReadPort.getVariantById(variantId);
    if (!variant) {
      throw new NotFoundError(`Product variant with ID ${variantId} not found`);
    }

    const baseUnits = toBaseUnits(
      {
        units: command.units,
        crates: command.crates,
        looseUnits: command.looseUnits,
      },
      variant.unitsPerCrate,
    );

    if (baseUnits <= 0) {
      throw new ValidationError(
        "Adjustment quantity must be greater than zero",
      );
    }

    const signedDelta =
      command.adjustmentType === "ADJUSTMENT_ADD" ? baseUnits : -baseUnits;

    return await this.transactionPort.runInTransaction(async (uow) => {
      let balance = await uow.warehouseBalances.findByBranchAndVariantForUpdate(
        branchId,
        variantId,
      );

      if (!balance) {
        if (signedDelta < 0) {
          throw new BusinessRuleError(
            `Cannot subtract ${baseUnits} units from non-existent inventory balance for ${variant.sku}`,
          );
        }
        balance = WarehouseInventoryBalanceEntity.create({
          branchId,
          variantId,
          quantityOnHand: signedDelta,
          quantityReserved: 0,
        });
      } else {
        balance.applyDelta(signedDelta);
      }

      const movementType =
        command.adjustmentType === "ADJUSTMENT_ADD"
          ? STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD
          : STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT;

      const formattedNotes = command.notes?.trim()
        ? `${reason} - ${command.notes.trim()}`
        : reason;

      const movement = InventoryMovementEntity.create({
        movementType,
        variantId,
        quantityDelta: signedDelta,
        sourceBranchId: signedDelta < 0 ? branchId : null,
        destinationBranchId: signedDelta > 0 ? branchId : null,
        performedByUserId: command.performedByUserId ?? null,
        referenceType: "STOCK_ADJUSTMENT",
        batchNumber: command.batchNumber?.trim() || null,
        notes: formattedNotes,
      });

      const savedBalance = await uow.warehouseBalances.save(balance);
      const savedMovement = await uow.movements.save(movement);

      return {
        balance: InventoryDtoMapper.toWarehouseBalanceDto(
          savedBalance,
          variant,
          branch,
        ),
        movement: InventoryDtoMapper.toInventoryMovementDto(
          savedMovement,
          variant,
          {
            destinationBranch: signedDelta > 0 ? branch : null,
            sourceBranch: signedDelta < 0 ? branch : null,
          },
        ),
      };
    });
  }
}
