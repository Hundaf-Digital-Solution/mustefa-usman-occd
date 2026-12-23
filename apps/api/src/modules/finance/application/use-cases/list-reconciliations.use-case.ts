import { type BankReconciliationRepositoryPort } from "../ports/bank-reconciliation.repository.port.js";
import { type ReconciliationDto } from "@occd/contracts";

export class ListReconciliationsUseCase {
  constructor(
    private readonly reconciliationRepo: BankReconciliationRepositoryPort,
  ) {}

  async execute(
    financialAccountId?: string,
    client?: unknown,
  ): Promise<ReconciliationDto[]> {
    return this.reconciliationRepo.list(financialAccountId, client);
  }
}
