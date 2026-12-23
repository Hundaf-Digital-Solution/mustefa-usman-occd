import { type WarehouseBalanceDto } from "@occd/contracts";
import { WarehouseBalanceRepositoryPort } from "../ports/warehouse-balance-repository.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { BranchReadPort, BranchReadModel } from "../ports/branch-read.port.js";
import { PaginatedResult } from "../../domain/inventory.types.js";
import { InventoryDtoMapper } from "./inventory-dto.mapper.js";
import {
  ValidationError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export interface GetWarehouseBalancesInput {
  branchId: string;
  variantId?: string;
  search?: string;
  packagingType?: string;
  lowStockOnly?: boolean;
  page?: number;
  limit?: number;
}

/**
 * Use case to query warehouse inventory balances for a branch with catalog enrichment
 */
export class GetWarehouseBalancesUseCase {
  constructor(
    private readonly warehouseBalanceRepository: WarehouseBalanceRepositoryPort,
    private readonly productReadPort: ProductReadPort,
    private readonly branchReadPort?: BranchReadPort,
  ) {}

  async execute(
    input: GetWarehouseBalancesInput,
  ): Promise<PaginatedResult<WarehouseBalanceDto>> {
    const branchId = input.branchId?.trim();
    if (!branchId) {
      throw new ValidationError(
        "Branch ID is required to query warehouse balances",
      );
    }

    let branch: BranchReadModel | null = null;
    if (this.branchReadPort) {
      branch = await this.branchReadPort.getBranchById(branchId);
      if (!branch) {
        throw new NotFoundError(`Branch with ID ${branchId} not found`);
      }
    }

    let matchingVariantIds: string[] | undefined = undefined;
    if (input.search?.trim() || input.packagingType?.trim()) {
      const term = input.search?.trim().toLowerCase();
      const pkg = input.packagingType?.trim().toUpperCase();
      const allVariants = await this.productReadPort.getActiveCatalogVariants();
      const filtered = allVariants.filter((v) => {
        if (pkg && v.packagingType?.toUpperCase() !== pkg) return false;
        if (term) {
          const match =
            v.sku.toLowerCase().includes(term) ||
            v.variantName.toLowerCase().includes(term) ||
            v.productName.toLowerCase().includes(term) ||
            v.productCode.toLowerCase().includes(term) ||
            v.brandName.toLowerCase().includes(term);
          if (!match) return false;
        }
        return true;
      });
      matchingVariantIds = filtered.map((v) => v.variantId);
      if (matchingVariantIds.length === 0) {
        return {
          items: [],
          total: 0,
          page: input.page || 1,
          limit: input.limit || 20,
          totalPages: 0,
        };
      }
    }

    const paginatedBalances =
      await this.warehouseBalanceRepository.listByBranch(branchId, {
        variantId: input.variantId?.trim() || undefined,
        variantIds: matchingVariantIds,
        search: input.search?.trim() || undefined,
        packagingType: input.packagingType?.trim() || undefined,
        lowStockOnly: input.lowStockOnly,
        page: input.page,
        limit: input.limit,
      });

    if (paginatedBalances.items.length === 0) {
      return {
        items: [],
        total: paginatedBalances.total,
        page: paginatedBalances.page,
        limit: paginatedBalances.limit,
        totalPages: paginatedBalances.totalPages,
      };
    }

    const variantIds = Array.from(
      new Set(paginatedBalances.items.map((b) => b.variantId)),
    );
    const variants = await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(variants.map((v) => [v.variantId, v]));

    const dtos: WarehouseBalanceDto[] = paginatedBalances.items.map(
      (balance) => {
        const variant = variantMap.get(balance.variantId) ?? null;
        return InventoryDtoMapper.toWarehouseBalanceDto(
          balance,
          variant,
          branch,
        );
      },
    );

    return {
      items: dtos,
      total: paginatedBalances.total,
      page: paginatedBalances.page,
      limit: paginatedBalances.limit,
      totalPages: paginatedBalances.totalPages,
    };
  }
}
