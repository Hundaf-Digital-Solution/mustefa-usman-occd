import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../src/app/app.js";
import { FinanceController } from "../src/modules/finance/presentation/finance.controller.js";
import { AppRequest } from "../src/shared/types/index.js";
import {
  SYSTEM_ROLES,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_SOURCE_MODULES,
} from "@occd/config";

describe("Milestone 6 Slice 11: Finance Presentation Layer & REST Endpoints", () => {
  const app = createApp();

  const testBranchId = randomUUID();
  const testUserId = randomUUID();
  const testJournalId = randomUUID();
  const testExpenseId = randomUUID();

  describe("1. Route Protection & Unauthenticated Guards", () => {
    it("GET /api/v1/finance/accounts should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/finance/accounts");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("AUTHENTICATION_ERROR");
    });

    it("POST /api/v1/finance/accounts should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/finance/accounts").send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/finance/journals should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/finance/journals");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/journals should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/finance/journals").send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/journals/:id/reverse should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post(`/api/v1/finance/journals/${testJournalId}/reverse`)
        .send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/finance/fiscal-years should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/finance/fiscal-years");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/fiscal-years should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/finance/fiscal-years")
        .send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/periods/:id/close should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post(`/api/v1/finance/periods/${randomUUID()}/close`)
        .send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/finance/financial-accounts should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/finance/financial-accounts");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/financial-accounts should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/finance/financial-accounts")
        .send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/finance/expenses should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/finance/expenses");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/expenses should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/finance/expenses").send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/expenses/:id/approve should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post(`/api/v1/finance/expenses/${testExpenseId}/approve`)
        .send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/transfers should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/finance/transfers").send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/finance/transfers should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/finance/transfers");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/finance/reconciliations should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/finance/reconciliations")
        .send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/finance/reports/trial-balance should return 401 when unauthenticated", async () => {
      const res = await request(app).get(
        "/api/v1/finance/reports/trial-balance",
      );
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe("2. FinanceController Unit & Isolation Logic", () => {
    const mockAccountRepo = {
      findById: vi.fn(),
      findByCode: vi.fn(),
      list: vi.fn(),
      save: vi.fn(),
      updateBalance: vi.fn(),
    };
    const mockCreateAccountUseCase = { execute: vi.fn() };
    const mockListAccountsUseCase = { execute: vi.fn() };
    const mockJournalRepo = { findById: vi.fn(), list: vi.fn(), save: vi.fn() };
    const mockPostJournalEntryUseCase = { execute: vi.fn() };
    const mockReverseJournalEntryUseCase = { execute: vi.fn() };
    const mockGetTrialBalanceUseCase = { execute: vi.fn() };
    const mockCreateFiscalYearUseCase = { execute: vi.fn() };
    const mockListFiscalYearsUseCase = { execute: vi.fn() };
    const mockGetFiscalYearUseCase = { execute: vi.fn() };
    const mockCloseAccountingPeriodUseCase = { execute: vi.fn() };
    const mockLockAccountingPeriodUseCase = { execute: vi.fn() };
    const mockReopenAccountingPeriodUseCase = { execute: vi.fn() };
    const mockCreateFinancialAccountUseCase = { execute: vi.fn() };
    const mockListFinancialAccountsUseCase = { execute: vi.fn() };
    const mockGetFinancialAccountUseCase = { execute: vi.fn() };
    const mockListFinancialAccountTransactionsUseCase = { execute: vi.fn() };
    const mockCreateExpenseUseCase = { execute: vi.fn() };
    const mockApproveExpenseUseCase = { execute: vi.fn() };
    const mockRejectExpenseUseCase = { execute: vi.fn() };
    const mockListExpensesUseCase = { execute: vi.fn() };
    const mockGetExpenseUseCase = { execute: vi.fn() };
    const mockTransferFundsUseCase = { execute: vi.fn() };
    const mockListTransfersUseCase = { execute: vi.fn() };
    const mockSubmitReconciliationUseCase = { execute: vi.fn() };
    const mockListReconciliationsUseCase = { execute: vi.fn() };
    const mockGetReconciliationUseCase = { execute: vi.fn() };

    const controller = new FinanceController(
      mockAccountRepo as any,
      mockCreateAccountUseCase as any,
      mockListAccountsUseCase as any,
      mockJournalRepo as any,
      mockPostJournalEntryUseCase as any,
      mockReverseJournalEntryUseCase as any,
      mockGetTrialBalanceUseCase as any,
      mockCreateFiscalYearUseCase as any,
      mockListFiscalYearsUseCase as any,
      mockGetFiscalYearUseCase as any,
      mockCloseAccountingPeriodUseCase as any,
      mockLockAccountingPeriodUseCase as any,
      mockReopenAccountingPeriodUseCase as any,
      mockCreateFinancialAccountUseCase as any,
      mockListFinancialAccountsUseCase as any,
      mockGetFinancialAccountUseCase as any,
      mockListFinancialAccountTransactionsUseCase as any,
      mockCreateExpenseUseCase as any,
      mockApproveExpenseUseCase as any,
      mockRejectExpenseUseCase as any,
      mockListExpensesUseCase as any,
      mockGetExpenseUseCase as any,
      mockTransferFundsUseCase as any,
      mockListTransfersUseCase as any,
      mockSubmitReconciliationUseCase as any,
      mockListReconciliationsUseCase as any,
      mockGetReconciliationUseCase as any,
    );

    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("should successfully handle createAccount request", async () => {
      const mockResult = {
        id: randomUUID(),
        code: "1010",
        name: "Cash",
        category: ACCOUNT_CATEGORIES.ASSET,
      };
      mockCreateAccountUseCase.execute.mockResolvedValueOnce(mockResult);

      const req = {
        body: {
          code: "1010",
          name: "Cash",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        },
        user: { id: testUserId, role: SYSTEM_ROLES.SUPER_ADMIN },
      } as unknown as AppRequest;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as any;
      const next = vi.fn();

      await controller.createAccount(req, res, next);

      expect(mockCreateAccountUseCase.execute).toHaveBeenCalledWith({
        ...req.body,
        isActive: true,
      });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockResult,
      });
    });

    it("should successfully handle postJournal request", async () => {
      const mockResult = {
        id: randomUUID(),
        entryNumber: "JRN-001",
        totalDebit: "500.00",
        totalCredit: "500.00",
      };
      mockPostJournalEntryUseCase.execute.mockResolvedValueOnce(mockResult);

      const req = {
        body: {
          entryDate: "2026-03-15",
          sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
          sourceReference: "VOUCHER-99",
          narration: "Adjustment entry",
          lines: [
            {
              accountId: randomUUID(),
              debitAmount: "500.00",
              creditAmount: "0.00",
            },
            {
              accountId: randomUUID(),
              debitAmount: "0.00",
              creditAmount: "500.00",
            },
          ],
        },
        user: { id: testUserId, role: SYSTEM_ROLES.FINANCE },
      } as unknown as AppRequest;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as any;
      const next = vi.fn();

      await controller.postJournal(req, res, next);

      expect(mockPostJournalEntryUseCase.execute).toHaveBeenCalledWith(
        req.body,
        testUserId,
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockResult,
      });
    });

    it("should successfully handle reverseJournal request", async () => {
      const mockResult = {
        id: randomUUID(),
        status: "POSTED",
        narration: "Reversal entry",
      };
      mockReverseJournalEntryUseCase.execute.mockResolvedValueOnce(mockResult);

      const req = {
        params: { id: testJournalId },
        body: { reason: "Correction of erroneous journal entry" },
        user: { id: testUserId, role: SYSTEM_ROLES.FINANCE },
      } as unknown as AppRequest;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as any;
      const next = vi.fn();

      await controller.reverseJournal(req, res, next);

      expect(mockReverseJournalEntryUseCase.execute).toHaveBeenCalledWith(
        testJournalId,
        { reason: "Correction of erroneous journal entry" },
        testUserId,
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should successfully handle createExpense request", async () => {
      const mockResult = {
        id: randomUUID(),
        expenseNumber: "EXP-001",
        amount: "1200.00",
        status: "PENDING",
      };
      mockCreateExpenseUseCase.execute.mockResolvedValueOnce(mockResult);

      const req = {
        body: {
          branchId: testBranchId,
          categoryAccountId: randomUUID(),
          financialAccountId: randomUUID(),
          amount: "1200.00",
          payee: "Total Energies",
          description: "Fuel refill",
        },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.BRANCH_ADMIN,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as any;
      const next = vi.fn();

      await controller.createExpense(req, res, next);

      expect(mockCreateExpenseUseCase.execute).toHaveBeenCalledWith(
        req.body,
        testUserId,
        undefined,
        { branchId: testBranchId, role: SYSTEM_ROLES.BRANCH_ADMIN },
      );
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it("should successfully handle transferFunds request", async () => {
      const mockResult = {
        id: randomUUID(),
        transferNumber: "TRF-0001",
        amount: "5000.00",
        status: "COMPLETED",
      };
      mockTransferFundsUseCase.execute.mockResolvedValueOnce(mockResult);

      const req = {
        body: {
          sourceAccountId: randomUUID(),
          destinationAccountId: randomUUID(),
          amount: "5000.00",
          transferDate: "2026-03-20",
        },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.FINANCE,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as any;
      const next = vi.fn();

      await controller.createTransfer(req, res, next);

      expect(mockTransferFundsUseCase.execute).toHaveBeenCalledWith(
        req.body,
        testUserId,
        undefined,
        { branchId: testBranchId, role: SYSTEM_ROLES.FINANCE },
      );
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it("should successfully handle getTrialBalance request", async () => {
      const mockResult = {
        asOfDate: "2026-03-31",
        isBalanced: true,
        rows: [],
        totalDebit: "0.00",
        totalCredit: "0.00",
      };
      mockGetTrialBalanceUseCase.execute.mockResolvedValueOnce(mockResult);

      const req = {
        query: { asOfDate: "2026-03-31", branchId: testBranchId },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.FINANCE,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as any;
      const next = vi.fn();

      await controller.getTrialBalance(req, res, next);

      expect(mockGetTrialBalanceUseCase.execute).toHaveBeenCalledWith(
        {
          asOfDate: "2026-03-31",
          branchId: testBranchId,
        },
        undefined,
        { branchId: testBranchId, role: SYSTEM_ROLES.FINANCE },
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockResult,
      });
    });
  });
});
