import { STOCK_MOVEMENT_TYPES } from "@occd/config";
import { type OpeningBalanceResultDto } from "@occd/contracts";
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

export interface OpeningBalanceItemCommand {
  variantId: string;
  units?: number;
  crates?: number;
  looseUnits?: number;
  batchNumber?: string | null;
}

export interface InitializeOpeningBalanceCommand {
  branchId: string;
  notes?: string | null;
  items: OpeningBalanceItemCommand[];
  performedByUserId?: string | null;
}

/**
 * Use case to initialize opening stock balances for branch warehouse onboarding
 * Disallows overwriting non-zero balances to preserve audit history.
 */
export class InitializeOpeningBalanceUseCase {
  constructor(
    private readonly transactionPort: InventoryTransactionPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort?: BranchReadPort,
  ) {}

  async execute(
    command: InitializeOpeningBalanceCommand,
  ): Promise<OpeningBalanceResultDto> {
    const branchId = command.branchId?.trim();
    if (!branchId) {
      throw new ValidationError("Branch ID is required");
    }

    if (!Array.isArray(command.items) || command.items.length === 0) {
      throw new ValidationError(
        "Opening balance manifest must contain at least one item",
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
          `Cannot initialize opening balance for inactive branch ${branch.name}`,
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

    return await this.transactionPort.runInTransaction(async (uow) => {
      const existingBalances =
        await uow.warehouseBalances.findManyByBranchAndVariantsForUpdate(
          branchId,
          variantIds,
        );

      // Verify no existing non-zero balance is overwritten
      for (const item of command.items) {
        const itemVariantId = item.variantId.trim();
        const existing = existingBalances.get(itemVariantId);
        if (existing && existing.quantityOnHand > 0) {
          const variant = variantMap.get(itemVariantId);
          throw new BusinessRuleError(
            `Opening balance has already been established for variant ${variant?.sku ?? itemVariantId} (${existing.quantityOnHand} units on hand)`,
          );
        }
      }

      const balancesToPersist = new Map<
        string,
        WarehouseInventoryBalanceEntity
      >(existingBalances);
      const movementsToPersist: InventoryMovementEntity[] = [];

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
          if (units > 0) {
            balance.applyDelta(units);
          }
        }

        if (units > 0) {
          const movement = InventoryMovementEntity.create({
            movementType: STOCK_MOVEMENT_TYPES.OPENING_BALANCE,
            variantId: itemVariantId,
            quantityDelta: units,
            destinationBranchId: branchId,
            performedByUserId: command.performedByUserId ?? null,
            referenceType: "OPENING_BALANCE",
            batchNumber: item.batchNumber?.trim() || null,
            notes: command.notes?.trim() || "Initial warehouse opening balance",
          });
          movementsToPersist.push(movement);
        }
      }

      const savedBalances = await uow.warehouseBalances.saveBatch(
        Array.from(balancesToPersist.values()),
      );
      const savedMovements = await uow.movements.saveBatch(movementsToPersist);

      return {
        branchId,
        itemsCount: command.items.length,
        balances: savedBalances.map((b) =>
          InventoryDtoMapper.toWarehouseBalanceDto(
            b,
            variantMap.get(b.variantId),
            branch,
          ),
        ),
        movements: savedMovements.map((m) =>
          InventoryDtoMapper.toInventoryMovementDto(
            m,
            variantMap.get(m.variantId),
            {
              destinationBranch: branch,
            },
          ),
        ),
      };
    });
  }
}
