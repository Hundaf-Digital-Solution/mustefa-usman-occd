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
  financialAccountTransactionsTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq } from "drizzle-orm";
import {
  SYSTEM_ROLES,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  FINANCIAL_ACCOUNT_TYPES,
  PERIOD_STATUS,
  FISCAL_CALENDAR_TYPES,
  RECONCILIATION_STATUS,
  JOURNAL_SOURCE_MODULES,
} from "@occd/config";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { DrizzleFinancialAccountRepository } from "../src/modules/finance/infrastructure/drizzle-financial-account.repository.js";
import { DrizzleBankReconciliationRepository } from "../src/modules/finance/infrastructure/drizzle-bank-reconciliation.repository.js";
import { SubmitReconciliationUseCase } from "../src/modules/finance/application/use-cases/submit-reconciliation.use-case.js";
import { ListReconciliationsUseCase } from "../src/modules/finance/application/use-cases/list-reconciliations.use-case.js";
import { GetReconciliationUseCase } from "../src/modules/finance/application/use-cases/get-reconciliation.use-case.js";
import { FinancialAccount } from "../src/modules/finance/domain/financial-account.entity.js";
import { FinancialAccountTransaction } from "../src/modules/finance/domain/financial-account-transaction.entity.js";
import { Account } from "../src/modules/finance/domain/account.entity.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import { NotFoundError } from "../src/shared/errors/app-error.js";

describe("Milestone 6 Slice 10: Bank & Digital Wallet Statement Reconciliation Integration Tests", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testUserId: string;
  let testFiscalYearId: string;
  let testPeriodId: string;

  let bankGlAccountId: string;
  let revGlAccountId: string;
  let bankFinAccountId: string;

  let accountRepo: DrizzleAccountRepository;
  let journalRepo: DrizzleJournalRepository;
  let financialAccountRepo: DrizzleFinancialAccountRepository;
  let reconciliationRepo: DrizzleBankReconciliationRepository;
  let postJournalEntryUseCase: PostJournalEntryUseCase;

  let submitReconciliationUseCase: SubmitReconciliationUseCase;
  let listReconciliationsUseCase: ListReconciliationsUseCase;
  let getReconciliationUseCase: GetReconciliationUseCase;

  let tx1Id: string;
  let tx2Id: string;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn(
        "PostgreSQL offline. Skipping reconciliation integration tests.",
      );
      return;
    }

    const suffix = Date.now().toString().slice(-6);
    const branchCode = `BR${suffix.slice(-2)}`;

    // 1. Branch
    const [branch] = await db
      .insert(branchesTable)
      .values({
        code: branchCode,
        name: `Bank Rec Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Bank Plaza",
      })
      .returning();
    testBranchId = branch!.id;

    // 2. User
    const [user] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `rec_user_${suffix}`,
        passwordHash: "hash123",
        fullName: "Reconciliation Officer",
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
        name: `FY-REC-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();
    testFiscalYearId = fy!.id;

    const [period] = await db
      .insert(accountingPeriodsTable)
      .values({
        fiscalYearId: testFiscalYearId,
        periodNumber: 1,
        name: `REC-P01-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();
    testPeriodId = period!.id;

    // 4. Repos & Services
    accountRepo = new DrizzleAccountRepository(db);
    journalRepo = new DrizzleJournalRepository(db);
    financialAccountRepo = new DrizzleFinancialAccountRepository(db);
    reconciliationRepo = new DrizzleBankReconciliationRepository(db);
    postJournalEntryUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );

    submitReconciliationUseCase = new SubmitReconciliationUseCase(
      db,
      reconciliationRepo,
      financialAccountRepo,
    );
    listReconciliationsUseCase = new ListReconciliationsUseCase(
      reconciliationRepo,
    );
    getReconciliationUseCase = new GetReconciliationUseCase(reconciliationRepo);

    // 5. Seed Accounts
    const bankGl = Account.create({
      code: `1020${suffix.slice(-4)}`,
      name: `CBE Rec Bank GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.ASSET,
      normalBalance: NORMAL_BALANCES.DEBIT,
    });
    await accountRepo.save(bankGl);
    bankGlAccountId = bankGl.id;

    const revGl = Account.create({
      code: `4010${suffix.slice(-4)}`,
      name: `Sales Revenue GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.REVENUE,
      normalBalance: NORMAL_BALANCES.CREDIT,
    });
    await accountRepo.save(revGl);
    revGlAccountId = revGl.id;

    // 6. Financial Account (25,000 ETB)
    const finAcc = FinancialAccount.create({
      branchId: testBranchId,
      accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
      name: `CBE Rec Account ${suffix}`,
      institutionName: "Commercial Bank of Ethiopia",
      accountIdentifier: `CBE-${suffix}`,
      glAccountId: bankGlAccountId,
      currentBalance: "25000.00",
    });
    await financialAccountRepo.save(finAcc);
    bankFinAccountId = finAcc.id;

    // 7. Seed two Journal Entries and Financial Account Transactions
    const curDate = new Date().toISOString().slice(0, 10);
    const jrn1 = await postJournalEntryUseCase.execute(
      {
        branchId: testBranchId,
        entryDate: curDate,
        sourceModule: JOURNAL_SOURCE_MODULES.BANKING,
        sourceReference: `DEP-01-${suffix}`,
        narration: "Bank deposit #1",
        lines: [
          {
            accountId: bankGlAccountId,
            debitAmount: "15000.00",
            creditAmount: "0.00",
          },
          {
            accountId: revGlAccountId,
            debitAmount: "0.00",
            creditAmount: "15000.00",
          },
        ],
      },
      testUserId,
    );

    const tx1 = FinancialAccountTransaction.create({
      financialAccountId: bankFinAccountId,
      journalEntryId: jrn1.id,
      transactionType: "DEPOSIT",
      amount: "15000.00",
      runningBalance: "15000.00",
      sourceReference: `DEP-01-${suffix}`,
    });
    const savedTx1 = await financialAccountRepo.recordTransaction(tx1);
    tx1Id = savedTx1.id;

    const jrn2 = await postJournalEntryUseCase.execute(
      {
        branchId: testBranchId,
        entryDate: curDate,
        sourceModule: JOURNAL_SOURCE_MODULES.BANKING,
        sourceReference: `DEP-02-${suffix}`,
        narration: "Bank deposit #2",
        lines: [
          {
            accountId: bankGlAccountId,
            debitAmount: "10000.00",
            creditAmount: "0.00",
          },
          {
            accountId: revGlAccountId,
            debitAmount: "0.00",
            creditAmount: "10000.00",
          },
        ],
      },
      testUserId,
    );

    const tx2 = FinancialAccountTransaction.create({
      financialAccountId: bankFinAccountId,
      journalEntryId: jrn2.id,
      transactionType: "DEPOSIT",
      amount: "10000.00",
      runningBalance: "25000.00",
      sourceReference: `DEP-02-${suffix}`,
    });
    const savedTx2 = await financialAccountRepo.recordTransaction(tx2);
    tx2Id = savedTx2.id;
  });

  it("should successfully reconcile when statement ending balance matches GL balance exactly", async () => {
    if (!isDbOnline) return;

    const curDate = new Date().toISOString().slice(0, 10);

    const rec = await submitReconciliationUseCase.execute(
      {
        financialAccountId: bankFinAccountId,
        periodId: testPeriodId,
        statementDate: curDate,
        statementEndingBalance: "25000.00", // Exactly matches GL
        matchedTransactionIds: [tx1Id, tx2Id],
      },
      testUserId,
    );

    expect(rec.id).toBeDefined();
    expect(rec.financialAccountId).toBe(bankFinAccountId);
    expect(rec.statementEndingBalance).toBe("25000.00");
    expect(rec.glEndingBalance).toBe("25000.00");
    expect(rec.difference).toBe("0.00");
    expect(rec.status).toBe(RECONCILIATION_STATUS.RECONCILED);
    expect(rec.reconciledByUserId).toBe(testUserId);
    expect(rec.completedAt).toBeDefined();

    // Verify matched transactions were marked reconciled in DB
    const txRows = await db
      .select()
      .from(financialAccountTransactionsTable)
      .where(eq(financialAccountTransactionsTable.reconciliationId, rec.id));

    expect(txRows).toHaveLength(2);
    expect(txRows.every((t) => t.reconciled === true)).toBe(true);
  });

  it("should mark reconciliation as IN_PROGRESS when statement differs from GL ending balance", async () => {
    if (!isDbOnline) return;

    const curDate = new Date().toISOString().slice(0, 10);

    const rec = await submitReconciliationUseCase.execute(
      {
        financialAccountId: bankFinAccountId,
        periodId: testPeriodId,
        statementDate: curDate,
        statementEndingBalance: "27500.00", // 2,500 difference
        matchedTransactionIds: [],
      },
      testUserId,
    );

    expect(rec.id).toBeDefined();
    expect(rec.statementEndingBalance).toBe("27500.00");
    expect(rec.glEndingBalance).toBe("25000.00");
    expect(rec.difference).toBe("2500.00");
    expect(rec.status).toBe(RECONCILIATION_STATUS.IN_PROGRESS);
    expect(rec.completedAt).toBeNull();
  });

  it("should reject reconciliation with nonexistent financial account or period", async () => {
    if (!isDbOnline) return;

    const curDate = new Date().toISOString().slice(0, 10);

    await expect(
      submitReconciliationUseCase.execute(
        {
          financialAccountId: crypto.randomUUID(),
          periodId: testPeriodId,
          statementDate: curDate,
          statementEndingBalance: "25000.00",
          matchedTransactionIds: [],
        },
        testUserId,
      ),
    ).rejects.toThrow(NotFoundError);

    await expect(
      submitReconciliationUseCase.execute(
        {
          financialAccountId: bankFinAccountId,
          periodId: crypto.randomUUID(),
          statementDate: curDate,
          statementEndingBalance: "25000.00",
          matchedTransactionIds: [],
        },
        testUserId,
      ),
    ).rejects.toThrow(NotFoundError);
  });

  it("should list reconciliations for the financial account with period and account names", async () => {
    if (!isDbOnline) return;

    const recs = await listReconciliationsUseCase.execute(bankFinAccountId);
    expect(recs.length).toBeGreaterThanOrEqual(2);
    expect(recs[0]!.financialAccountName).toBeDefined();
    expect(recs[0]!.periodName).toBeDefined();

    const singleRec = await getReconciliationUseCase.execute(recs[0]!.id);
    expect(singleRec.id).toBe(recs[0]!.id);
    expect(singleRec.financialAccountName).toBe(recs[0]!.financialAccountName);
  });
});
