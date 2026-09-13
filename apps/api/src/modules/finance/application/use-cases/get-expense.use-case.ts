import { type ExpenseRepositoryPort } from "../ports/expense.repository.port.js";
import { type ExpenseDto } from "@occd/contracts";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetExpenseUseCase {
  constructor(private readonly expenseRepo: ExpenseRepositoryPort) {}

  async execute(id: string, client?: unknown): Promise<ExpenseDto> {
    const expense = await this.expenseRepo.getDtoById(id, client);
    if (!expense) {
      throw new NotFoundError(`Expense with ID ${id} not found.`);
    }
    return expense;
  }
}
