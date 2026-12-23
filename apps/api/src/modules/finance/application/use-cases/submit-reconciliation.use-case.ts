import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { BankReconciliation } from "../../domain/bank-reconciliation.entity.js";
import { type BankReconciliationRepositoryPort } from "../ports/bank-reconciliation.repository.port.js";
import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import { accountingPeriodsTable } from "../../../../infrastructure/database/schema/index.js";
import { eq } from "drizzle-orm";
import {
  type SubmitReconciliationInput,
  type ReconciliationDto,
} from "@occd/contracts";
import {
  NotFoundError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class SubmitReconciliationUseCase {
  constructor(
    private readonly defaultDb: DbClient,
    private readonly reconciliationRepo: BankReconciliationRepositoryPort,
    private readonly financialAccountRepo: FinancialAccountRepositoryPort,
  ) {}

  async execute(
    input: SubmitReconciliationInput,
    userId: string,
    client?: unknown,
  ): Promise<ReconciliationDto> {
    const runInTx = async (tx: DbClient): Promise<ReconciliationDto> => {
      // 1. Validate Financial Account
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

      // 2. Validate Accounting Period
      const [period] = await tx
        .select()
        .from(accountingPeriodsTable)
        .where(eq(accountingPeriodsTable.id, input.periodId))
        .limit(1);

      if (!period) {
        throw new NotFoundError(
          `Accounting period with ID ${input.periodId} not found.`,
        );
      }

      // 3. Create BankReconciliation Entity
      const reconciliation = BankReconciliation.create({
        financialAccountId: input.financialAccountId,
        periodId: input.periodId,
        statementDate: input.statementDate,
        statementEndingBalance: input.statementEndingBalance,
        glEndingBalance: financialAccount.currentBalance,
        reconciledByUserId: userId,
      });

      // 4. Save reconciliation record
      await this.reconciliationRepo.save(reconciliation, tx);

      // 5. Mark matched transactions as reconciled
      if (
        input.matchedTransactionIds &&
        input.matchedTransactionIds.length > 0
      ) {
        await this.reconciliationRepo.markTransactionsReconciled(
          reconciliation.id,
          input.matchedTransactionIds,
          tx,
        );
      }

      // 6. Return DTO
      const dto = await this.reconciliationRepo.getDtoById(
        reconciliation.id,
        tx,
      );
      if (!dto) {
        throw new Error("Failed to retrieve created reconciliation DTO.");
      }
      return dto;
    };

    if (client) {
      return runInTx(client as DbClient);
    }
    return this.defaultDb.transaction((tx) => runInTx(tx as DbClient));
  }
}
