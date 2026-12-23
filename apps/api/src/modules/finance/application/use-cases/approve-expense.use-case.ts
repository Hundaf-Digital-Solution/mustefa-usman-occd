import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { type ExpenseRepositoryPort } from "../ports/expense.repository.port.js";
import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import { FinancialAccountTransaction } from "../../domain/financial-account-transaction.entity.js";
import { PostJournalEntryUseCase } from "./post-journal-entry.use-case.js";
import {
  type ApproveExpenseInput,
  type ExpenseDto,
  Money,
} from "@occd/contracts";
import {
  BusinessRuleError,
  NotFoundError,
  AuthorizationError,
} from "../../../../shared/errors/app-error.js";
import { JOURNAL_SOURCE_MODULES, SYSTEM_ROLES } from "@occd/config";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

interface UserContext {
  role?: string;
  branchId?: string;
}

export class ApproveExpenseUseCase {
  constructor(
    private readonly defaultDb: DbClient,
    private readonly expenseRepo: ExpenseRepositoryPort,
    private readonly financialAccountRepo: FinancialAccountRepositoryPort,
    private readonly postJournalEntryUseCase: PostJournalEntryUseCase,
  ) {}

  async execute(
    expenseId: string,
    userId: string,
    _input?: ApproveExpenseInput,
    client?: unknown,
    userContext?: UserContext,
  ): Promise<ExpenseDto> {
    const runInTx = async (tx: DbClient): Promise<ExpenseDto> => {
      // 1. Lock and validate Expense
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
            "Branch admin cannot approve expenses belonging to another branch.",
          );
        }
      }

      if (expense.status !== "PENDING") {
        throw new BusinessRuleError(
          `Cannot approve expense in "${expense.status}" status. Only PENDING expenses can be approved.`,
        );
      }

      // 2. Lock and validate Financial Account
      const financialAccount =
        await this.financialAccountRepo.findByIdForUpdate(
          expense.financialAccountId,
          tx,
        );
      if (!financialAccount) {
        throw new NotFoundError(
          `Financial account with ID ${expense.financialAccountId} not found.`,
        );
      }
      if (!financialAccount.isActive) {
        throw new BusinessRuleError(
          `Financial account "${financialAccount.name}" is inactive.`,
        );
      }

      // 3. Verify sufficient balance for withdrawal
      const currentBalance = Money.fromDecimal(financialAccount.currentBalance);
      const expenseAmount = Money.fromDecimal(expense.amount);

      if (currentBalance.lessThan(expenseAmount)) {
        throw new BusinessRuleError(
          `Insufficient funds in financial account "${financialAccount.name}". Available: ${currentBalance.toFixed(2)}, Required: ${expenseAmount.toFixed(2)}.`,
        );
      }

      // 4. Deduct financial account balance
      const newBalance = currentBalance.subtract(expenseAmount);
      await this.financialAccountRepo.updateBalance(
        financialAccount.id,
        newBalance,
        tx,
      );

      // 5. Post Synchronous General Ledger Journal Entry
      const entryDate = new Date().toISOString().slice(0, 10);
      const journalDto = await this.postJournalEntryUseCase.execute(
        {
          branchId: expense.branchId,
          entryDate,
          sourceModule: JOURNAL_SOURCE_MODULES.EXPENSES,
          sourceReference: expense.expenseNumber,
          narration: `Expense: ${expense.payee} - ${expense.description}`,
          lines: [
            {
              accountId: expense.categoryAccountId,
              debitAmount: expense.amount,
              creditAmount: "0.00",
              branchId: expense.branchId,
              memo: `Expense voucher: ${expense.expenseNumber}`,
            },
            {
              accountId: financialAccount.glAccountId,
              debitAmount: "0.00",
              creditAmount: expense.amount,
              branchId: expense.branchId,
              memo: `Payout from ${financialAccount.name}`,
            },
          ],
        },
        userId,
        tx,
      );

      // 6. Record Financial Account Transaction Ledger
      const faTx = FinancialAccountTransaction.create({
        financialAccountId: financialAccount.id,
        journalEntryId: journalDto.id,
        transactionType: "WITHDRAWAL",
        amount: expense.amount,
        runningBalance: newBalance.toFixed(2),
        sourceReference: expense.expenseNumber,
      });
      await this.financialAccountRepo.recordTransaction(faTx, tx);

      // 7. Approve Expense Entity
      expense.approve(userId);
      await this.expenseRepo.save(expense, tx);

      // 8. Return updated DTO
      const dto = await this.expenseRepo.getDtoById(expense.id, tx);
      if (!dto) {
        throw new Error("Failed to retrieve updated expense DTO.");
      }
      return dto;
    };

    if (client) {
      return runInTx(client as DbClient);
    }
    return this.defaultDb.transaction((tx) => runInTx(tx as DbClient));
  }
}
