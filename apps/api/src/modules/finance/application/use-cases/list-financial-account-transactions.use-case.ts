import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import { type FinancialAccountTransactionDto } from "@occd/contracts";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class ListFinancialAccountTransactionsUseCase {
  constructor(
    private readonly finAccountRepo: FinancialAccountRepositoryPort,
  ) {}

  async execute(
    financialAccountId: string,
    params: { page?: number; limit?: number },
    client?: unknown,
  ): Promise<{
    data: FinancialAccountTransactionDto[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const account = await this.finAccountRepo.findById(
      financialAccountId,
      client,
    );
    if (!account) {
      throw new NotFoundError(
        `Financial account with ID ${financialAccountId} not found.`,
      );
    }

    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));
    const offset = (page - 1) * limit;

    const { transactions, total } = await this.finAccountRepo.listTransactions(
      financialAccountId,
      { limit, offset },
      client,
    );

    const totalPages = Math.ceil(total / limit);

    const data: FinancialAccountTransactionDto[] = transactions.map((t) => ({
      id: t.id,
      financialAccountId: t.financialAccountId,
      journalEntryId: t.journalEntryId,
      transactionType: t.transactionType,
      amount: t.amount,
      runningBalance: t.runningBalance,
      sourceReference: t.sourceReference,
      reconciled: t.reconciled,
      reconciliationId: t.reconciliationId,
      createdAt: t.createdAt.toISOString(),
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
