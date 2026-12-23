import { StockTransferEntity } from "../../domain/stock-transfer.entity.js";
import { StockTransferFilterOptions } from "../../domain/inventory.types.js";
import { StockTransferDto } from "@occd/contracts";

export interface StockTransferRepositoryPort {
  findById(id: string, client?: unknown): Promise<StockTransferEntity | null>;
  findByIdWithDetails(
    id: string,
    client?: unknown,
  ): Promise<StockTransferDto | null>;
  findByTransferNumber(
    transferNumber: string,
    client?: unknown,
  ): Promise<StockTransferEntity | null>;
  save(
    transfer: StockTransferEntity,
    client?: unknown,
  ): Promise<StockTransferEntity>;
  list(
    filters: StockTransferFilterOptions,
    client?: unknown,
  ): Promise<{ transfers: StockTransferDto[]; total: number }>;
  generateTransferNumber(branchCode: string, client?: unknown): Promise<string>;
}
