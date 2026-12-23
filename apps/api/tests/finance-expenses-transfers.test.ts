import { describe, it, expect, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  journalEntriesTable,
  journalLinesTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq } from "drizzle-orm";
import {
  SYSTEM_ROLES,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  FINANCIAL_ACCOUNT_TYPES,
  EXPENSE_STATUS,
  PERIOD_STATUS,
  FISCAL_CALENDAR_TYPES,
} from "@occd/config";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { DrizzleFinancialAccountRepository } from "../src/modules/finance/infrastructure/drizzle-financial-account.repository.js";
import { DrizzleExpenseRepository } from "../src/modules/finance/infrastructure/drizzle-expense.repository.js";
import { DrizzleFinancialTransferRepository } from "../src/modules/finance/infrastructure/drizzle-financial-transfer.repository.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import { CreateExpenseUseCase } from "../src/modules/finance/application/use-cases/create-expense.use-case.js";
import { ApproveExpenseUseCase } from "../src/modules/finance/application/use-cases/approve-expense.use-case.js";
import { RejectExpenseUseCase } from "../src/modules/finance/application/use-cases/reject-expense.use-case.js";
import { ListExpensesUseCase } from "../src/modules/finance/application/use-cases/list-expenses.use-case.js";
import { TransferFundsUseCase } from "../src/modules/finance/application/use-cases/transfer-funds.use-case.js";
import { ListTransfersUseCase } from "../src/modules/finance/application/use-cases/list-transfers.use-case.js";
import { FinancialAccount } from "../src/modules/finance/domain/financial-account.entity.js";
import { Account } from "../src/modules/finance/domain/account.entity.js";
import { NotFoundError } from "../src/shared/errors/app-error.js";

describe("Milestone 6 Slice 8: Operating Expenses & Inter-Account Transfers Integration Tests", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testBranchCode: string;
  let testUserId: string;
  let testFiscalYearId: string;

  let cashGlAccountId: string;
  let bankGlAccountId: string;
  let expenseGlAccountId: string;
  let nonExpenseGlAccountId: string;

  let cashDrawerFinAccountId: string;
  let bankFinAccountId: string;

  let accountRepo: DrizzleAccountRepository;
  let journalRepo: DrizzleJournalRepository;
  let financialAccountRepo: DrizzleFinancialAccountRepository;
  let expenseRepo: DrizzleExpenseRepository;
  let transferRepo: DrizzleFinancialTransferRepository;

  let postJournalEntryUseCase: PostJournalEntryUseCase;
  let createExpenseUseCase: CreateExpenseUseCase;
  let approveExpenseUseCase: ApproveExpenseUseCase;
  let rejectExpenseUseCase: RejectExpenseUseCase;
  let listExpensesUseCase: ListExpensesUseCase;
  let transferFundsUseCase: TransferFundsUseCase;
  let listTransfersUseCase: ListTransfersUseCase;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn(
        "PostgreSQL offline. Skipping expenses and transfers integration tests.",
      );
      return;
    }

    const suffix = Date.now().toString().slice(-6);
    testBranchCode = `EX${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;

    // 1. Branch
    const [branch] = await db
      .insert(branchesTable)
      .values({
        code: testBranchCode,
        name: `Expense Test Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Expense Test Boulevard",
      })
      .returning();
    testBranchId = branch!.id;

    // 2. User
    const [user] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `exp_user_${suffix}`,
        passwordHash: "hash123",
        fullName: "Expense Accountant",
        role: SYSTEM_ROLES.FINANCE,
      })
      .returning();
    testUserId = user!.id;

    // 3. Fiscal Year & Period (spanning full current year)
    const curYear = new Date().getFullYear();
    const [fy] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        name: `FY-EXP-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();
    testFiscalYearId = fy!.id;

    await db.insert(accountingPeriodsTable).values({
      fiscalYearId: testFiscalYearId,
      periodNumber: 1,
      name: `EXP-P01-${suffix}`,
      startDate: `${curYear}-01-01`,
      endDate: `${curYear}-12-31`,
      status: PERIOD_STATUS.OPEN,
    });

    // 4. Infrastructure repositories & Use Cases
    accountRepo = new DrizzleAccountRepository(db);
    journalRepo = new DrizzleJournalRepository(db);
    financialAccountRepo = new DrizzleFinancialAccountRepository(db);
    expenseRepo = new DrizzleExpenseRepository(db);
    transferRepo = new DrizzleFinancialTransferRepository(db);

    postJournalEntryUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );
    createExpenseUseCase = new CreateExpenseUseCase(
      db,
      expenseRepo,
      accountRepo,
      financialAccountRepo,
    );
    approveExpenseUseCase = new ApproveExpenseUseCase(
      db,
      expenseRepo,
      financialAccountRepo,
      postJournalEntryUseCase,
    );
    rejectExpenseUseCase = new RejectExpenseUseCase(db, expenseRepo);
    listExpensesUseCase = new ListExpensesUseCase(expenseRepo);
    transferFundsUseCase = new TransferFundsUseCase(
      db,
      transferRepo,
      financialAccountRepo,
      postJournalEntryUseCase,
    );
    listTransfersUseCase = new ListTransfersUseCase(transferRepo);

    // 5. Seed GL Accounts
    const cashAcc = Account.create({
      code: `1010${suffix.slice(-2)}`,
      name: `Cash Drawer GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.ASSET,
      normalBalance: NORMAL_BALANCES.DEBIT,
      description: "Cash Drawer GL asset account",
    });
    await accountRepo.save(cashAcc);
    cashGlAccountId = cashAcc.id;

    const bankAcc = Account.create({
      code: `1020${suffix.slice(-2)}`,
      name: `CBE Bank GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.ASSET,
      normalBalance: NORMAL_BALANCES.DEBIT,
      description: "CBE Bank GL asset account",
    });
    await accountRepo.save(bankAcc);
    bankGlAccountId = bankAcc.id;

    const expAcc = Account.create({
      code: `6010${suffix.slice(-2)}`,
      name: `Vehicle Fuel Expense ${suffix}`,
      category: ACCOUNT_CATEGORIES.EXPENSE,
      normalBalance: NORMAL_BALANCES.DEBIT,
      description: "Fuel and transportation expense account",
    });
    await accountRepo.save(expAcc);
    expenseGlAccountId = expAcc.id;

    const revAcc = Account.create({
      code: `4010${suffix.slice(-2)}`,
      name: `Sales Revenue GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.REVENUE,
      normalBalance: NORMAL_BALANCES.CREDIT,
      description: "Revenue account for testing category validation",
    });
    await accountRepo.save(revAcc);
    nonExpenseGlAccountId = revAcc.id;

    // 6. Seed Financial Accounts (Cash Drawer with 10,000 ETB, Bank Account with 50,000 ETB)
    const cashDrawer = FinancialAccount.create({
      branchId: testBranchId,
      accountType: FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER,
      name: `Branch Main Safe ${suffix}`,
      glAccountId: cashGlAccountId,
      currentBalance: "10000.00",
    });
    await financialAccountRepo.save(cashDrawer);
    cashDrawerFinAccountId = cashDrawer.id;

    const bankAccount = FinancialAccount.create({
      branchId: testBranchId,
      accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
      name: `CBE Branch Ops ${suffix}`,
      institutionName: "Commercial Bank of Ethiopia",
      accountIdentifier: `1000${suffix}`,
      glAccountId: bankGlAccountId,
      currentBalance: "50000.00",
    });
    await financialAccountRepo.save(bankAccount);
    bankFinAccountId = bankAccount.id;
  });

  describe("Operating Expense Management", () => {
    it("should successfully record an operating expense voucher in PENDING status", async () => {
      if (!isDbOnline) return;

      const expense = await createExpenseUseCase.execute(
        {
          branchId: testBranchId,
          categoryAccountId: expenseGlAccountId,
          financialAccountId: cashDrawerFinAccountId,
          amount: "1500.00",
          payee: "Total Fuel Station",
          description: "Diesel fuel for distribution truck #1",
          receiptReference: "REC-98721",
        },
        testUserId,
      );

      expect(expense.id).toBeDefined();
      expect(expense.expenseNumber).toMatch(/^EXP-/);
      expect(expense.branchId).toBe(testBranchId);
      expect(expense.status).toBe(EXPENSE_STATUS.PENDING);
      expect(expense.amount).toBe("1500.00");
      expect(expense.payee).toBe("Total Fuel Station");
      expect(expense.categoryAccountCode).toBeDefined();
      expect(expense.financialAccountName).toBeDefined();
    });

    it("should reject creating expense with non-expense account category", async () => {
      if (!isDbOnline) return;

      await expect(
        createExpenseUseCase.execute(
          {
            branchId: testBranchId,
            categoryAccountId: nonExpenseGlAccountId, // Revenue account
            financialAccountId: cashDrawerFinAccountId,
            amount: "500.00",
            payee: "Vendor",
            description: "Invalid category test",
          },
          testUserId,
        ),
      ).rejects.toThrow(/Only EXPENSE accounts can be selected/);
    });

    it("should reject creating expense with nonexistent branch", async () => {
      if (!isDbOnline) return;

      await expect(
        createExpenseUseCase.execute(
          {
            branchId: crypto.randomUUID(),
            categoryAccountId: expenseGlAccountId,
            financialAccountId: cashDrawerFinAccountId,
            amount: "500.00",
            payee: "Vendor",
            description: "Invalid branch test",
          },
          testUserId,
        ),
      ).rejects.toThrow(NotFoundError);
    });

    it("should approve an expense, deduct financial account balance, and post double-entry GL journal", async () => {
      if (!isDbOnline) return;

      // 1. Record expense
      const pendingExpense = await createExpenseUseCase.execute(
        {
          branchId: testBranchId,
          categoryAccountId: expenseGlAccountId,
          financialAccountId: cashDrawerFinAccountId,
          amount: "2000.00",
          payee: "Total Fuel Station",
          description: "Vehicle oil change & maintenance",
          receiptReference: "REC-OIL-44",
        },
        testUserId,
      );

      // Verify initial financial account balance (10,000.00)
      const finBefore = await financialAccountRepo.findById(
        cashDrawerFinAccountId,
      );
      expect(finBefore!.currentBalance).toBe("10000.00");

      // 2. Approve expense
      const approvedExpense = await approveExpenseUseCase.execute(
        pendingExpense.id,
        testUserId,
        { notes: "Authorized by Branch Finance Manager" },
      );

      expect(approvedExpense.status).toBe(EXPENSE_STATUS.APPROVED);
      expect(approvedExpense.approvedByUserId).toBe(testUserId);

      // 3. Verify Financial Account running balance deducted: 10,000 - 2,000 = 8,000.00
      const finAfter = await financialAccountRepo.findById(
        cashDrawerFinAccountId,
      );
      expect(finAfter!.currentBalance).toBe("8000.00");

      // 4. Verify Financial Account Transaction Ledger
      const { transactions } = await financialAccountRepo.listTransactions(
        cashDrawerFinAccountId,
        { limit: 5 },
      );
      const withdrawalTx = transactions.find(
        (t) => t.sourceReference === pendingExpense.expenseNumber,
      );
      expect(withdrawalTx).toBeDefined();
      expect(withdrawalTx!.transactionType).toBe("WITHDRAWAL");
      expect(withdrawalTx!.amount).toBe("2000.00");
      expect(withdrawalTx!.runningBalance).toBe("8000.00");

      // 5. Verify General Ledger Posting:
      // Dr. Vehicle Fuel Expense (6010) = 2,000.00
      // Cr. Cash Drawer GL (1010)       = 2,000.00
      const [journal] = await db
        .select()
        .from(journalEntriesTable)
        .where(
          eq(journalEntriesTable.sourceReference, pendingExpense.expenseNumber),
        )
        .limit(1);

      expect(journal).toBeDefined();
      expect(journal!.sourceModule).toBe("EXPENSES");
      expect(journal!.status).toBe("POSTED");

      const lines = await db
        .select()
        .from(journalLinesTable)
        .where(eq(journalLinesTable.journalEntryId, journal!.id));

      expect(lines).toHaveLength(2);
      const drLine = lines.find((l) => l.accountId === expenseGlAccountId);
      const crLine = lines.find((l) => l.accountId === cashGlAccountId);

      expect(drLine).toBeDefined();
      expect(drLine!.debitAmount).toBe("2000.00");
      expect(drLine!.creditAmount).toBe("0.00");

      expect(crLine).toBeDefined();
      expect(crLine!.debitAmount).toBe("0.00");
      expect(crLine!.creditAmount).toBe("2000.00");
    });

    it("should reject approving an expense when financial account has insufficient funds", async () => {
      if (!isDbOnline) return;

      // Create expense for 50,000 (cash drawer has 8,000 left)
      const bigExpense = await createExpenseUseCase.execute(
        {
          branchId: testBranchId,
          categoryAccountId: expenseGlAccountId,
          financialAccountId: cashDrawerFinAccountId,
          amount: "50000.00",
          payee: "Commercial Truck Supplier",
          description: "New engine replacement",
        },
        testUserId,
      );

      await expect(
        approveExpenseUseCase.execute(bigExpense.id, testUserId),
      ).rejects.toThrow(/Insufficient funds in financial account/);

      // Verify balance remains intact
      const fin = await financialAccountRepo.findById(cashDrawerFinAccountId);
      expect(fin!.currentBalance).toBe("8000.00");
    });

    it("should successfully reject a pending expense without affecting balance or posting GL", async () => {
      if (!isDbOnline) return;

      const expense = await createExpenseUseCase.execute(
        {
          branchId: testBranchId,
          categoryAccountId: expenseGlAccountId,
          financialAccountId: cashDrawerFinAccountId,
          amount: "600.00",
          payee: "Office Store",
          description: "Duplicate office stationary purchase",
        },
        testUserId,
      );

      const rejected = await rejectExpenseUseCase.execute(
        expense.id,
        testUserId,
      );
      expect(rejected.status).toBe(EXPENSE_STATUS.REJECTED);

      // Verify cannot re-approve or re-reject
      await expect(
        approveExpenseUseCase.execute(expense.id, testUserId),
      ).rejects.toThrow(/Only PENDING expenses can be approved/);
      await expect(
        rejectExpenseUseCase.execute(expense.id, testUserId),
      ).rejects.toThrow(/Only PENDING expenses can be rejected/);

      // Verify no GL entry created
      const journals = await db
        .select()
        .from(journalEntriesTable)
        .where(eq(journalEntriesTable.sourceReference, expense.expenseNumber));
      expect(journals).toHaveLength(0);
    });

    it("should list expenses with filtering and pagination", async () => {
      if (!isDbOnline) return;

      const result = await listExpensesUseCase.execute({
        branchId: testBranchId,
        limit: 10,
      });

      expect(result.total).toBeGreaterThanOrEqual(3);
      expect(result.expenses.length).toBeGreaterThanOrEqual(3);
      expect(result.expenses[0]!.branchName).toBeDefined();
    });
  });

  describe("Inter-Account Funds Transfers", () => {
    it("should successfully transfer funds between cash drawer and bank account with synchronous GL posting", async () => {
      if (!isDbOnline) return;

      // Current balances:
      // Cash Drawer: 8,000.00
      // Bank Account: 50,000.00
      // Transfer 3,000 from Cash Drawer -> Bank Account (Cash deposit to bank)
      const curDate = new Date().toISOString().slice(0, 10);
      const transfer = await transferFundsUseCase.execute(
        {
          sourceAccountId: cashDrawerFinAccountId,
          destinationAccountId: bankFinAccountId,
          amount: "3000.00",
          transferDate: curDate,
          referenceNumber: "CBE-DEP-5582",
          narration: "End-of-day cash drawer deposit into CBE ops account",
        },
        testUserId,
      );

      expect(transfer.id).toBeDefined();
      expect(transfer.transferNumber).toMatch(/^TRF-/);
      expect(transfer.status).toBe("COMPLETED");
      expect(transfer.amount).toBe("3000.00");
      expect(transfer.sourceAccountName).toBeDefined();
      expect(transfer.destinationAccountName).toBeDefined();

      // Verify updated balances:
      // Cash Drawer: 8,000 - 3,000 = 5,000.00
      // Bank Account: 50,000 + 3,000 = 53,000.00
      const cashFin = await financialAccountRepo.findById(
        cashDrawerFinAccountId,
      );
      const bankFin = await financialAccountRepo.findById(bankFinAccountId);

      expect(cashFin!.currentBalance).toBe("5000.00");
      expect(bankFin!.currentBalance).toBe("53000.00");

      // Verify GL Journal Entry:
      // Dr. Bank GL Account (1020) = 3,000.00
      // Cr. Cash Drawer GL Account (1010) = 3,000.00
      const [journal] = await db
        .select()
        .from(journalEntriesTable)
        .where(eq(journalEntriesTable.id, transfer.journalEntryId))
        .limit(1);

      expect(journal).toBeDefined();
      expect(journal!.sourceModule).toBe("BANKING");
      expect(journal!.status).toBe("POSTED");

      const lines = await db
        .select()
        .from(journalLinesTable)
        .where(eq(journalLinesTable.journalEntryId, journal!.id));

      expect(lines).toHaveLength(2);
      const drLine = lines.find((l) => l.accountId === bankGlAccountId);
      const crLine = lines.find((l) => l.accountId === cashGlAccountId);

      expect(drLine).toBeDefined();
      expect(drLine!.debitAmount).toBe("3000.00");
      expect(drLine!.creditAmount).toBe("0.00");

      expect(crLine).toBeDefined();
      expect(crLine!.debitAmount).toBe("0.00");
      expect(crLine!.creditAmount).toBe("3000.00");

      // Verify financial transactions on both accounts
      const { transactions: cashTxs } =
        await financialAccountRepo.listTransactions(cashDrawerFinAccountId, {
          limit: 5,
        });
      const transferOut = cashTxs.find(
        (t) => t.sourceReference === transfer.transferNumber,
      );
      expect(transferOut).toBeDefined();
      expect(transferOut!.transactionType).toBe("TRANSFER_OUT");
      expect(transferOut!.amount).toBe("3000.00");
      expect(transferOut!.runningBalance).toBe("5000.00");

      const { transactions: bankTxs } =
        await financialAccountRepo.listTransactions(bankFinAccountId, {
          limit: 5,
        });
      const transferIn = bankTxs.find(
        (t) => t.sourceReference === transfer.transferNumber,
      );
      expect(transferIn).toBeDefined();
      expect(transferIn!.transactionType).toBe("TRANSFER_IN");
      expect(transferIn!.amount).toBe("3000.00");
      expect(transferIn!.runningBalance).toBe("53000.00");
    });

    it("should reject transfer when source account has insufficient funds", async () => {
      if (!isDbOnline) return;

      // Cash drawer has 5,000.00; attempt to transfer 10,000.00
      const curDate = new Date().toISOString().slice(0, 10);
      await expect(
        transferFundsUseCase.execute(
          {
            sourceAccountId: cashDrawerFinAccountId,
            destinationAccountId: bankFinAccountId,
            amount: "10000.00",
            transferDate: curDate,
            narration: "Excessive transfer test",
          },
          testUserId,
        ),
      ).rejects.toThrow(/Insufficient funds in source account/);

      // Balances unchanged
      const cashFin = await financialAccountRepo.findById(
        cashDrawerFinAccountId,
      );
      expect(cashFin!.currentBalance).toBe("5000.00");
    });

    it("should reject transfer when source and destination accounts are identical", async () => {
      if (!isDbOnline) return;

      const curDate = new Date().toISOString().slice(0, 10);
      await expect(
        transferFundsUseCase.execute(
          {
            sourceAccountId: cashDrawerFinAccountId,
            destinationAccountId: cashDrawerFinAccountId,
            amount: "100.00",
            transferDate: curDate,
          },
          testUserId,
        ),
      ).rejects.toThrow(
        /Source and destination financial accounts must be distinct/,
      );
    });

    it("should list transfers with account names and pagination", async () => {
      if (!isDbOnline) return;

      const result = await listTransfersUseCase.execute({ limit: 10 });
      expect(result.total).toBeGreaterThanOrEqual(1);
      expect(result.transfers.length).toBeGreaterThanOrEqual(1);
      expect(result.transfers[0]!.sourceAccountName).toBeDefined();
      expect(result.transfers[0]!.destinationAccountName).toBeDefined();
    });
  });
});
