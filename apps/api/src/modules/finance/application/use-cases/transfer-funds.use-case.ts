import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { FinancialTransfer } from "../../domain/financial-transfer.entity.js";
import { type FinancialTransferRepositoryPort } from "../ports/financial-transfer.repository.port.js";
import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import { FinancialAccountTransaction } from "../../domain/financial-account-transaction.entity.js";
import { PostJournalEntryUseCase } from "./post-journal-entry.use-case.js";
import {
  type CreateTransferInput,
  type FinancialTransferDto,
  Money,
} from "@occd/contracts";
import {
  BusinessRuleError,
  NotFoundError,
  AuthorizationError,
} from "../../../../shared/errors/app-error.js";
import { JOURNAL_SOURCE_MODULES, SYSTEM_ROLES } from "@occd/config";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export interface UserContext {
  role?: string;
  branchId?: string;
}

export class TransferFundsUseCase {
  constructor(
    private readonly defaultDb: DbClient,
    private readonly transferRepo: FinancialTransferRepositoryPort,
    private readonly financialAccountRepo: FinancialAccountRepositoryPort,
    private readonly postJournalEntryUseCase: PostJournalEntryUseCase,
  ) {}

  async execute(
    input: CreateTransferInput,
    userId: string,
    client?: unknown,
    userContext?: UserContext,
  ): Promise<FinancialTransferDto> {
    const runInTx = async (tx: DbClient): Promise<FinancialTransferDto> => {
      // 1. Invariant check: source != destination
      if (input.sourceAccountId === input.destinationAccountId) {
        throw new BusinessRuleError(
          "Source and destination financial accounts must be distinct.",
        );
      }

      const transferAmount = Money.fromDecimal(input.amount);
      if (!transferAmount.isPositive()) {
        throw new BusinessRuleError(
          "Transfer amount must be strictly greater than zero.",
        );
      }

      // 2. Deadlock-free row locking in strict lexicographical UUID order
      const [firstId, secondId] =
        input.sourceAccountId < input.destinationAccountId
          ? [input.sourceAccountId, input.destinationAccountId]
          : [input.destinationAccountId, input.sourceAccountId];
      const firstLocked = await this.financialAccountRepo.findByIdForUpdate(
        firstId,
        tx,
      );
      const secondLocked = await this.financialAccountRepo.findByIdForUpdate(
        secondId,
        tx,
      );

      if (!firstLocked) {
        throw new NotFoundError(
          `Financial account with ID ${firstId} not found.`,
        );
      }
      if (!secondLocked) {
        throw new NotFoundError(
          `Financial account with ID ${secondId} not found.`,
        );
      }

      const sourceAccount =
        firstId === input.sourceAccountId ? firstLocked : secondLocked;
      const destAccount =
        firstId === input.destinationAccountId ? firstLocked : secondLocked;

      // Branch authorization check for BRANCH_ADMIN
      if (userContext?.role === SYSTEM_ROLES.BRANCH_ADMIN) {
        if (!userContext.branchId) {
          throw new AuthorizationError(
            "Branch admin must be assigned to a branch.",
          );
        }
        if (sourceAccount.branchId !== userContext.branchId) {
          throw new AuthorizationError(
            "Branch admin cannot transfer funds from a financial account belonging to another branch.",
          );
        }
        if (
          destAccount.branchId &&
          destAccount.branchId !== userContext.branchId
        ) {
          throw new AuthorizationError(
            "Branch admin cannot transfer funds to an unauthorized branch account.",
          );
        }
      }

      if (!sourceAccount.isActive) {
        throw new BusinessRuleError(
          `Source account "${sourceAccount.name}" is inactive.`,
        );
      }
      if (!destAccount.isActive) {
        throw new BusinessRuleError(
          `Destination account "${destAccount.name}" is inactive.`,
        );
      }

      // 3. Verify sufficient balance on source account
      const sourceBalance = Money.fromDecimal(sourceAccount.currentBalance);
      if (sourceBalance.lessThan(transferAmount)) {
        throw new BusinessRuleError(
          `Insufficient funds in source account "${sourceAccount.name}". Available: ${sourceBalance.toFixed(2)}, Required: ${transferAmount.toFixed(2)}.`,
        );
      }

      // 4. Update running balances
      const newSourceBal = sourceBalance.subtract(transferAmount);
      const destBalance = Money.fromDecimal(destAccount.currentBalance);
      const newDestBal = destBalance.add(transferAmount);

      await this.financialAccountRepo.updateBalance(
        sourceAccount.id,
        newSourceBal,
        tx,
      );
      await this.financialAccountRepo.updateBalance(
        destAccount.id,
        newDestBal,
        tx,
      );

      // 5. Generate transfer sequence number
      const transferNumber =
        await this.transferRepo.generateNextTransferNumber(tx);

      // 6. Post Synchronous General Ledger Journal Entry
      // Dr. Destination Account GL Asset (e.g. CBE Bank 1020)
      //    Cr. Source Account GL Asset (e.g. Cash Drawer 1010)
      const branchId = sourceAccount.branchId ?? destAccount.branchId ?? null;
      const journalNarration = input.narration
        ? `Transfer: ${input.narration}`
        : `Transfer from ${sourceAccount.name} to ${destAccount.name}`;

      const journalDto = await this.postJournalEntryUseCase.execute(
        {
          branchId,
          entryDate: input.transferDate,
          sourceModule: JOURNAL_SOURCE_MODULES.BANKING,
          sourceReference: transferNumber,
          narration: journalNarration,
          lines: [
            {
              accountId: destAccount.glAccountId,
              debitAmount: input.amount,
              creditAmount: "0.00",
              branchId: destAccount.branchId,
              memo: `Transfer received from ${sourceAccount.name}`,
            },
            {
              accountId: sourceAccount.glAccountId,
              debitAmount: "0.00",
              creditAmount: input.amount,
              branchId: sourceAccount.branchId,
              memo: `Transfer sent to ${destAccount.name}`,
            },
          ],
        },
        userId,
        tx,
      );

      // 7. Record Ledger Transactions on source and destination accounts
      const sourceTx = FinancialAccountTransaction.create({
        financialAccountId: sourceAccount.id,
        journalEntryId: journalDto.id,
        transactionType: "TRANSFER_OUT",
        amount: input.amount,
        runningBalance: newSourceBal.toFixed(2),
        sourceReference: transferNumber,
      });
      await this.financialAccountRepo.recordTransaction(sourceTx, tx);

      const destTx = FinancialAccountTransaction.create({
        financialAccountId: destAccount.id,
        journalEntryId: journalDto.id,
        transactionType: "TRANSFER_IN",
        amount: input.amount,
        runningBalance: newDestBal.toFixed(2),
        sourceReference: transferNumber,
      });
      await this.financialAccountRepo.recordTransaction(destTx, tx);

      // 8. Create and save Financial Transfer entity
      const transfer = FinancialTransfer.create({
        transferNumber,
        sourceAccountId: sourceAccount.id,
        destinationAccountId: destAccount.id,
        amount: input.amount,
        transferDate: input.transferDate,
        referenceNumber: input.referenceNumber,
        journalEntryId: journalDto.id,
        performedByUserId: userId,
      });

      await this.transferRepo.save(transfer, tx);

      // 9. Return transfer DTO
      const dto = await this.transferRepo.getDtoById(transfer.id, tx);
      if (!dto) {
        throw new Error("Failed to retrieve transfer DTO.");
      }
      return dto;
    };

    if (client) {
      return runInTx(client as DbClient);
    }
    return this.defaultDb.transaction((tx) => runInTx(tx as DbClient));
  }
}
