import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { Expense } from "../../domain/expense.entity.js";
import { type ExpenseRepositoryPort } from "../ports/expense.repository.port.js";
import { type AccountRepositoryPort } from "../ports/account.repository.port.js";
import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import { branchesTable } from "../../../../infrastructure/database/schema/index.js";
import { eq } from "drizzle-orm";
import { type CreateExpenseInput, type ExpenseDto } from "@occd/contracts";
import {
  BusinessRuleError,
  NotFoundError,
  AuthorizationError,
} from "../../../../shared/errors/app-error.js";
import { ACCOUNT_CATEGORIES, SYSTEM_ROLES } from "@occd/config";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

interface UserContext {
  role?: string;
  branchId?: string;
}

export class CreateExpenseUseCase {
  constructor(
    private readonly defaultDb: DbClient,
    private readonly expenseRepo: ExpenseRepositoryPort,
    private readonly accountRepo: AccountRepositoryPort,
    private readonly financialAccountRepo: FinancialAccountRepositoryPort,
  ) {}

  async execute(
    input: CreateExpenseInput,
    userId: string,
    client?: unknown,
    userContext?: UserContext,
  ): Promise<ExpenseDto> {
    const runInTx = async (tx: DbClient): Promise<ExpenseDto> => {
      // 0. Enforce Branch Authorization for BRANCH_ADMIN
      if (userContext?.role === SYSTEM_ROLES.BRANCH_ADMIN) {
        if (!userContext.branchId) {
          throw new AuthorizationError(
            "Branch admin must be assigned to a branch.",
          );
        }
        if (input.branchId !== userContext.branchId) {
          throw new AuthorizationError(
            "Branch admin cannot create expenses for another branch.",
          );
        }
      }

      // 1. Validate branch exists
      const [branch] = await tx
        .select({ id: branchesTable.id, code: branchesTable.code })
        .from(branchesTable)
        .where(eq(branchesTable.id, input.branchId))
        .limit(1);

      if (!branch) {
        throw new NotFoundError(`Branch with ID ${input.branchId} not found.`);
      }

      // 2. Validate expense category account exists, is active, and is category EXPENSE
      const categoryAccount = await this.accountRepo.findById(
        input.categoryAccountId,
        tx,
      );
      if (!categoryAccount) {
        throw new NotFoundError(
          `Account with ID ${input.categoryAccountId} not found.`,
        );
      }
      if (!categoryAccount.isActive) {
        throw new BusinessRuleError(
          `Account "${categoryAccount.code} - ${categoryAccount.name}" is inactive.`,
        );
      }
      if (categoryAccount.category !== ACCOUNT_CATEGORIES.EXPENSE) {
        throw new BusinessRuleError(
          `Account "${categoryAccount.code} - ${categoryAccount.name}" is a ${categoryAccount.category} account. Only EXPENSE accounts can be selected for operating expenses.`,
        );
      }

      // 3. Validate financial account exists, is active, and belongs to the authorized branch
      const financialAccount = await this.financialAccountRepo.findById(
        input.financialAccountId,
        tx,
      );
      if (!financialAccount) {
        throw new NotFoundError(
          `Financial account with ID ${input.financialAccountId} not found.`,
        );
      }
      if (!financialAccount.isActive) {
        throw new BusinessRuleError(
          `Financial account "${financialAccount.name}" is inactive.`,
        );
      }
      if (
        userContext?.role === SYSTEM_ROLES.BRANCH_ADMIN &&
        financialAccount.branchId !== userContext.branchId
      ) {
        throw new AuthorizationError(
          "Branch admin cannot use a financial account belonging to another branch.",
        );
      }
      if (
        financialAccount.branchId &&
        financialAccount.branchId !== branch.id
      ) {
        throw new BusinessRuleError(
          "Financial account does not belong to the expense branch.",
        );
      }

      // 4. Generate expense number
      const expenseNumber = await this.expenseRepo.generateNextExpenseNumber(
        branch.code,
        tx,
      );

      // 5. Create Expense Entity
      const expense = Expense.create({
        expenseNumber,
        branchId: input.branchId,
        categoryAccountId: input.categoryAccountId,
        amount: input.amount,
        financialAccountId: input.financialAccountId,
        payee: input.payee,
        description: input.description,
        receiptReference: input.receiptReference,
        createdByUserId: userId,
      });

      // 6. Save Expense
      await this.expenseRepo.save(expense, tx);

      // 7. Return DTO
      const dto = await this.expenseRepo.getDtoById(expense.id, tx);
      if (!dto) {
        throw new Error("Failed to retrieve created expense DTO.");
      }
      return dto;
    };

    if (client) {
      return runInTx(client as DbClient);
    }
    return this.defaultDb.transaction((tx) => runInTx(tx as DbClient));
  }
}
