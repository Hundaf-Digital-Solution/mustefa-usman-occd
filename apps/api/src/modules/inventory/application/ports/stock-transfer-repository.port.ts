import { StockTransferEntity } from "../../domain/stock-transfer.entity.js";
import { StockTransferFilterOptions } from "../../domain/inventory.types.js";
import { StockTransferDto } from "@occd/contracts";

export interface StockTransferRepositoryPort {
  findById(id: string, client?: any): Promise<StockTransferEntity | null>;
  findByIdWithDetails(id: string, client?: any): Promise<StockTransferDto | null>;
  findByTransferNumber(transferNumber: string, client?: any): Promise<StockTransferEntity | null>;
  save(transfer: StockTransferEntity, client?: any): Promise<StockTransferEntity>;
  list(filters: StockTransferFilterOptions, client?: any): Promise<{ transfers: StockTransferDto[]; total: number }>;
  generateTransferNumber(branchCode: string, client?: any): Promise<string>;
}
