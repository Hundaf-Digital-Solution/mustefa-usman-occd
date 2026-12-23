import { StockTransferRepositoryPort } from "../ports/stock-transfer-repository.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { BranchReadPort } from "../ports/branch-read.port.js";
import { StockTransferEntity } from "../../domain/stock-transfer.entity.js";
import { toBaseUnits } from "../../domain/inventory.types.js";
import { STOCK_TRANSFER_STATUS } from "@occd/config";
import { StockTransferDto } from "@occd/contracts";
import {
  ValidationError,
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export interface CreateStockTransferItemCmd {
  variantId: string;
  units?: number;
  crates?: number;
  looseUnits?: number;
  batchNumber?: string | null;
  notes?: string | null;
}

export interface CreateStockTransferCommand {
  sourceBranchId: string;
  destinationBranchId: string;
  vehicleId?: string | null;
  driverId?: string | null;
  notes?: string | null;
  submitDirectly?: boolean;
  items: CreateStockTransferItemCmd[];
  performedByUserId?: string | null;
}

export class CreateStockTransferUseCase {
  constructor(
    private readonly transferRepo: StockTransferRepositoryPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(
    command: CreateStockTransferCommand,
  ): Promise<StockTransferDto> {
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

    const sourceBranch =
      await this.branchReadPort.getBranchById(sourceBranchId);
    if (!sourceBranch) {
      throw new NotFoundError(
        `Source branch with ID ${sourceBranchId} not found`,
      );
    }
    if (!sourceBranch.isActive) {
      throw new BusinessRuleError(
        `Source branch ${sourceBranch.name} is inactive`,
      );
    }

    const destinationBranch =
      await this.branchReadPort.getBranchById(destinationBranchId);
    if (!destinationBranch) {
      throw new NotFoundError(
        `Destination branch with ID ${destinationBranchId} not found`,
      );
    }
    if (!destinationBranch.isActive) {
      throw new BusinessRuleError(
        `Destination branch ${destinationBranch.name} is inactive`,
      );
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

    const transferItems = command.items.map((item) => {
      const variant = variantMap.get(item.variantId.trim())!;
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
          `Requested transfer quantity for variant ${variant.sku} must be greater than zero`,
        );
      }

      return {
        variantId: item.variantId.trim(),
        quantityRequested: units,
        batchNumber: item.batchNumber?.trim() || null,
        notes: item.notes?.trim() || null,
      };
    });

    const transferNumber = await this.transferRepo.generateTransferNumber(
      sourceBranch.code,
    );
    const status =
      command.submitDirectly !== false
        ? STOCK_TRANSFER_STATUS.REQUESTED
        : STOCK_TRANSFER_STATUS.DRAFT;

    const transfer = StockTransferEntity.create({
      transferNumber,
      sourceBranchId,
      destinationBranchId,
      status,
      vehicleId: command.vehicleId ?? null,
      driverId: command.driverId ?? null,
      notes: command.notes ?? null,
      requestedByUserId: command.performedByUserId ?? null,
      requestedAt: new Date(),
      items: transferItems,
    });

    await this.transferRepo.save(transfer);

    const detailed = await this.transferRepo.findByIdWithDetails(transfer.id);
    if (!detailed) {
      throw new BusinessRuleError(
        "Failed to retrieve created transfer details",
      );
    }

    return detailed;
  }
}
