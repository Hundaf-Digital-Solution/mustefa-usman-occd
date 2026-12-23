import { randomUUID } from "node:crypto";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import { type StockReceiptResultDto } from "@occd/contracts";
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

export interface ReceiveStockItemCommand {
  variantId: string;
  units?: number;
  crates?: number;
  looseUnits?: number;
  batchNumber?: string | null;
}

export interface ReceiveStockCommand {
  branchId: string;
  supplierReference?: string | null;
  notes?: string | null;
  items: ReceiveStockItemCommand[];
  performedByUserId?: string | null;
}

/**
 * Use case to receive inventory shipments into a branch warehouse
 * Handles multi-item manifests atomically under pessimistic row-level locking.
 */
export class ReceiveStockUseCase {
  constructor(
    private readonly transactionPort: InventoryTransactionPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort?: BranchReadPort,
  ) {}

  async execute(command: ReceiveStockCommand): Promise<StockReceiptResultDto> {
    const branchId = command.branchId?.trim();
    if (!branchId) {
      throw new ValidationError("Branch ID is required");
    }

    if (!Array.isArray(command.items) || command.items.length === 0) {
      throw new ValidationError(
        "Stock receipt manifest must contain at least one item",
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
          `Cannot receive stock into inactive branch ${branch.name}`,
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

    const referenceId = randomUUID();
    const receiptReference =
      command.supplierReference?.trim() ||
      `REC-${Date.now().toString(36).toUpperCase()}`;

    return await this.transactionPort.runInTransaction(async (uow) => {
      const existingBalances =
        await uow.warehouseBalances.findManyByBranchAndVariantsForUpdate(
          branchId,
          variantIds,
        );

      const balancesToPersist = new Map<
        string,
        WarehouseInventoryBalanceEntity
      >(existingBalances);
      const movementsToPersist: InventoryMovementEntity[] = [];
      let totalUnitsReceived = 0;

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
            `Received quantity for variant ${variant.sku} must be greater than zero`,
          );
        }

        totalUnitsReceived += units;

        let balance = balancesToPersist.get(itemVariantId);
        if (!balance) {
          balance = WarehouseInventoryBalanceEntity.create({
            branchId,
            variantId: itemVariantId,
            quantityOnHand: units,
            quantityReserved: 0,
          });
          balancesToPersist.set(itemVariantId, balance);
        } else {
          balance.applyDelta(units);
        }

        const notes = command.supplierReference?.trim()
          ? `Supplier: ${command.supplierReference.trim()}${command.notes ? ` - ${command.notes.trim()}` : ""}`
          : command.notes?.trim() || "Supplier shipment stock receipt";

        const movement = InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
          variantId: itemVariantId,
          quantityDelta: units,
          destinationBranchId: branchId,
          referenceType: "PURCHASE_RECEIPT",
          referenceId,
          batchNumber: item.batchNumber?.trim() || null,
          notes,
          performedByUserId: command.performedByUserId ?? null,
        });

        movementsToPersist.push(movement);
      }

      const savedBalances = await uow.warehouseBalances.saveBatch(
        Array.from(balancesToPersist.values()),
      );
      const savedMovements = await uow.movements.saveBatch(movementsToPersist);

      return {
        receiptReference,
        branchId,
        itemsCount: command.items.length,
        totalUnitsReceived,
        movements: savedMovements.map((m) =>
          InventoryDtoMapper.toInventoryMovementDto(
            m,
            variantMap.get(m.variantId),
            {
              destinationBranch: branch,
            },
          ),
        ),
        updatedBalances: savedBalances.map((b) =>
          InventoryDtoMapper.toWarehouseBalanceDto(
            b,
            variantMap.get(b.variantId),
            branch,
          ),
        ),
      };
    });
  }
}
