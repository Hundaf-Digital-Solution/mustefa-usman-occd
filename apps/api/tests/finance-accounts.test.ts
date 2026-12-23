import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  chartOfAccountsTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  journalEntriesTable,
  journalLinesTable,
  financialAccountsTable,
  financialAccountTransactionsTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq, inArray } from "drizzle-orm";
import {
  SYSTEM_ROLES,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_SOURCE_MODULES,
  FINANCIAL_ACCOUNT_TYPES,
  FINANCIAL_TX_TYPES,
  FISCAL_CALENDAR_TYPES,
  PERIOD_STATUS,
} from "@occd/config";
import { Money } from "@occd/contracts";
import { FinancialAccount } from "../src/modules/finance/domain/financial-account.entity.js";
import { FinancialAccountTransaction } from "../src/modules/finance/domain/financial-account-transaction.entity.js";
import { DrizzleFinancialAccountRepository } from "../src/modules/finance/infrastructure/drizzle-financial-account.repository.js";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { CreateFinancialAccountUseCase } from "../src/modules/finance/application/use-cases/create-financial-account.use-case.js";
import { ListFinancialAccountsUseCase } from "../src/modules/finance/application/use-cases/list-financial-accounts.use-case.js";
import { GetFinancialAccountUseCase } from "../src/modules/finance/application/use-cases/get-financial-account.use-case.js";
import { ListFinancialAccountTransactionsUseCase } from "../src/modules/finance/application/use-cases/list-financial-account-transactions.use-case.js";
import {
  BusinessRuleError,
  ConflictError,
} from "../src/shared/errors/app-error.js";

describe("Milestone 6 Slice 5: Provider-Agnostic Financial Accounts", () => {
  describe("FinancialAccount Domain Unit Tests", () => {
    it("should correctly update balance with Money math on deposit and withdrawal", () => {
      const account = FinancialAccount.create({
        accountType: FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER,
        name: "Test Cash Drawer",
        glAccountId: crypto.randomUUID(),
        currentBalance: "1000.00",
      });

      expect(account.currentBalance).toBe("1000.00");

      account.applyDeposit(Money.fromDecimal("500.50"));
      expect(account.currentBalance).toBe("1500.50");

      account.applyWithdrawal(Money.fromDecimal("200.25"));
      expect(account.currentBalance).toBe("1300.25");
    });

    it("should reject deposit or withdrawal with non-positive amounts", () => {
      const account = FinancialAccount.create({
        accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
        name: "Test Bank",
        glAccountId: crypto.randomUUID(),
        currentBalance: "1000.00",
      });

      expect(() => account.applyDeposit(Money.zero())).toThrow(
        BusinessRuleError,
      );
      expect(() =>
        account.applyWithdrawal(Money.fromDecimal("-10.00")),
      ).toThrow(BusinessRuleError);
    });

    it("should support activating and deactivating financial account", () => {
      const account = FinancialAccount.create({
        accountType: FINANCIAL_ACCOUNT_TYPES.DIGITAL_WALLET,
        name: "Test Telebirr",
        glAccountId: crypto.randomUUID(),
      });

      expect(account.isActive).toBe(true);
      account.deactivate();
      expect(account.isActive).toBe(false);
      account.activate();
      expect(account.isActive).toBe(true);
    });
  });

  describe("FinancialAccountTransaction Domain Unit Tests", () => {
    it("should create transaction and support reconciliation transition", () => {
      const tx = FinancialAccountTransaction.create({
        financialAccountId: crypto.randomUUID(),
        journalEntryId: crypto.randomUUID(),
        transactionType: FINANCIAL_TX_TYPES.DEPOSIT,
        amount: "5000.00",
        runningBalance: "5000.00",
        sourceReference: "PAY-001",
      });

      expect(tx.amount).toBe("5000.00");
      expect(tx.reconciled).toBe(false);
      expect(tx.reconciliationId).toBeNull();

      const reconId = crypto.randomUUID();
      tx.markReconciled(reconId);
      expect(tx.reconciled).toBe(true);
      expect(tx.reconciliationId).toBe(reconId);
    });

    it("should reject transaction with non-positive amount", () => {
      expect(() =>
        FinancialAccountTransaction.create({
          financialAccountId: crypto.randomUUID(),
          journalEntryId: crypto.randomUUID(),
          transactionType: FINANCIAL_TX_TYPES.DEPOSIT,
          amount: "0.00",
          runningBalance: "0.00",
          sourceReference: "PAY-002",
        }),
      ).toThrow(BusinessRuleError);
    });
  });

  describe("Integration Tests against PostgreSQL", () => {
    let isDbOnline = false;
    let testBranchId: string;
    let testUserId: string;
    let glAssetAccountId: string;
    let glRevenueAccountId: string;
    let testJournalEntryId: string;

    let finRepo: DrizzleFinancialAccountRepository;
    let glRepo: DrizzleAccountRepository;
    let createFinAccountUseCase: CreateFinancialAccountUseCase;
    let listFinAccountsUseCase: ListFinancialAccountsUseCase;
    let getFinAccountUseCase: GetFinancialAccountUseCase;
    let listTransactionsUseCase: ListFinancialAccountTransactionsUseCase;

    const createdFinAccountIds: string[] = [];
    const createdGlAccountIds: string[] = [];
    const createdFiscalYearIds: string[] = [];

    beforeAll(async () => {
      isDbOnline = await checkDatabaseConnection();
      if (!isDbOnline) {
        console.warn("PostgreSQL offline. Skipping integration tests.");
        return;
      }

      finRepo = new DrizzleFinancialAccountRepository(db);
      glRepo = new DrizzleAccountRepository(db);
      createFinAccountUseCase = new CreateFinancialAccountUseCase(
        finRepo,
        glRepo,
      );
      listFinAccountsUseCase = new ListFinancialAccountsUseCase(finRepo);
      getFinAccountUseCase = new GetFinancialAccountUseCase(finRepo);
      listTransactionsUseCase = new ListFinancialAccountTransactionsUseCase(
        finRepo,
      );

      const suffix = Date.now().toString().slice(-6);

      // 1. Seed Branch
      const [b] = await db
        .insert(branchesTable)
        .values({
          code: `FA${suffix.slice(-2)}`,
          name: `FinAccount Branch ${suffix}`,
          region: "Oromia",
          zone: "Bale",
          address: "Account Street",
        })
        .returning();
      testBranchId = b!.id;

      // 2. Seed User
      const [u] = await db
        .insert(usersTable)
        .values({
          branchId: testBranchId,
          username: `fa_usr_${suffix}`,
          passwordHash: "hash123",
          fullName: "Fin Officer",
          role: SYSTEM_ROLES.FINANCE,
        })
        .returning();
      testUserId = u!.id;

      // 3. Seed GL Accounts: Asset (1010) and Revenue (4010)
      const [assetAcc] = await db
        .insert(chartOfAccountsTable)
        .values({
          code: `10${suffix.slice(-4)}`,
          name: "Vault Cash Asset",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        })
        .returning();
      glAssetAccountId = assetAcc!.id;
      createdGlAccountIds.push(glAssetAccountId);

      const [revAcc] = await db
        .insert(chartOfAccountsTable)
        .values({
          code: `40${suffix.slice(-4)}`,
          name: "Beverage Sales Rev",
          category: ACCOUNT_CATEGORIES.REVENUE,
          normalBalance: NORMAL_BALANCES.CREDIT,
        })
        .returning();
      glRevenueAccountId = revAcc!.id;
      createdGlAccountIds.push(glRevenueAccountId);

      // 4. Seed Fiscal Year and Period for dummy Journal
      const [fy] = await db
        .insert(fiscalYearsTable)
        .values({
          name: `FY-FA-${suffix}`,
          calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
          startDate: "2026-01-01",
          endDate: "2026-12-31",
          status: PERIOD_STATUS.OPEN,
        })
        .returning();
      createdFiscalYearIds.push(fy!.id);

      const [p] = await db
        .insert(accountingPeriodsTable)
        .values({
          fiscalYearId: fy!.id,
          periodNumber: 1,
          name: "Jan 2026",
          startDate: "2026-01-01",
          endDate: "2026-01-31",
          status: PERIOD_STATUS.OPEN,
        })
        .returning();

      // 5. Seed dummy journal entry
      const [jrn] = await db
        .insert(journalEntriesTable)
        .values({
          entryNumber: `JRN-FA-${suffix}`,
          branchId: testBranchId,
          periodId: p!.id,
          entryDate: "2026-01-15",
          status: "POSTED",
          sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
          sourceReference: "INIT",
          narration: "Initial setup",
          createdByUserId: testUserId,
        })
        .returning();
      testJournalEntryId = jrn!.id;
    });

    afterAll(async () => {
      if (!isDbOnline) return;

      try {
        await db.delete(financialAccountTransactionsTable);

        if (createdFinAccountIds.length > 0) {
          await db
            .delete(financialAccountsTable)
            .where(inArray(financialAccountsTable.id, createdFinAccountIds));
        }

        if (testJournalEntryId) {
          await db
            .delete(journalLinesTable)
            .where(eq(journalLinesTable.journalEntryId, testJournalEntryId));
          await db
            .delete(journalEntriesTable)
            .where(eq(journalEntriesTable.id, testJournalEntryId));
        }

        if (createdFiscalYearIds.length > 0) {
          await db
            .delete(accountingPeriodsTable)
            .where(
              inArray(
                accountingPeriodsTable.fiscalYearId,
                createdFiscalYearIds,
              ),
            );
          await db
            .delete(fiscalYearsTable)
            .where(inArray(fiscalYearsTable.id, createdFiscalYearIds));
        }

        if (createdGlAccountIds.length > 0) {
          await db
            .delete(chartOfAccountsTable)
            .where(inArray(chartOfAccountsTable.id, createdGlAccountIds));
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
        console.error("Cleanup error in Financial Accounts tests:", err);
      }
    });

    it("should successfully create a cash drawer linked to GL asset account", async () => {
      if (!isDbOnline) return;

      const fa = await createFinAccountUseCase.execute({
        branchId: testBranchId,
        accountType: FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER,
        name: "Branch Primary Cash Drawer",
        glAccountId: glAssetAccountId,
      });

      createdFinAccountIds.push(fa.id);

      expect(fa.id).toBeDefined();
      expect(fa.branchId).toBe(testBranchId);
      expect(fa.accountType).toBe(FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER);
      expect(fa.currentBalance).toBe("0.00");
      expect(fa.currency).toBe("ETB");
      expect(fa.isActive).toBe(true);
    });

    it("should reject linking financial account to non-ASSET GL account", async () => {
      if (!isDbOnline) return;

      await expect(
        createFinAccountUseCase.execute({
          branchId: testBranchId,
          accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
          name: "Invalid Bank",
          glAccountId: glRevenueAccountId, // REVENUE category
        }),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should reject creating a second active cash drawer for the same branch", async () => {
      if (!isDbOnline) return;

      await expect(
        createFinAccountUseCase.execute({
          branchId: testBranchId,
          accountType: FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER,
          name: "Second Cash Drawer",
          glAccountId: glAssetAccountId,
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should successfully create bank account and digital wallet", async () => {
      if (!isDbOnline) return;

      const bank = await createFinAccountUseCase.execute({
        branchId: testBranchId,
        accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
        name: "CBE Operating Account",
        institutionName: "Commercial Bank of Ethiopia",
        accountIdentifier: "100012345678",
        glAccountId: glAssetAccountId,
      });
      createdFinAccountIds.push(bank.id);

      expect(bank.institutionName).toBe("Commercial Bank of Ethiopia");
      expect(bank.accountIdentifier).toBe("100012345678");

      const wallet = await createFinAccountUseCase.execute({
        branchId: testBranchId,
        accountType: FINANCIAL_ACCOUNT_TYPES.DIGITAL_WALLET,
        name: "Telebirr Merchant",
        institutionName: "Ethio Telecom Telebirr",
        accountIdentifier: "0911000000",
        glAccountId: glAssetAccountId,
      });
      createdFinAccountIds.push(wallet.id);

      expect(wallet.accountType).toBe(FINANCIAL_ACCOUNT_TYPES.DIGITAL_WALLET);
    });

    it("should list financial accounts with filters and pagination", async () => {
      if (!isDbOnline) return;

      const res = await listFinAccountsUseCase.execute({
        branchId: testBranchId,
        accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
        page: 1,
        limit: 10,
      });

      expect(res.data.length).toBeGreaterThanOrEqual(1);
      for (const a of res.data) {
        expect(a.accountType).toBe(FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT);
        expect(a.branchId).toBe(testBranchId);
      }
    });

    it("should get financial account details by ID", async () => {
      if (!isDbOnline) return;

      const targetId = createdFinAccountIds[0]!;
      const fa = await getFinAccountUseCase.execute(targetId);

      expect(fa.id).toBe(targetId);
      expect(fa.name).toBe("Branch Primary Cash Drawer");
    });

    it("should record transactions and maintain transaction ledger with running balances", async () => {
      if (!isDbOnline) return;

      const targetId = createdFinAccountIds[0]!;

      // 1. Record Deposit Tx
      const tx1 = FinancialAccountTransaction.create({
        financialAccountId: targetId,
        journalEntryId: testJournalEntryId,
        transactionType: FINANCIAL_TX_TYPES.DEPOSIT,
        amount: "5000.00",
        runningBalance: "5000.00",
        sourceReference: "SAL-001",
      });
      await finRepo.recordTransaction(tx1);
      await finRepo.updateBalance(targetId, Money.fromDecimal("5000.00"));

      // 2. Record Withdrawal Tx
      const tx2 = FinancialAccountTransaction.create({
        financialAccountId: targetId,
        journalEntryId: testJournalEntryId,
        transactionType: FINANCIAL_TX_TYPES.WITHDRAWAL,
        amount: "1500.00",
        runningBalance: "3500.00",
        sourceReference: "EXP-001",
      });
      await finRepo.recordTransaction(tx2);
      await finRepo.updateBalance(targetId, Money.fromDecimal("3500.00"));

      // 3. Verify updated balance
      const updatedAccount = await getFinAccountUseCase.execute(targetId);
      expect(updatedAccount.currentBalance).toBe("3500.00");

      // 4. Verify transaction list
      const txList = await listTransactionsUseCase.execute(targetId, {
        page: 1,
        limit: 10,
      });
      expect(txList.total).toBe(2);
      expect(txList.data).toHaveLength(2);
      // Ordered by createdAt desc
      expect(txList.data[0]!.transactionType).toBe(
        FINANCIAL_TX_TYPES.WITHDRAWAL,
      );
      expect(txList.data[0]!.runningBalance).toBe("3500.00");
      expect(txList.data[1]!.transactionType).toBe(FINANCIAL_TX_TYPES.DEPOSIT);
      expect(txList.data[1]!.runningBalance).toBe("5000.00");
    });
  });
});
