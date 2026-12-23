import { type ExpenseRepositoryPort } from "../ports/expense.repository.port.js";
import { type ExpenseDto, type ListExpensesQuery } from "@occd/contracts";

export class ListExpensesUseCase {
  constructor(private readonly expenseRepo: ExpenseRepositoryPort) {}

  async execute(
    query: ListExpensesQuery,
    client?: unknown,
  ): Promise<{ expenses: ExpenseDto[]; total: number }> {
    return this.expenseRepo.list(query, client);
  }
}
