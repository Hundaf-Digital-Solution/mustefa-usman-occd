import { Expense } from "../../domain/expense.entity.js";
import { type ExpenseDto, type ListExpensesQuery } from "@occd/contracts";

export interface ExpenseRepositoryPort {
  save(expense: Expense, client?: unknown): Promise<Expense>;
  findById(id: string, client?: unknown): Promise<Expense | null>;
  findByIdForUpdate(id: string, client?: unknown): Promise<Expense | null>;
  findByExpenseNumber(
    expenseNumber: string,
    client?: unknown,
  ): Promise<Expense | null>;
  generateNextExpenseNumber(
    branchCode?: string | null,
    client?: unknown,
  ): Promise<string>;
  list(
    params: ListExpensesQuery,
    client?: unknown,
  ): Promise<{ expenses: ExpenseDto[]; total: number }>;
  getDtoById(id: string, client?: unknown): Promise<ExpenseDto | null>;
}
