import { FinancialTransfer } from "../../domain/financial-transfer.entity.js";
import { type FinancialTransferDto } from "@occd/contracts";

export interface FinancialTransferRepositoryPort {
  save(
    transfer: FinancialTransfer,
    client?: unknown,
  ): Promise<FinancialTransfer>;
  findById(id: string, client?: unknown): Promise<FinancialTransfer | null>;
  generateNextTransferNumber(client?: unknown): Promise<string>;
  list(
    params: { limit?: number; offset?: number },
    client?: unknown,
  ): Promise<{ transfers: FinancialTransferDto[]; total: number }>;
  getDtoById(
    id: string,
    client?: unknown,
  ): Promise<FinancialTransferDto | null>;
}
