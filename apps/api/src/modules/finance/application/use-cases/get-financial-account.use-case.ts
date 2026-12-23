import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import { type FinancialAccountDto } from "@occd/contracts";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetFinancialAccountUseCase {
  constructor(
    private readonly finAccountRepo: FinancialAccountRepositoryPort,
  ) {}

  async execute(id: string, client?: unknown): Promise<FinancialAccountDto> {
    const account = await this.finAccountRepo.findById(id, client);
    if (!account) {
      throw new NotFoundError(`Financial account with ID ${id} not found.`);
    }

    return {
      id: account.id,
      branchId: account.branchId,
      branchName: account.branchName,
      accountType: account.accountType,
      name: account.name,
      institutionName: account.institutionName,
      accountIdentifier: account.accountIdentifier,
      glAccountId: account.glAccountId,
      glAccountCode: account.toProps().glAccountCode ?? undefined,
      glAccountName: account.toProps().glAccountName ?? undefined,
      currentBalance: account.currentBalance,
      currency: "ETB",
      isCentral: !account.branchId,
      isActive: account.isActive,
      createdAt: account.createdAt.toISOString(),
    };
  }
}
