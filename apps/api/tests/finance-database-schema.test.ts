import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  closeDatabaseConnections,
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
  financialAccountsTable,
  financialAccountTransactionsTable,
  paymentAllocationsTable,
  expensesTable,
  financialTransfersTable,
  bankReconciliationsTable,
  salesTable,
  paymentsTable,
  customersTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq } from "drizzle-orm";
import {
  SYSTEM_ROLES,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_STATUS,
  JOURNAL_SOURCE_MODULES,
  FISCAL_CALENDAR_TYPES,
  PERIOD_STATUS,
  FINANCIAL_ACCOUNT_TYPES,
  FINANCIAL_TX_TYPES,
  EXPENSE_STATUS,
  SALES_CHANNELS,
  PAYMENT_METHODS,
} from "@occd/config";

describe("Milestone 6: Finance Database Schema & Constraints Integration Tests", () => {
  let isDbOnline = false;

  // Cleanup tracking
  let testBranchId: string;
  let testUserId: string;
  let testCustomerId: string;
  let testSaleId: string;
  let testPaymentId: string;
  let testFiscalYearId: string;
  let testPeriodId: string;
  let testAccountId1: string;
  let testAccountId2: string;
  let testJournalEntryId: string;
  let testFinancialAccountId1: string;
  let testFinancialAccountId2: string;
  let testExpenseId: string;
  let testTransferId: string;
  let testReconciliationId: string;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn("Database offline. Skipping integration tests.");
      return;
    }

    const uniqueSuffix =
      Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000);

    // Seed test branch
    const [branch] = await db
      .insert(branchesTable)
      .values({
        code: `FN_${uniqueSuffix}`,
        name: `Finance Test Branch ${uniqueSuffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Test Depot Street",
      })
      .returning();
    testBranchId = branch!.id;

    // Seed test user
    const [user] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `fin_usr_${uniqueSuffix}`,
        passwordHash: "dummyhash",
        fullName: "Finance Admin Tester",
        role: SYSTEM_ROLES.FINANCE,
      })
      .returning();
    testUserId = user!.id;

    // Seed test customer
    const [customer] = await db
      .insert(customersTable)
      .values({
        branchId: testBranchId,
        name: "Test Customer Ledger",
        phone: "+251911999888",
      })
      .returning();
    testCustomerId = customer!.id;

    // Seed test sale
    const [sale] = await db
      .insert(salesTable)
      .values({
        saleNumber: `SAL-TEST-${Date.now()}`,
        branchId: testBranchId,
        channel: SALES_CHANNELS.BRANCH_COUNTER,
        soldByUserId: testUserId,
        customerId: testCustomerId,
        totalAmount: "1000.00",
        netAmount: "1000.00",
        outstandingAmount: "1000.00",
      })
      .returning();
    testSaleId = sale!.id;

    // Seed test payment
    const [payment] = await db
      .insert(paymentsTable)
      .values({
        paymentNumber: `PAY-TEST-${Date.now()}`,
        branchId: testBranchId,
        customerId: testCustomerId,
        receivedByUserId: testUserId,
        amount: "1000.00",
        paymentMethod: PAYMENT_METHODS.CASH,
      })
      .returning();
    testPaymentId = payment!.id;
  });

  afterAll(async () => {
    if (isDbOnline) {
      try {
        if (testReconciliationId) {
          await db
            .delete(bankReconciliationsTable)
            .where(eq(bankReconciliationsTable.id, testReconciliationId));
        }
        if (testTransferId) {
          await db
            .delete(financialTransfersTable)
            .where(eq(financialTransfersTable.id, testTransferId));
        }
        if (testExpenseId) {
          await db
            .delete(expensesTable)
            .where(eq(expensesTable.id, testExpenseId));
        }
        if (testPaymentId) {
          await db
            .delete(paymentAllocationsTable)
            .where(eq(paymentAllocationsTable.paymentId, testPaymentId));
        }
        await db.delete(financialAccountTransactionsTable);
        if (testFinancialAccountId1) {
          await db
            .delete(financialAccountsTable)
            .where(eq(financialAccountsTable.id, testFinancialAccountId1));
        }
        if (testFinancialAccountId2) {
          await db
            .delete(financialAccountsTable)
            .where(eq(financialAccountsTable.id, testFinancialAccountId2));
        }
        if (testJournalEntryId) {
          await db
            .delete(journalLinesTable)
            .where(eq(journalLinesTable.journalEntryId, testJournalEntryId));
          await db
            .delete(journalEntriesTable)
            .where(eq(journalEntriesTable.id, testJournalEntryId));
        }
        if (testAccountId1) {
          await db
            .delete(chartOfAccountsTable)
            .where(eq(chartOfAccountsTable.id, testAccountId1));
        }
        if (testAccountId2) {
          await db
            .delete(chartOfAccountsTable)
            .where(eq(chartOfAccountsTable.id, testAccountId2));
        }
        if (testPeriodId) {
          await db
            .delete(accountingPeriodsTable)
            .where(eq(accountingPeriodsTable.id, testPeriodId));
        }
        if (testFiscalYearId) {
          await db
            .delete(fiscalYearsTable)
            .where(eq(fiscalYearsTable.id, testFiscalYearId));
        }
        if (testPaymentId) {
          await db
            .delete(paymentsTable)
            .where(eq(paymentsTable.id, testPaymentId));
        }
        if (testSaleId) {
          await db.delete(salesTable).where(eq(salesTable.id, testSaleId));
        }
        if (testCustomerId) {
          await db
            .delete(customersTable)
            .where(eq(customersTable.id, testCustomerId));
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
        console.error("Cleanup error in finance-database-schema test:", err);
      }
    }
    await closeDatabaseConnections();
  });

  describe("Fiscal Calendar & Accounting Periods", () => {
    it("should insert a fiscal year and an accounting period successfully", async () => {
      if (!isDbOnline) return;

      const [fy] = await db
        .insert(fiscalYearsTable)
        .values({
          name: `FY ${Date.now()}`,
          calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
          startDate: "2026-01-01",
          endDate: "2026-12-31",
          status: PERIOD_STATUS.OPEN,
        })
        .returning();
      expect(fy).toBeDefined();
      testFiscalYearId = fy!.id;

      const [period] = await db
        .insert(accountingPeriodsTable)
        .values({
          fiscalYearId: testFiscalYearId,
          periodNumber: 1,
          name: "January 2026",
          startDate: "2026-01-01",
          endDate: "2026-01-31",
          status: PERIOD_STATUS.OPEN,
        })
        .returning();
      expect(period).toBeDefined();
      expect(period!.periodNumber).toBe(1);
      testPeriodId = period!.id;
    });

    it("should reject duplicate period numbers for the same fiscal year", async () => {
      if (!isDbOnline) return;

      await expect(
        db.insert(accountingPeriodsTable).values({
          fiscalYearId: testFiscalYearId,
          periodNumber: 1, // Duplicate period 1
          name: "Duplicate Period",
          startDate: "2026-01-01",
          endDate: "2026-01-31",
        }),
      ).rejects.toThrow();
    });
  });

  describe("Chart of Accounts & Double-Entry Journal Lines", () => {
    it("should insert COA accounts and enforce unique account codes", async () => {
      if (!isDbOnline) return;

      const code1 = `99${Date.now().toString().slice(-4)}`;
      const code2 = `98${Date.now().toString().slice(-4)}`;

      const [acct1] = await db
        .insert(chartOfAccountsTable)
        .values({
          code: code1,
          name: "Test Cash Asset Account",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        })
        .returning();
      testAccountId1 = acct1!.id;

      const [acct2] = await db
        .insert(chartOfAccountsTable)
        .values({
          code: code2,
          name: "Test Revenue Account",
          category: ACCOUNT_CATEGORIES.REVENUE,
          normalBalance: NORMAL_BALANCES.CREDIT,
        })
        .returning();
      testAccountId2 = acct2!.id;

      expect(acct1!.code).toBe(code1);
      expect(acct2!.code).toBe(code2);

      // Duplicate code should throw
      await expect(
        db.insert(chartOfAccountsTable).values({
          code: code1,
          name: "Duplicate Code Account",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        }),
      ).rejects.toThrow();
    });

    it("should insert journal entries and balanced journal lines", async () => {
      if (!isDbOnline) return;

      const [entry] = await db
        .insert(journalEntriesTable)
        .values({
          entryNumber: `JRN-TEST-${Date.now()}`,
          branchId: testBranchId,
          periodId: testPeriodId,
          entryDate: "2026-01-15",
          status: JOURNAL_STATUS.POSTED,
          sourceModule: JOURNAL_SOURCE_MODULES.SALES,
          sourceReference: "SAL-TEST-001",
          narration: "Test journal entry",
          createdByUserId: testUserId,
        })
        .returning();
      testJournalEntryId = entry!.id;

      const lines = await db
        .insert(journalLinesTable)
        .values([
          {
            journalEntryId: testJournalEntryId,
            accountId: testAccountId1,
            lineNumber: 1,
            debitAmount: "5000.00",
            creditAmount: "0.00",
            branchId: testBranchId,
            customerId: testCustomerId,
            memo: "Debit Cash",
          },
          {
            journalEntryId: testJournalEntryId,
            accountId: testAccountId2,
            lineNumber: 2,
            debitAmount: "0.00",
            creditAmount: "5000.00",
            branchId: testBranchId,
            customerId: testCustomerId,
            memo: "Credit Revenue",
          },
        ])
        .returning();

      expect(lines.length).toBe(2);
      expect(lines[0]?.debitAmount).toBe("5000.00");
      expect(lines[1]?.creditAmount).toBe("5000.00");
    });

    it("should enforce CHECK constraints on journal_lines (non-negative and XOR debit/credit)", async () => {
      if (!isDbOnline) return;

      // Negative amount rejected
      await expect(
        db.insert(journalLinesTable).values({
          journalEntryId: testJournalEntryId,
          accountId: testAccountId1,
          lineNumber: 3,
          debitAmount: "-100.00",
          creditAmount: "0.00",
        }),
      ).rejects.toThrow();

      // Simultaneous positive debit AND credit rejected
      await expect(
        db.insert(journalLinesTable).values({
          journalEntryId: testJournalEntryId,
          accountId: testAccountId1,
          lineNumber: 4,
          debitAmount: "100.00",
          creditAmount: "100.00",
        }),
      ).rejects.toThrow();
    });
  });

  describe("Financial Accounts & Ledger Transactions", () => {
    it("should create financial accounts and record transaction entries", async () => {
      if (!isDbOnline) return;

      const [fa1] = await db
        .insert(financialAccountsTable)
        .values({
          branchId: testBranchId,
          accountType: FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER,
          name: "Test Branch Cash Drawer",
          glAccountId: testAccountId1,
          currentBalance: "5000.00",
        })
        .returning();
      testFinancialAccountId1 = fa1!.id;

      const [fa2] = await db
        .insert(financialAccountsTable)
        .values({
          branchId: testBranchId,
          accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
          name: "Test Branch Operating Bank",
          institutionName: "Commercial Bank of Ethiopia",
          accountIdentifier: "1000998877",
          glAccountId: testAccountId1,
          currentBalance: "0.00",
        })
        .returning();
      testFinancialAccountId2 = fa2!.id;

      const [tx] = await db
        .insert(financialAccountTransactionsTable)
        .values({
          financialAccountId: testFinancialAccountId1,
          journalEntryId: testJournalEntryId,
          transactionType: FINANCIAL_TX_TYPES.DEPOSIT,
          amount: "5000.00",
          runningBalance: "5000.00",
          sourceReference: "SAL-TEST-001",
        })
        .returning();

      expect(tx).toBeDefined();
      expect(tx!.runningBalance).toBe("5000.00");
    });
  });

  describe("Payment Allocations, Expenses & Transfers", () => {
    it("should record payment allocation and enforce positive allocation amount", async () => {
      if (!isDbOnline) return;

      const [alloc] = await db
        .insert(paymentAllocationsTable)
        .values({
          paymentId: testPaymentId,
          saleId: testSaleId,
          allocatedAmount: "1000.00",
        })
        .returning();

      expect(alloc).toBeDefined();
      expect(alloc!.allocatedAmount).toBe("1000.00");

      // Reject non-positive allocation
      await expect(
        db.insert(paymentAllocationsTable).values({
          paymentId: testPaymentId,
          saleId: testSaleId,
          allocatedAmount: "0.00",
        }),
      ).rejects.toThrow();
    });

    it("should insert operating expenses and inter-account transfers", async () => {
      if (!isDbOnline) return;

      const [exp] = await db
        .insert(expensesTable)
        .values({
          expenseNumber: `EXP-TEST-${Date.now()}`,
          branchId: testBranchId,
          categoryAccountId: testAccountId2,
          financialAccountId: testFinancialAccountId1,
          amount: "450.00",
          payee: "Test Vendor",
          description: "Office supplies test",
          status: EXPENSE_STATUS.PENDING,
          createdByUserId: testUserId,
        })
        .returning();
      testExpenseId = exp!.id;
      expect(exp).toBeDefined();

      const [transfer] = await db
        .insert(financialTransfersTable)
        .values({
          transferNumber: `TRF-TEST-${Date.now()}`,
          sourceAccountId: testFinancialAccountId1,
          destinationAccountId: testFinancialAccountId2,
          amount: "2000.00",
          transferDate: "2026-01-16",
          journalEntryId: testJournalEntryId,
          performedByUserId: testUserId,
        })
        .returning();
      testTransferId = transfer!.id;
      expect(transfer).toBeDefined();
      expect(transfer!.amount).toBe("2000.00");
    });

    it("should insert bank reconciliations record", async () => {
      if (!isDbOnline) return;

      const [recon] = await db
        .insert(bankReconciliationsTable)
        .values({
          financialAccountId: testFinancialAccountId2,
          periodId: testPeriodId,
          statementDate: "2026-01-31",
          statementEndingBalance: "2000.00",
          glEndingBalance: "2000.00",
          difference: "0.00",
        })
        .returning();
      testReconciliationId = recon!.id;
      expect(recon).toBeDefined();
      expect(recon!.difference).toBe("0.00");
    });
  });
});
