import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { type JournalRepositoryPort } from "../ports/journal.repository.port.js";
import { type AccountRepositoryPort } from "../ports/account.repository.port.js";
import { PostJournalEntryUseCase } from "./post-journal-entry.use-case.js";
import {
  type ReverseJournalInput,
  type JournalEntryDto,
} from "@occd/contracts";
import {
  BusinessRuleError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class ReverseJournalEntryUseCase {
  constructor(
    private readonly defaultDb: DbClient,
    private readonly journalRepo: JournalRepositoryPort,
    _accountRepo: AccountRepositoryPort,
    private readonly postJournalEntryUseCase: PostJournalEntryUseCase,
  ) {}

  async execute(
    journalEntryId: string,
    input: ReverseJournalInput,
    userId: string,
    client?: unknown,
  ): Promise<JournalEntryDto> {
    const runInTx = async (tx: DbClient): Promise<JournalEntryDto> => {
      // 1. Fetch original entry
      const originalEntry = await this.journalRepo.findById(journalEntryId, tx);
      if (!originalEntry) {
        throw new NotFoundError(
          `Journal entry with ID ${journalEntryId} not found.`,
        );
      }

      // 2. Invariant validation
      if (originalEntry.status !== "POSTED") {
        throw new BusinessRuleError(
          `Cannot reverse journal entry in status "${originalEntry.status}". Only POSTED entries can be reversed.`,
        );
      }

      if (originalEntry.reversedByEntryId) {
        throw new BusinessRuleError(
          `Journal entry ${originalEntry.entryNumber} has already been reversed by entry ${originalEntry.reversedByEntryId}.`,
        );
      }

      // 3. Construct mirror compensating lines (swap debits and credits)
      const originalLines = originalEntry.getLines;
      const compensatingLines = originalLines.map((line) => ({
        accountId: line.accountId,
        debitAmount: line.creditAmount, // SWAP
        creditAmount: line.debitAmount, // SWAP
        branchId: line.branchId,
        customerId: line.customerId,
        memo: `Reversal of ${originalEntry.entryNumber} line ${line.lineNumber}: ${input.reason}`,
      }));

      // 4. Post Compensating Journal Entry synchronously
      const entryDate = new Date().toISOString().slice(0, 10);
      const reversalDto = await this.postJournalEntryUseCase.execute(
        {
          branchId: originalEntry.branchId,
          entryDate,
          sourceModule: originalEntry.sourceModule,
          sourceReference: originalEntry.entryNumber,
          narration: `Reversal of ${originalEntry.entryNumber}: ${input.reason}`,
          lines: compensatingLines,
        },
        userId,
        tx,
      );

      // 5. Update original journal entry: status = REVERSED, reversedByEntryId
      originalEntry.markReversed(reversalDto.id);
      await this.journalRepo.save(originalEntry, tx);

      return reversalDto;
    };

    if (client) {
      return runInTx(client as DbClient);
    }
    return this.defaultDb.transaction((tx) => runInTx(tx as DbClient));
  }
}
