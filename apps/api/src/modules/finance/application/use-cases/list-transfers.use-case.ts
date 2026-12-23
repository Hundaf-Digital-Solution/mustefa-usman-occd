import { type FinancialTransferRepositoryPort } from "../ports/financial-transfer.repository.port.js";
import { type FinancialTransferDto } from "@occd/contracts";

export class ListTransfersUseCase {
  constructor(private readonly transferRepo: FinancialTransferRepositoryPort) {}

  async execute(
    params: { limit?: number; offset?: number },
    client?: unknown,
  ): Promise<{ transfers: FinancialTransferDto[]; total: number }> {
    return this.transferRepo.list(params, client);
  }
}
