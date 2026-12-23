import { StockTransferRepositoryPort } from "../ports/stock-transfer-repository.port.js";
import {
  StockTransferFilterOptions,
  PaginatedResult,
} from "../../domain/inventory.types.js";
import { StockTransferDto } from "@occd/contracts";

export class ListStockTransfersUseCase {
  constructor(private readonly transferRepo: StockTransferRepositoryPort) {}

  async execute(
    filters: StockTransferFilterOptions,
  ): Promise<PaginatedResult<StockTransferDto>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));

    const { transfers, total } = await this.transferRepo.list({
      ...filters,
      page,
      limit,
    });

    const totalPages = Math.ceil(total / limit);

    return {
      items: transfers,
      total,
      page,
      limit,
      totalPages,
    };
  }
}
