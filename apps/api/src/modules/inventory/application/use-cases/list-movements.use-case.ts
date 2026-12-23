import {
  type InventoryMovementDto,
  type StockMovementType,
} from "@occd/contracts";
import { InventoryMovementRepositoryPort } from "../ports/inventory-movement-repository.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { BranchReadPort, BranchReadModel } from "../ports/branch-read.port.js";
import { PaginatedResult } from "../../domain/inventory.types.js";
import { InventoryDtoMapper } from "./inventory-dto.mapper.js";

export interface ListMovementsInput {
  branchId?: string;
  variantId?: string;
  movementType?: StockMovementType;
  referenceType?: string;
  referenceId?: string;
  performedByUserId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

/**
 * Use case to query the immutable stock movement audit ledger
 */
export class ListMovementsUseCase {
  constructor(
    private readonly movementRepository: InventoryMovementRepositoryPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort?: BranchReadPort,
  ) {}

  async execute(
    input: ListMovementsInput,
  ): Promise<PaginatedResult<InventoryMovementDto>> {
    let parsedStartDate: Date | undefined;
    let parsedEndDate: Date | undefined;

    if (input.startDate?.trim()) {
      const d = new Date(input.startDate.trim());
      if (!isNaN(d.getTime())) {
        parsedStartDate = d;
      }
    }

    if (input.endDate?.trim()) {
      const d = new Date(input.endDate.trim());
      if (!isNaN(d.getTime())) {
        parsedEndDate = d;
      }
    }

    const paginatedMovements = await this.movementRepository.list({
      branchId: input.branchId?.trim() || undefined,
      variantId: input.variantId?.trim() || undefined,
      movementType: input.movementType,
      referenceType: input.referenceType?.trim() || undefined,
      referenceId: input.referenceId?.trim() || undefined,
      performedByUserId: input.performedByUserId?.trim() || undefined,
      startDate: parsedStartDate,
      endDate: parsedEndDate,
      page: input.page,
      limit: input.limit,
    });

    if (paginatedMovements.items.length === 0) {
      return {
        items: [],
        total: paginatedMovements.total,
        page: paginatedMovements.page,
        limit: paginatedMovements.limit,
        totalPages: paginatedMovements.totalPages,
      };
    }

    const variantIds = Array.from(
      new Set(paginatedMovements.items.map((m) => m.variantId)),
    );
    const variants = await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(variants.map((v) => [v.variantId, v]));

    const branchMap = new Map<string, BranchReadModel>();
    if (this.branchReadPort) {
      const branchIds = Array.from(
        new Set(
          paginatedMovements.items
            .flatMap((m) => [m.sourceBranchId, m.destinationBranchId])
            .filter(
              (id): id is string => typeof id === "string" && id.length > 0,
            ),
        ),
      );
      if (branchIds.length > 0) {
        const branches = await this.branchReadPort.getBranchesByIds(branchIds);
        for (const b of branches) {
          branchMap.set(b.id, b);
        }
      }
    }

    const dtos: InventoryMovementDto[] = paginatedMovements.items.map(
      (movement) => {
        const variant = variantMap.get(movement.variantId) ?? null;
        const sourceBranch = movement.sourceBranchId
          ? (branchMap.get(movement.sourceBranchId) ?? null)
          : null;
        const destinationBranch = movement.destinationBranchId
          ? (branchMap.get(movement.destinationBranchId) ?? null)
          : null;

        return InventoryDtoMapper.toInventoryMovementDto(movement, variant, {
          sourceBranch,
          destinationBranch,
        });
      },
    );

    return {
      items: dtos,
      total: paginatedMovements.total,
      page: paginatedMovements.page,
      limit: paginatedMovements.limit,
      totalPages: paginatedMovements.totalPages,
    };
  }
}
