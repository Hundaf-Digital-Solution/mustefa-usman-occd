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
  FINANCIAL_ACCOUNT_TYPES,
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
import { TransferFundsUseCase } from "../src/modules/finance/application/use-cases/transfer-funds.use-case.js";
import { GetTrialBalanceUseCase } from "../src/modules/finance/application/use-cases/get-trial-balance.use-case.js";
import { FinancialAccount } from "../src/modules/finance/domain/financial-account.entity.js";
import { Account } from "../src/modules/finance/domain/account.entity.js";
import { AuthorizationError } from "../src/shared/errors/app-error.js";

describe("Remediation 1: Finance Multi-Branch Authorization & Isolation", () => {
  let isDbOnline = false;

  let baleBranchId: string;
  let ginirBranchId: string;
  let baleAdminId: string;
  let ginirAdminId: string;

  let fuelExpenseGlId: string;
  let baleCashGlId: string;
  let ginirCashGlId: string;
  let baleBankGlId: string;
  let ginirBankGlId: string;

  let baleCashFinAccountId: string;
  let ginirCashFinAccountId: string;
  let baleBankFinAccountId: string;
  let ginirBankFinAccountId: string;

  let createExpenseUseCase: CreateExpenseUseCase;
  let approveExpenseUseCase: ApproveExpenseUseCase;
  let rejectExpenseUseCase: RejectExpenseUseCase;
  let transferFundsUseCase: TransferFundsUseCase;
  let getTrialBalanceUseCase: GetTrialBalanceUseCase;
  let expenseRepo: DrizzleExpenseRepository;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn("PostgreSQL offline. Skipping branch isolation tests.");
      return;
    }

    const suffix = `${Date.now().toString().slice(-5)}${Math.floor(100 + Math.random() * 900)}`;

    // 1. Create Bale Robe and Ginir Branches
    const [bale] = await db
      .insert(branchesTable)
      .values({
        code: `BR_${suffix}`,
        name: `Bale Robe Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Bale Robe Main Road",
      })
      .returning();
    baleBranchId = bale!.id;

    const [ginir] = await db
      .insert(branchesTable)
      .values({
        code: `GN_${suffix}`,
        name: `Ginir Branch ${suffix}`,
        region: "Oromia",
        zone: "East Bale",
        address: "Ginir Central Avenue",
      })
      .returning();
    ginirBranchId = ginir!.id;

    // 2. Create Users (Bale Admin, Ginir Admin, Super Admin)
    const [bAdmin] = await db
      .insert(usersTable)
      .values({
        branchId: baleBranchId,
        username: `bale_admin_${suffix}`,
        passwordHash: "hash123",
        fullName: "Bale Robe Admin",
        role: SYSTEM_ROLES.BRANCH_ADMIN,
      })
      .returning();
    baleAdminId = bAdmin!.id;

    const [gAdmin] = await db
      .insert(usersTable)
      .values({
        branchId: ginirBranchId,
        username: `ginir_admin_${suffix}`,
        passwordHash: "hash123",
        fullName: "Ginir Admin",
        role: SYSTEM_ROLES.BRANCH_ADMIN,
      })
      .returning();
    ginirAdminId = gAdmin!.id;

    await db.insert(usersTable).values({
      branchId: null,
      username: `super_admin_${suffix}`,
      passwordHash: "hash123",
      fullName: "Super Auditor",
      role: SYSTEM_ROLES.SUPER_ADMIN,
    });

    // 3. Fiscal Year & Period
    const curYear = new Date().getFullYear();
    const [fy] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        name: `FY-ISO-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();

    await db.insert(accountingPeriodsTable).values({
      fiscalYearId: fy!.id,
      periodNumber: 1,
      name: `ISO-P01-${suffix}`,
      startDate: `${curYear}-01-01`,
      endDate: `${curYear}-12-31`,
      status: PERIOD_STATUS.OPEN,
    });

    // 4. Repositories and Use Cases
    const accountRepo = new DrizzleAccountRepository(db);
    const journalRepo = new DrizzleJournalRepository(db);
    const financialAccountRepo = new DrizzleFinancialAccountRepository(db);
    expenseRepo = new DrizzleExpenseRepository(db);
    const transferRepo = new DrizzleFinancialTransferRepository(db);

    const postJournalEntryUseCase = new PostJournalEntryUseCase(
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
    transferFundsUseCase = new TransferFundsUseCase(
      db,
      transferRepo,
      financialAccountRepo,
      postJournalEntryUseCase,
    );
    getTrialBalanceUseCase = new GetTrialBalanceUseCase(db);

    // 5. Create GL Accounts
    const fuelAcc = Account.create({
      code: `501${suffix.slice(-4)}`,
      name: `Vehicle Fuel Expense ${suffix}`,
      category: ACCOUNT_CATEGORIES.EXPENSE,
      normalBalance: NORMAL_BALANCES.DEBIT,
    });
    await accountRepo.save(fuelAcc);
    fuelExpenseGlId = fuelAcc.id;

    const bCash = Account.create({
      code: `101${suffix.slice(-4)}`,
      name: `Bale Cash GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.ASSET,
      normalBalance: NORMAL_BALANCES.DEBIT,
    });
    await accountRepo.save(bCash);
    baleCashGlId = bCash.id;

    const gCash = Account.create({
      code: `102${suffix.slice(-4)}`,
      name: `Ginir Cash GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.ASSET,
      normalBalance: NORMAL_BALANCES.DEBIT,
    });
    await accountRepo.save(gCash);
    ginirCashGlId = gCash.id;

    const bBank = Account.create({
      code: `103${suffix.slice(-4)}`,
      name: `Bale Bank GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.ASSET,
      normalBalance: NORMAL_BALANCES.DEBIT,
    });
    await accountRepo.save(bBank);
    baleBankGlId = bBank.id;

    const gBank = Account.create({
      code: `104${suffix.slice(-4)}`,
      name: `Ginir Bank GL ${suffix}`,
      category: ACCOUNT_CATEGORIES.ASSET,
      normalBalance: NORMAL_BALANCES.DEBIT,
    });
    await accountRepo.save(gBank);
    ginirBankGlId = gBank.id;

    // 6. Create Financial Accounts
    const bCashFin = FinancialAccount.create({
      branchId: baleBranchId,
      name: `Bale Cash Drawer ${suffix}`,
      accountType: FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER,
      glAccountId: baleCashGlId,
      currentBalance: "15000.00",
    });
    await financialAccountRepo.save(bCashFin);
    baleCashFinAccountId = bCashFin.id;

    const gCashFin = FinancialAccount.create({
      branchId: ginirBranchId,
      name: `Ginir Cash Drawer ${suffix}`,
      accountType: FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER,
      glAccountId: ginirCashGlId,
      currentBalance: "10000.00",
    });
    await financialAccountRepo.save(gCashFin);
    ginirCashFinAccountId = gCashFin.id;

    const bBankFin = FinancialAccount.create({
      branchId: baleBranchId,
      name: `Bale CBE Operating ${suffix}`,
      accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
      glAccountId: baleBankGlId,
      currentBalance: "50000.00",
    });
    await financialAccountRepo.save(bBankFin);
    baleBankFinAccountId = bBankFin.id;

    const gBankFin = FinancialAccount.create({
      branchId: ginirBranchId,
      name: `Ginir CBE Operating ${suffix}`,
      accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
      glAccountId: ginirBankGlId,
      currentBalance: "40000.00",
    });
    await financialAccountRepo.save(gBankFin);
    ginirBankFinAccountId = gBankFin.id;
  });

  describe("1. Expense Branch Isolation (Use-Case Boundary)", () => {
    it("should reject BRANCH_ADMIN attempting to create expense for foreign branch", async () => {
      await expect(
        createExpenseUseCase.execute(
          {
            branchId: ginirBranchId, // Foreign branch!
            categoryAccountId: fuelExpenseGlId,
            financialAccountId: baleCashFinAccountId,
            amount: "1500.00",
            payee: "Total Bale",
            description: "Fuel refill",
          },
          baleAdminId,
          undefined,
          { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should reject BRANCH_ADMIN attempting to pay expense using foreign branch financial account", async () => {
      await expect(
        createExpenseUseCase.execute(
          {
            branchId: baleBranchId,
            categoryAccountId: fuelExpenseGlId,
            financialAccountId: ginirCashFinAccountId, // Foreign account!
            amount: "1500.00",
            payee: "Total Bale",
            description: "Fuel refill",
          },
          baleAdminId,
          undefined,
          { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should allow BRANCH_ADMIN to create expense for own branch with own financial account", async () => {
      const expense = await createExpenseUseCase.execute(
        {
          branchId: baleBranchId,
          categoryAccountId: fuelExpenseGlId,
          financialAccountId: baleCashFinAccountId,
          amount: "1500.00",
          payee: "Total Bale",
          description: "Fuel refill",
        },
        baleAdminId,
        undefined,
        { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
      );

      expect(expense).toBeDefined();
      expect(expense.branchId).toBe(baleBranchId);
      expect(expense.amount).toBe("1500.00");
    });

    it("should reject Bale BRANCH_ADMIN attempting to approve Ginir branch expense", async () => {
      // First, create a Ginir expense via Ginir admin
      const ginirExpense = await createExpenseUseCase.execute(
        {
          branchId: ginirBranchId,
          categoryAccountId: fuelExpenseGlId,
          financialAccountId: ginirCashFinAccountId,
          amount: "800.00",
          payee: "NOC Ginir",
          description: "Generator fuel",
        },
        ginirAdminId,
        undefined,
        { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: ginirBranchId },
      );

      // Bale admin attempts to approve Ginir expense -> MUST BE REJECTED
      await expect(
        approveExpenseUseCase.execute(
          ginirExpense.id,
          baleAdminId,
          undefined,
          undefined,
          { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should reject Bale BRANCH_ADMIN attempting to reject Ginir branch expense", async () => {
      // Create a second Ginir expense
      const ginirExpense = await createExpenseUseCase.execute(
        {
          branchId: ginirBranchId,
          categoryAccountId: fuelExpenseGlId,
          financialAccountId: ginirCashFinAccountId,
          amount: "500.00",
          payee: "Office Supplies Ginir",
          description: "Paper & stationary",
        },
        ginirAdminId,
        undefined,
        { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: ginirBranchId },
      );

      // Bale admin attempts to reject Ginir expense -> MUST BE REJECTED
      await expect(
        rejectExpenseUseCase.execute(ginirExpense.id, baleAdminId, undefined, {
          role: SYSTEM_ROLES.BRANCH_ADMIN,
          branchId: baleBranchId,
        }),
      ).rejects.toThrow(AuthorizationError);
    });
  });

  describe("2. Inter-Account Transfer Branch Isolation", () => {
    it("should reject Bale BRANCH_ADMIN initiating transfer from Ginir source account", async () => {
      await expect(
        transferFundsUseCase.execute(
          {
            sourceAccountId: ginirCashFinAccountId, // Foreign source
            destinationAccountId: baleBankFinAccountId,
            amount: "2000.00",
            transferDate: new Date().toISOString().slice(0, 10),
            referenceNumber: "TRF-FOR-SRC",
          },
          baleAdminId,
          undefined,
          { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should reject Bale BRANCH_ADMIN initiating transfer to Ginir destination account", async () => {
      await expect(
        transferFundsUseCase.execute(
          {
            sourceAccountId: baleCashFinAccountId,
            destinationAccountId: ginirBankFinAccountId, // Foreign destination
            amount: "2000.00",
            transferDate: new Date().toISOString().slice(0, 10),
            referenceNumber: "TRF-FOR-DST",
          },
          baleAdminId,
          undefined,
          { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should allow Bale BRANCH_ADMIN intra-branch transfer between own accounts", async () => {
      const transfer = await transferFundsUseCase.execute(
        {
          sourceAccountId: baleCashFinAccountId,
          destinationAccountId: baleBankFinAccountId,
          amount: "3000.00",
          transferDate: new Date().toISOString().slice(0, 10),
          referenceNumber: "TRF-BALE-INTRA",
        },
        baleAdminId,
        undefined,
        { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
      );

      expect(transfer).toBeDefined();
      expect(transfer.status).toBe("COMPLETED");
      expect(transfer.amount).toBe("3000.00");
    });
  });

  describe("3. Trial Balance & Reporting Branch Isolation", () => {
    it("should reject Bale BRANCH_ADMIN attempting to query trial balance for Ginir branch", async () => {
      await expect(
        getTrialBalanceUseCase.execute(
          {
            asOfDate: new Date().toISOString().slice(0, 10),
            branchId: ginirBranchId, // Foreign branch!
          },
          undefined,
          { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should automatically force Bale Robe branchId when BRANCH_ADMIN queries without branchId", async () => {
      const tb = await getTrialBalanceUseCase.execute(
        {
          asOfDate: new Date().toISOString().slice(0, 10),
          // branchId omitted: would normally be consolidated
        },
        undefined,
        { role: SYSTEM_ROLES.BRANCH_ADMIN, branchId: baleBranchId },
      );

      expect(tb).toBeDefined();
      expect(tb.branchId).toBe(baleBranchId);
      expect(tb.branchName).toContain("Bale Robe");
    });

    it("should allow SUPER_ADMIN to query consolidated trial balance across all branches", async () => {
      const tb = await getTrialBalanceUseCase.execute(
        {
          asOfDate: new Date().toISOString().slice(0, 10),
        },
        undefined,
        { role: SYSTEM_ROLES.SUPER_ADMIN, branchId: undefined },
      );

      expect(tb).toBeDefined();
      expect(tb.branchId).toBeUndefined(); // Consolidated!
      expect(tb.isBalanced).toBe(true);
    });
  });
});
