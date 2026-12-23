import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
  documentSequencesTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq, inArray } from "drizzle-orm";
import {
  SYSTEM_ROLES,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_SOURCE_MODULES,
  FISCAL_CALENDAR_TYPES,
  PERIOD_STATUS,
} from "@occd/config";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { CreateAccountUseCase } from "../src/modules/finance/application/use-cases/create-account.use-case.js";
import { ListAccountsUseCase } from "../src/modules/finance/application/use-cases/list-accounts.use-case.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import { GetTrialBalanceUseCase } from "../src/modules/finance/application/use-cases/get-trial-balance.use-case.js";
import {
  ConflictError,
  BusinessRuleError,
  NotFoundError,
} from "../src/shared/errors/app-error.js";

describe("Milestone 6 Slice 3: General Ledger & Chart of Accounts Integration Tests", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testBranchCode: string;
  let testUserId: string;
  let testFiscalYearId: string;
  let testOpenPeriodId: string;
  let testClosedPeriodId: string;

  let accountRepo: DrizzleAccountRepository;
  let journalRepo: DrizzleJournalRepository;
  let createAccountUseCase: CreateAccountUseCase;
  let listAccountsUseCase: ListAccountsUseCase;
  let postJournalEntryUseCase: PostJournalEntryUseCase;
  let getTrialBalanceUseCase: GetTrialBalanceUseCase;

  const createdAccountIds: string[] = [];
  const createdJournalIds: string[] = [];

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn("PostgreSQL offline. Skipping integration tests.");
      return;
    }

    accountRepo = new DrizzleAccountRepository(db);
    journalRepo = new DrizzleJournalRepository(db);
    createAccountUseCase = new CreateAccountUseCase(accountRepo);
    listAccountsUseCase = new ListAccountsUseCase(accountRepo);
    postJournalEntryUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );
    getTrialBalanceUseCase = new GetTrialBalanceUseCase(db);

    const suffix = Date.now().toString().slice(-6);
    testBranchCode = `GL${suffix.slice(-2)}`;

    // Seed Branch
    const [branch] = await db
      .insert(branchesTable)
      .values({
        code: testBranchCode,
        name: `GL Test Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "GL Street",
      })
      .returning();
    testBranchId = branch!.id;

    // Seed User
    const [user] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `gl_user_${suffix}`,
        passwordHash: "hash123",
        fullName: "GL Accountant",
        role: SYSTEM_ROLES.FINANCE,
      })
      .returning();
    testUserId = user!.id;

    // Seed Fiscal Year
    const [fy] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        name: `FY-GL-${suffix}`,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        status: PERIOD_STATUS.OPEN,
      })
      .returning();
    testFiscalYearId = fy!.id;

    // Seed Open Period (Jan 2026)
    const [p1] = await db
      .insert(accountingPeriodsTable)
      .values({
        fiscalYearId: testFiscalYearId,
        periodNumber: 1,
        name: `GL-P01-${suffix}`,
        startDate: "2026-01-01",
        endDate: "2026-01-31",
        status: PERIOD_STATUS.OPEN,
      })
      .returning();
    testOpenPeriodId = p1!.id;

    // Seed Closed Period (Feb 2026)
    const [p2] = await db
      .insert(accountingPeriodsTable)
      .values({
        fiscalYearId: testFiscalYearId,
        periodNumber: 2,
        name: `GL-P02-${suffix}`,
        startDate: "2026-02-01",
        endDate: "2026-02-28",
        status: PERIOD_STATUS.CLOSED,
      })
      .returning();
    testClosedPeriodId = p2!.id;
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    try {
      if (createdJournalIds.length > 0) {
        await db
          .delete(journalLinesTable)
          .where(inArray(journalLinesTable.journalEntryId, createdJournalIds));
        await db
          .delete(journalEntriesTable)
          .where(inArray(journalEntriesTable.id, createdJournalIds));
      }

      if (createdAccountIds.length > 0) {
        await db
          .delete(chartOfAccountsTable)
          .where(inArray(chartOfAccountsTable.id, createdAccountIds));
      }

      await db
        .delete(documentSequencesTable)
        .where(eq(documentSequencesTable.branchCode, testBranchCode));

      if (testClosedPeriodId) {
        await db
          .delete(accountingPeriodsTable)
          .where(eq(accountingPeriodsTable.id, testClosedPeriodId));
      }
      if (testOpenPeriodId) {
        await db
          .delete(accountingPeriodsTable)
          .where(eq(accountingPeriodsTable.id, testOpenPeriodId));
      }
      if (testFiscalYearId) {
        await db
          .delete(fiscalYearsTable)
          .where(eq(fiscalYearsTable.id, testFiscalYearId));
      }
      if (testUserId) {
        await db.delete(usersTable).where(eq(usersTable.id, testUserId));
      }
      if (testBranchId) {
        await db
          .delete(branchesTable)
          .where(eq(branchesTable.id, testBranchId));
      }
    } catch (err) {
      console.error("Cleanup error in GL test suite:", err);
    }
  });

  describe("Chart of Accounts Management", () => {
    it("should successfully create standard chart of accounts", async () => {
      if (!isDbOnline) return;

      const cashCode = `10${Date.now().toString().slice(-4)}`;
      const revCode = `40${Date.now().toString().slice(-4)}`;
      const expCode = `50${Date.now().toString().slice(-4)}`;

      const cashAcc = await createAccountUseCase.execute({
        code: cashCode,
        name: "Test Cash on Hand",
        category: ACCOUNT_CATEGORIES.ASSET,
        normalBalance: NORMAL_BALANCES.DEBIT,
        description: "Branch vault cash",
      });
      createdAccountIds.push(cashAcc.id);

      expect(cashAcc.id).toBeDefined();
      expect(cashAcc.code).toBe(cashCode);
      expect(cashAcc.category).toBe(ACCOUNT_CATEGORIES.ASSET);
      expect(cashAcc.normalBalance).toBe(NORMAL_BALANCES.DEBIT);
      expect(cashAcc.isActive).toBe(true);

      const revAcc = await createAccountUseCase.execute({
        code: revCode,
        name: "Test Sales Revenue",
        category: ACCOUNT_CATEGORIES.REVENUE,
        normalBalance: NORMAL_BALANCES.CREDIT,
      });
      createdAccountIds.push(revAcc.id);

      const expAcc = await createAccountUseCase.execute({
        code: expCode,
        name: "Test Fuel Expense",
        category: ACCOUNT_CATEGORIES.EXPENSE,
        normalBalance: NORMAL_BALANCES.DEBIT,
      });
      createdAccountIds.push(expAcc.id);

      expect(revAcc.category).toBe(ACCOUNT_CATEGORIES.REVENUE);
      expect(expAcc.category).toBe(ACCOUNT_CATEGORIES.EXPENSE);
    });

    it("should reject creating account with duplicate code", async () => {
      if (!isDbOnline) return;

      const dupCode = `11${Date.now().toString().slice(-4)}`;
      const acc = await createAccountUseCase.execute({
        code: dupCode,
        name: "Original Account",
        category: ACCOUNT_CATEGORIES.ASSET,
        normalBalance: NORMAL_BALANCES.DEBIT,
      });
      createdAccountIds.push(acc.id);

      await expect(
        createAccountUseCase.execute({
          code: dupCode,
          name: "Duplicate Account",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should reject creating account with invalid code format", async () => {
      if (!isDbOnline) return;

      await expect(
        createAccountUseCase.execute({
          code: "ABC",
          name: "Alpha Code",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        }),
      ).rejects.toThrow(/must consist of 3 to 10 digits/);
    });

    it("should list accounts with pagination and filtering", async () => {
      if (!isDbOnline) return;

      const res = await listAccountsUseCase.execute({
        category: ACCOUNT_CATEGORIES.ASSET,
        page: 1,
        limit: 10,
      });

      expect(res.data.length).toBeGreaterThan(0);
      expect(res.total).toBeGreaterThanOrEqual(res.data.length);
      for (const a of res.data) {
        expect(a.category).toBe(ACCOUNT_CATEGORIES.ASSET);
      }
    });
  });

  describe("PostJournalEntryUseCase & General Ledger Invariants", () => {
    let cashAccountId: string;
    let revAccountId: string;
    let expAccountId: string;

    beforeAll(async () => {
      if (!isDbOnline) return;

      const cashCode = `19${Date.now().toString().slice(-4)}`;
      const revCode = `49${Date.now().toString().slice(-4)}`;
      const expCode = `59${Date.now().toString().slice(-4)}`;

      const cash = await createAccountUseCase.execute({
        code: cashCode,
        name: "Integration Cash",
        category: ACCOUNT_CATEGORIES.ASSET,
        normalBalance: NORMAL_BALANCES.DEBIT,
      });
      createdAccountIds.push(cash.id);
      cashAccountId = cash.id;

      const rev = await createAccountUseCase.execute({
        code: revCode,
        name: "Integration Revenue",
        category: ACCOUNT_CATEGORIES.REVENUE,
        normalBalance: NORMAL_BALANCES.CREDIT,
      });
      createdAccountIds.push(rev.id);
      revAccountId = rev.id;

      const exp = await createAccountUseCase.execute({
        code: expCode,
        name: "Integration Expense",
        category: ACCOUNT_CATEGORIES.EXPENSE,
        normalBalance: NORMAL_BALANCES.DEBIT,
      });
      createdAccountIds.push(exp.id);
      expAccountId = exp.id;
    });

    it("should successfully post a balanced journal entry and assign sequence number", async () => {
      if (!isDbOnline) return;

      const journal = await postJournalEntryUseCase.execute(
        {
          branchId: testBranchId,
          entryDate: "2026-01-15",
          sourceModule: JOURNAL_SOURCE_MODULES.SALES,
          sourceReference: `SAL-TEST-${Date.now()}`,
          narration: "Counter sale cash collection",
          lines: [
            {
              accountId: cashAccountId,
              debitAmount: "1500.00",
              creditAmount: "0.00",
              memo: "Cash received",
            },
            {
              accountId: revAccountId,
              debitAmount: "0.00",
              creditAmount: "1500.00",
              memo: "Beverage sale recognized",
            },
          ],
        },
        testUserId,
      );

      createdJournalIds.push(journal.id);

      expect(journal.id).toBeDefined();
      expect(journal.entryNumber).toMatch(
        new RegExp(`^JRN-${testBranchCode}-\\d{5}$`),
      );
      expect(journal.status).toBe("POSTED");
      expect(journal.totalDebit).toBe("1500.00");
      expect(journal.totalCredit).toBe("1500.00");
      expect(journal.lines).toHaveLength(2);
    });

    it("should reject an unbalanced journal entry", async () => {
      if (!isDbOnline) return;

      await expect(
        postJournalEntryUseCase.execute(
          {
            branchId: testBranchId,
            entryDate: "2026-01-15",
            sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
            sourceReference: "MAN-UNBALANCED",
            narration: "Unbalanced test",
            lines: [
              {
                accountId: cashAccountId,
                debitAmount: "1000.00",
                creditAmount: "0.00",
              },
              {
                accountId: revAccountId,
                debitAmount: "0.00",
                creditAmount: "900.00",
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should reject an entry with fewer than 2 lines", async () => {
      if (!isDbOnline) return;

      await expect(
        postJournalEntryUseCase.execute(
          {
            branchId: testBranchId,
            entryDate: "2026-01-15",
            sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
            sourceReference: "MAN-SINGLE-LINE",
            narration: "Single line test",
            lines: [
              {
                accountId: cashAccountId,
                debitAmount: "1000.00",
                creditAmount: "0.00",
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should reject posting to a closed accounting period", async () => {
      if (!isDbOnline) return;

      await expect(
        postJournalEntryUseCase.execute(
          {
            branchId: testBranchId,
            entryDate: "2026-02-10", // Falls in testClosedPeriodId
            sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
            sourceReference: "MAN-CLOSED-PERIOD",
            narration: "Closed period test",
            lines: [
              {
                accountId: cashAccountId,
                debitAmount: "500.00",
                creditAmount: "0.00",
              },
              {
                accountId: revAccountId,
                debitAmount: "0.00",
                creditAmount: "500.00",
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(
        /Cannot post financial transactions to closed or locked periods/,
      );
    });

    it("should reject posting to an entry date with no accounting period defined", async () => {
      if (!isDbOnline) return;

      await expect(
        postJournalEntryUseCase.execute(
          {
            branchId: testBranchId,
            entryDate: "2025-05-15", // No period exists in 2025
            sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
            sourceReference: "MAN-OUT-OF-RANGE",
            narration: "Out of range period test",
            lines: [
              {
                accountId: cashAccountId,
                debitAmount: "500.00",
                creditAmount: "0.00",
              },
              {
                accountId: revAccountId,
                debitAmount: "0.00",
                creditAmount: "500.00",
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(/No accounting period defined/);
    });

    it("should reject posting with a nonexistent account ID", async () => {
      if (!isDbOnline) return;

      await expect(
        postJournalEntryUseCase.execute(
          {
            branchId: testBranchId,
            entryDate: "2026-01-15",
            sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
            sourceReference: "MAN-NONEXISTENT-ACC",
            narration: "Nonexistent account test",
            lines: [
              {
                accountId: crypto.randomUUID(),
                debitAmount: "500.00",
                creditAmount: "0.00",
              },
              {
                accountId: revAccountId,
                debitAmount: "0.00",
                creditAmount: "500.00",
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(NotFoundError);
    });

    it("should produce a strictly balanced Trial Balance", async () => {
      if (!isDbOnline) return;

      // Post an expense entry: Debit Expense 300, Credit Cash 300
      const expJournal = await postJournalEntryUseCase.execute(
        {
          branchId: testBranchId,
          entryDate: "2026-01-20",
          sourceModule: JOURNAL_SOURCE_MODULES.EXPENSES,
          sourceReference: `EXP-TEST-${Date.now()}`,
          narration: "Fuel expense payment",
          lines: [
            {
              accountId: expAccountId,
              debitAmount: "300.00",
              creditAmount: "0.00",
              memo: "Truck fuel",
            },
            {
              accountId: cashAccountId,
              debitAmount: "0.00",
              creditAmount: "300.00",
              memo: "Cash paid out",
            },
          ],
        },
        testUserId,
      );
      createdJournalIds.push(expJournal.id);

      // Fetch Trial Balance as of Jan 31, 2026 for this branch
      const tb = await getTrialBalanceUseCase.execute({
        asOfDate: "2026-01-31",
        branchId: testBranchId,
      });

      expect(tb.asOfDate).toBe("2026-01-31");
      expect(tb.branchId).toBe(testBranchId);
      expect(tb.isBalanced).toBe(true);

      // Total debits and credits across the two entries:
      // Entry 1: 1500 DR Cash, 1500 CR Rev
      // Entry 2: 300 DR Exp, 300 CR Cash
      // Total DR = 1500 + 300 = 1800.00
      // Total CR = 1500 + 300 = 1800.00
      expect(tb.totalDebit).toBe("1800.00");
      expect(tb.totalCredit).toBe("1800.00");

      const cashRow = tb.rows.find((r) => r.accountId === cashAccountId);
      expect(cashRow).toBeDefined();
      expect(cashRow!.debit).toBe("1500.00");
      expect(cashRow!.credit).toBe("300.00");
      // Normal balance DEBIT: 1500 - 300 = 1200.00
      expect(cashRow!.balance).toBe("1200.00");

      const revRow = tb.rows.find((r) => r.accountId === revAccountId);
      expect(revRow).toBeDefined();
      expect(revRow!.debit).toBe("0.00");
      expect(revRow!.credit).toBe("1500.00");
      // Normal balance CREDIT: 1500 - 0 = 1500.00
      expect(revRow!.balance).toBe("1500.00");

      const expRow = tb.rows.find((r) => r.accountId === expAccountId);
      expect(expRow).toBeDefined();
      expect(expRow!.debit).toBe("300.00");
      expect(expRow!.credit).toBe("0.00");
      // Normal balance DEBIT: 300 - 0 = 300.00
      expect(expRow!.balance).toBe("300.00");
    });
  });
});
