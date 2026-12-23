import { describe, it, expect, beforeAll } from "vitest";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  fiscalYearsTable,
  accountingPeriodsTable,
} from "../src/infrastructure/database/schema/index.js";
import {
  SYSTEM_ROLES,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_SOURCE_MODULES,
  PERIOD_STATUS,
  FISCAL_CALENDAR_TYPES,
} from "@occd/config";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import { ReverseJournalEntryUseCase } from "../src/modules/finance/application/use-cases/reverse-journal-entry.use-case.js";
import { GetTrialBalanceUseCase } from "../src/modules/finance/application/use-cases/get-trial-balance.use-case.js";
import { Account } from "../src/modules/finance/domain/account.entity.js";
import { NotFoundError } from "../src/shared/errors/app-error.js";

describe("Milestone 6 Slice 9: Financial Reversals & Corrections Integration Tests", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testBranchCode: string;
  let testUserId: string;
  let testFiscalYearId: string;

  let cashAccountId: string;
  let revenueAccountId: string;

  let accountRepo: DrizzleAccountRepository;
  let journalRepo: DrizzleJournalRepository;
  let postJournalEntryUseCase: PostJournalEntryUseCase;
  let reverseJournalEntryUseCase: ReverseJournalEntryUseCase;
  let getTrialBalanceUseCase: GetTrialBalanceUseCase;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn("PostgreSQL offline. Skipping reversal tests.");
      return;
    }

    const suffix = `${Date.now().toString().slice(-6)}${Math.floor(1000 + Math.random() * 9000)}`;
    testBranchCode = `RV_${suffix}`;

    // 1. Branch
    const [branch] = await db
      .insert(branchesTable)
      .values({
        code: testBranchCode,
        name: `Reversal Test Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Reversal Way",
      })
      .returning();
    testBranchId = branch!.id;

    // 2. User
    const [user] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `rev_user_${suffix}`,
        passwordHash: "hash123",
        fullName: "Reversal Auditor",
        role: SYSTEM_ROLES.FINANCE,
      })
      .returning();
    testUserId = user!.id;

    // 3. Fiscal Year & Open Period
    const curYear = new Date().getFullYear();
    const [fy] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        name: `FY-REV-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();
    testFiscalYearId = fy!.id;

    await db.insert(accountingPeriodsTable).values({
      fiscalYearId: testFiscalYearId,
      periodNumber: 1,
      name: `REV-P01-${suffix}`,
      startDate: `${curYear}-01-01`,
      endDate: `${curYear}-12-31`,
      status: PERIOD_STATUS.OPEN,
    });

    // 4. Repos & Use Cases
    accountRepo = new DrizzleAccountRepository(db);
    journalRepo = new DrizzleJournalRepository(db);
    postJournalEntryUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );
    reverseJournalEntryUseCase = new ReverseJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
      postJournalEntryUseCase,
    );
    getTrialBalanceUseCase = new GetTrialBalanceUseCase(db);

    // 5. Seed Accounts
    const cash = Account.create({
      code: `1010${suffix.slice(-4)}`,
      name: `Reversal Test Cash ${suffix}`,
      category: ACCOUNT_CATEGORIES.ASSET,
      normalBalance: NORMAL_BALANCES.DEBIT,
    });
    await accountRepo.save(cash);
    cashAccountId = cash.id;

    const rev = Account.create({
      code: `4010${suffix.slice(-4)}`,
      name: `Reversal Test Revenue ${suffix}`,
      category: ACCOUNT_CATEGORIES.REVENUE,
      normalBalance: NORMAL_BALANCES.CREDIT,
    });
    await accountRepo.save(rev);
    revenueAccountId = rev.id;
  });

  it("should successfully reverse a posted journal entry with swapped lines and restored account balances", async () => {
    if (!isDbOnline) return;

    const curDate = new Date().toISOString().slice(0, 10);

    // 1. Post original entry: 7,500 DR Cash, 7,500 CR Revenue
    const originalEntry = await postJournalEntryUseCase.execute(
      {
        branchId: testBranchId,
        entryDate: curDate,
        sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
        sourceReference: "ORIGINAL-VOUCHER-01",
        narration: "Initial manual sale entry to be reversed",
        lines: [
          {
            accountId: cashAccountId,
            debitAmount: "7500.00",
            creditAmount: "0.00",
            branchId: testBranchId,
            memo: "Cash received",
          },
          {
            accountId: revenueAccountId,
            debitAmount: "0.00",
            creditAmount: "7500.00",
            branchId: testBranchId,
            memo: "Beverage sales revenue",
          },
        ],
      },
      testUserId,
    );

    expect(originalEntry.status).toBe("POSTED");

    // Verify account balances after original posting via Trial Balance
    const tbBefore = await getTrialBalanceUseCase.execute({
      asOfDate: curDate,
      branchId: testBranchId,
    });
    const cashBefore = tbBefore.rows.find((r) => r.accountId === cashAccountId);
    const revBefore = tbBefore.rows.find(
      (r) => r.accountId === revenueAccountId,
    );
    expect(cashBefore!.balance).toBe("7500.00");
    expect(revBefore!.balance).toBe("7500.00");

    // 2. Reverse the entry
    const reversalDto = await reverseJournalEntryUseCase.execute(
      originalEntry.id,
      { reason: "Erroneous duplicate entry entered by operator" },
      testUserId,
    );

    expect(reversalDto.id).toBeDefined();
    expect(reversalDto.status).toBe("POSTED");
    expect(reversalDto.sourceReference).toBe(originalEntry.entryNumber);
    expect(reversalDto.totalDebit).toBe("7500.00");
    expect(reversalDto.totalCredit).toBe("7500.00");

    // Lines should be swapped:
    // Cash: DR 0.00, CR 7,500.00
    // Revenue: DR 7,500.00, CR 0.00
    const cashLine = reversalDto.lines.find(
      (l) => l.accountId === cashAccountId,
    );
    const revLine = reversalDto.lines.find(
      (l) => l.accountId === revenueAccountId,
    );

    expect(cashLine).toBeDefined();
    expect(cashLine!.debitAmount).toBe("0.00");
    expect(cashLine!.creditAmount).toBe("7500.00");

    expect(revLine).toBeDefined();
    expect(revLine!.debitAmount).toBe("7500.00");
    expect(revLine!.creditAmount).toBe("0.00");

    // 3. Verify original entry marked REVERSED and linked
    const updatedOriginal = await journalRepo.findById(originalEntry.id);
    expect(updatedOriginal!.status).toBe("REVERSED");
    expect(updatedOriginal!.reversedByEntryId).toBe(reversalDto.id);

    // 4. Verify account balances restored to 0.00 via Trial Balance
    const tbAfter = await getTrialBalanceUseCase.execute({
      asOfDate: curDate,
      branchId: testBranchId,
    });
    const cashAfterReversal = tbAfter.rows.find(
      (r) => r.accountId === cashAccountId,
    );
    const revAfterReversal = tbAfter.rows.find(
      (r) => r.accountId === revenueAccountId,
    );
    expect(cashAfterReversal!.balance).toBe("0.00");
    expect(revAfterReversal!.balance).toBe("0.00");
  });

  it("should reject reversing an already reversed journal entry", async () => {
    if (!isDbOnline) return;

    const curDate = new Date().toISOString().slice(0, 10);

    const entry = await postJournalEntryUseCase.execute(
      {
        branchId: testBranchId,
        entryDate: curDate,
        sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
        sourceReference: "REVERSE-TWICE-TEST",
        narration: "Double reversal guard test",
        lines: [
          {
            accountId: cashAccountId,
            debitAmount: "100.00",
            creditAmount: "0.00",
          },
          {
            accountId: revenueAccountId,
            debitAmount: "0.00",
            creditAmount: "100.00",
          },
        ],
      },
      testUserId,
    );

    // First reversal succeeds
    await reverseJournalEntryUseCase.execute(
      entry.id,
      { reason: "First legitimate reversal" },
      testUserId,
    );

    // Second reversal must fail
    await expect(
      reverseJournalEntryUseCase.execute(
        entry.id,
        { reason: "Second illicit duplicate reversal" },
        testUserId,
      ),
    ).rejects.toThrow(/Cannot reverse journal entry in status "REVERSED"/);
  });

  it("should reject reversing a nonexistent journal entry", async () => {
    if (!isDbOnline) return;

    await expect(
      reverseJournalEntryUseCase.execute(
        crypto.randomUUID(),
        { reason: "Nonexistent entry reversal test" },
        testUserId,
      ),
    ).rejects.toThrow(NotFoundError);
  });

  it("should ensure Trial Balance remains balanced and reflects zero net balance after reversal", async () => {
    if (!isDbOnline) return;

    const curDate = new Date().toISOString().slice(0, 10);

    const tb = await getTrialBalanceUseCase.execute({
      asOfDate: curDate,
      branchId: testBranchId,
    });

    expect(tb.isBalanced).toBe(true);

    const cashRow = tb.rows.find((r) => r.accountId === cashAccountId);
    const revRow = tb.rows.find((r) => r.accountId === revenueAccountId);

    expect(cashRow).toBeDefined();
    expect(cashRow!.balance).toBe("0.00");

    expect(revRow).toBeDefined();
    expect(revRow!.balance).toBe("0.00");
  });
});
