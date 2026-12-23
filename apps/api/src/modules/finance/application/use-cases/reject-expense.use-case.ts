import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { type ExpenseRepositoryPort } from "../ports/expense.repository.port.js";
import { type ExpenseDto } from "@occd/contracts";
import {
  BusinessRuleError,
  NotFoundError,
  AuthorizationError,
} from "../../../../shared/errors/app-error.js";
import { SYSTEM_ROLES } from "@occd/config";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

interface UserContext {
  role?: string;
  branchId?: string;
}

export class RejectExpenseUseCase {
  constructor(
    private readonly defaultDb: DbClient,
    private readonly expenseRepo: ExpenseRepositoryPort,
  ) {}

  async execute(
    expenseId: string,
    userId: string,
    client?: unknown,
    userContext?: UserContext,
  ): Promise<ExpenseDto> {
    const runInTx = async (tx: DbClient): Promise<ExpenseDto> => {
      const expense = await this.expenseRepo.findByIdForUpdate(expenseId, tx);
      if (!expense) {
        throw new NotFoundError(`Expense with ID ${expenseId} not found.`);
      }

      // Branch authorization check for BRANCH_ADMIN
      if (userContext?.role === SYSTEM_ROLES.BRANCH_ADMIN) {
        if (!userContext.branchId) {
          throw new AuthorizationError(
            "Branch admin must be assigned to a branch.",
          );
        }
        if (expense.branchId !== userContext.branchId) {
          throw new AuthorizationError(
            "Branch admin cannot reject expenses belonging to another branch.",
          );
        }
      }

      if (expense.status !== "PENDING") {
        throw new BusinessRuleError(
          `Cannot reject expense in "${expense.status}" status. Only PENDING expenses can be rejected.`,
        );
      }

      expense.reject(userId);
      await this.expenseRepo.save(expense, tx);

      const dto = await this.expenseRepo.getDtoById(expense.id, tx);
      if (!dto) {
        throw new Error("Failed to retrieve rejected expense DTO.");
      }
      return dto;
    };

    if (client) {
      return runInTx(client as DbClient);
    }
    return this.defaultDb.transaction((tx) => runInTx(tx as DbClient));
  }
}
