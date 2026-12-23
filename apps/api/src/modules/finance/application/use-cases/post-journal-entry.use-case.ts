import { JournalEntry } from "../../domain/journal-entry.entity.js";
import { type JournalRepositoryPort } from "../ports/journal.repository.port.js";
import { type AccountRepositoryPort } from "../ports/account.repository.port.js";
import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import {
  accountingPeriodsTable,
  branchesTable,
} from "../../../../infrastructure/database/schema/index.js";
import { eq, and, lte, gte } from "drizzle-orm";
import {
  type CreateJournalEntryInput,
  type JournalEntryDto,
  Money,
} from "@occd/contracts";
import {
  BusinessRuleError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class PostJournalEntryUseCase {
  constructor(
    private readonly defaultDb: DbClient,
    private readonly journalRepo: JournalRepositoryPort,
    private readonly accountRepo: AccountRepositoryPort,
  ) {}

  async execute(
    input: CreateJournalEntryInput,
    userId: string,
    existingClient?: unknown,
  ): Promise<JournalEntryDto> {
    const runInTx = async (tx: DbClient): Promise<JournalEntryDto> => {
      // 1. Resolve Accounting Period
      const periods = await tx
        .select()
        .from(accountingPeriodsTable)
        .where(
          and(
            lte(accountingPeriodsTable.startDate, input.entryDate),
            gte(accountingPeriodsTable.endDate, input.entryDate),
          ),
        );

      if (periods.length === 0) {
        throw new BusinessRuleError(
          `No accounting period defined for entry date ${input.entryDate}. Cannot post financial transaction.`,
        );
      }

      // If any covering period is CLOSED or LOCKED, posting is strictly prohibited
      const nonOpenPeriod = periods.find((p) => p.status !== "OPEN");
      if (nonOpenPeriod) {
        throw new BusinessRuleError(
          `Accounting period "${nonOpenPeriod.name}" is ${nonOpenPeriod.status}. Cannot post financial transactions to closed or locked periods.`,
        );
      }

      // Prioritize most specific period (shortest duration)
      periods.sort((a, b) => {
        const durA =
          new Date(a.endDate).getTime() - new Date(a.startDate).getTime();
        const durB =
          new Date(b.endDate).getTime() - new Date(b.startDate).getTime();
        return durA - durB;
      });

      const period = periods[0]!;

      // 2. Resolve Branch Code (for sequence formatting)
      let branchCode: string | null = null;
      if (input.branchId) {
        const [branch] = await tx
          .select({ code: branchesTable.code })
          .from(branchesTable)
          .where(eq(branchesTable.id, input.branchId))
          .limit(1);

        if (!branch) {
          throw new NotFoundError(
            `Branch with ID ${input.branchId} not found.`,
          );
        }
        branchCode = branch.code;
      }

      // 3. Validate and resolve all Accounts
      const resolvedLines: Array<{
        accountId: string;
        accountCode: string;
        accountName: string;
        debitAmount: string;
        creditAmount: string;
        branchId?: string | null;
        customerId?: string | null;
        memo?: string | null;
      }> = [];

      for (const line of input.lines) {
        const account = await this.accountRepo.findById(line.accountId, tx);
        if (!account) {
          throw new NotFoundError(
            `Account with ID ${line.accountId} not found.`,
          );
        }
        if (!account.isActive) {
          throw new BusinessRuleError(
            `Account "${account.code} - ${account.name}" is inactive. Cannot post to inactive accounts.`,
          );
        }

        resolvedLines.push({
          accountId: account.id,
          accountCode: account.code,
          accountName: account.name,
          debitAmount: line.debitAmount,
          creditAmount: line.creditAmount,
          branchId: line.branchId ?? input.branchId ?? null,
          customerId: line.customerId ?? null,
          memo: line.memo ?? null,
        });
      }

      // 4. Generate next atomic journal number
      const entryNumber = await this.journalRepo.generateNextJournalNumber(
        branchCode,
        tx,
      );

      // 5. Build JournalEntry Entity (validates double-entry mathematical balance: Σ Debits == Σ Credits)
      const entryDate = new Date(input.entryDate);
      const journal = JournalEntry.create({
        entryNumber,
        branchId: input.branchId ?? null,
        periodId: period.id,
        entryDate,
        status: "POSTED",
        sourceModule: input.sourceModule,
        sourceReference: input.sourceReference,
        narration: input.narration,
        createdByUserId: userId,
        lines: resolvedLines,
      });

      // 6. Save Journal Header and Lines
      await this.journalRepo.save(journal, tx);

      // 7. Update Account Balances in deterministic order (prevents row-level deadlocks)
      const balanceDeltasByAccountId = new Map<string, Money>();
      for (const line of journal.getLines) {
        const debit = Money.fromDecimal(line.debitAmount);
        const credit = Money.fromDecimal(line.creditAmount);
        const lineNet = debit.subtract(credit);
        const existing =
          balanceDeltasByAccountId.get(line.accountId) ?? Money.zero();
        balanceDeltasByAccountId.set(line.accountId, existing.add(lineNet));
      }

      const sortedAccountIds = Array.from(
        balanceDeltasByAccountId.keys(),
      ).sort();
      for (const accountId of sortedAccountIds) {
        const delta = balanceDeltasByAccountId.get(accountId)!;
        if (!delta.isZero()) {
          await this.accountRepo.updateBalance(accountId, delta, tx);
        }
      }

      // 8. Return response DTO
      return {
        id: journal.id,
        entryNumber: journal.entryNumber,
        branchId: journal.branchId,
        periodId: journal.periodId,
        entryDate: journal.entryDate.toISOString().slice(0, 10),
        status: journal.status,
        sourceModule: journal.sourceModule,
        sourceReference: journal.sourceReference,
        narration: journal.narration,
        createdByUserId: journal.createdByUserId,
        createdAt: journal.createdAt.toISOString(),
        totalDebit: journal.totalDebit.toFixed(2),
        totalCredit: journal.totalCredit.toFixed(2),
        lines: journal.getLines.map((l) => ({
          id: l.id,
          journalEntryId: journal.id,
          accountId: l.accountId,
          accountCode: l.accountCode ?? "",
          accountName: l.accountName ?? "",
          lineNumber: l.lineNumber,
          debitAmount: l.debitAmount,
          creditAmount: l.creditAmount,
          branchId: l.branchId,
          customerId: l.customerId,
          memo: l.memo,
        })),
      };
    };

    if (existingClient) {
      return runInTx(existingClient as DbClient);
    }
    return this.defaultDb.transaction((tx) => runInTx(tx as DbClient));
  }
}
