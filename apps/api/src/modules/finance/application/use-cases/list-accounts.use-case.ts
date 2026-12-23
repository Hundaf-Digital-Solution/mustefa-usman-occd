import { type AccountRepositoryPort } from "../ports/account.repository.port.js";
import {
  type ListAccountsQuery,
  ListAccountsQuerySchema,
  type AccountDto,
} from "@occd/contracts";

export class ListAccountsUseCase {
  constructor(private readonly accountRepo: AccountRepositoryPort) {}

  async execute(
    query: ListAccountsQuery,
    client?: unknown,
  ): Promise<{
    data: AccountDto[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const parsed = ListAccountsQuerySchema.parse(query);
    const page = Math.max(1, parsed.page);
    const limit = Math.min(100, Math.max(1, parsed.limit));
    const offset = (page - 1) * limit;

    const { accounts, total } = await this.accountRepo.list(
      {
        category: parsed.category,
        isActive: parsed.isActive,
        search: parsed.search,
        limit,
        offset,
      },
      client,
    );

    const totalPages = Math.ceil(total / limit);

    const data: AccountDto[] = accounts.map((a) => ({
      id: a.id,
      code: a.code,
      name: a.name,
      category: a.category,
      normalBalance: a.normalBalance,
      isActive: a.isActive,
      description: a.description,
      currentBalance: a.currentBalance,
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
