import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import {
  type ListFinancialAccountsQuery,
  ListFinancialAccountsQuerySchema,
  type FinancialAccountDto,
} from "@occd/contracts";

export class ListFinancialAccountsUseCase {
  constructor(
    private readonly finAccountRepo: FinancialAccountRepositoryPort,
  ) {}

  async execute(
    query: ListFinancialAccountsQuery,
    client?: unknown,
  ): Promise<{
    data: FinancialAccountDto[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const parsed = ListFinancialAccountsQuerySchema.parse(query);
    const page = Math.max(1, parsed.page);
    const limit = Math.min(100, Math.max(1, parsed.limit));
    const offset = (page - 1) * limit;

    const { accounts, total } = await this.finAccountRepo.list(
      {
        branchId: parsed.branchId,
        accountType: parsed.accountType,
        isActive: parsed.isActive,
        limit,
        offset,
      },
      client,
    );

    const totalPages = Math.ceil(total / limit);

    const data: FinancialAccountDto[] = accounts.map((a) => ({
      id: a.id,
      branchId: a.branchId,
      branchName: a.branchName,
      accountType: a.accountType,
      name: a.name,
      institutionName: a.institutionName,
      accountIdentifier: a.accountIdentifier,
      glAccountId: a.glAccountId,
      glAccountCode: a.toProps().glAccountCode ?? undefined,
      glAccountName: a.toProps().glAccountName ?? undefined,
      currentBalance: a.currentBalance,
      currency: "ETB",
      isCentral: !a.branchId,
      isActive: a.isActive,
      createdAt: a.createdAt.toISOString(),
    }));

    return {
      data,
      total,
      page,
      limit,
      totalPages,
    };
  }
}
