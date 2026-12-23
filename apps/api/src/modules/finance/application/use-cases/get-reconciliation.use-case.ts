import { type BankReconciliationRepositoryPort } from "../ports/bank-reconciliation.repository.port.js";
import { type ReconciliationDto } from "@occd/contracts";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetReconciliationUseCase {
  constructor(
    private readonly reconciliationRepo: BankReconciliationRepositoryPort,
  ) {}

  async execute(id: string, client?: unknown): Promise<ReconciliationDto> {
    const dto = await this.reconciliationRepo.getDtoById(id, client);
    if (!dto) {
      throw new NotFoundError(`Bank reconciliation with ID ${id} not found.`);
    }
    return dto;
  }
}
