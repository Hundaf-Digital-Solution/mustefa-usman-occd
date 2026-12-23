import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../src/app/app.js";
import { SalesController } from "../src/modules/sales/presentation/sales.controller.js";
import { AppRequest } from "../src/shared/types/index.js";
import { SYSTEM_ROLES, PAYMENT_METHODS } from "@occd/config";
import { AuthorizationError } from "../src/shared/errors/app-error.js";

describe("Milestone 5 — Slice 6 & 7: Sales Presentation Layer & HTTP Endpoints", () => {
  const app = createApp();

  const testBranchId = randomUUID();
  const otherBranchId = randomUUID();
  const testCustomerId = randomUUID();
  const testSaleId = randomUUID();
  const testUserId = randomUUID();

  describe("1. Route Protection & Unauthenticated Guards", () => {
    it("GET /api/v1/customers should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/customers");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("AUTHENTICATION_ERROR");
    });

    it("POST /api/v1/customers should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/customers").send({
        branchId: testBranchId,
        name: "Test Customer",
        phone: "+251911223344",
      });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/customers/:id should return 401 when unauthenticated", async () => {
      const res = await request(app).get(`/api/v1/customers/${testCustomerId}`);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/sales/route should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/sales/route").send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/sales/counter should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/sales/counter").send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/sales should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/sales");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/payments should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/payments").send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/payments should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/payments");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe("2. SalesController Unit & Isolation Logic", () => {
    const mockCreateCustomerUseCase = { execute: vi.fn() };
    const mockUpdateCustomerUseCase = { execute: vi.fn() };
    const mockGetCustomerUseCase = { execute: vi.fn() };
    const mockListCustomersUseCase = { execute: vi.fn() };
    const mockProcessRouteSaleUseCase = { execute: vi.fn() };
    const mockProcessCounterSaleUseCase = { execute: vi.fn() };
    const mockRecordPaymentUseCase = { execute: vi.fn() };
    const mockGetSaleUseCase = { execute: vi.fn() };
    const mockListSalesUseCase = { execute: vi.fn() };
    const mockListPaymentsUseCase = { execute: vi.fn() };

    const controller = new SalesController(
      mockCreateCustomerUseCase as any,
      mockUpdateCustomerUseCase as any,
      mockGetCustomerUseCase as any,
      mockListCustomersUseCase as any,
      mockProcessRouteSaleUseCase as any,
      mockProcessCounterSaleUseCase as any,
      mockRecordPaymentUseCase as any,
      mockGetSaleUseCase as any,
      mockListSalesUseCase as any,
      mockListPaymentsUseCase as any,
    );

    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("should allow Super Admin to create customer in any branch", async () => {
      const req = {
        body: {
          branchId: otherBranchId,
          name: "Global Buyer",
          phone: "+251911998877",
          creditLimit: "50000.00",
        },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.SUPER_ADMIN,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as any;
      const next = vi.fn();

      mockCreateCustomerUseCase.execute.mockResolvedValueOnce({
        id: testCustomerId,
        name: "Global Buyer",
        branchId: otherBranchId,
      });

      await controller.createCustomer(req, res, next);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({ name: "Global Buyer" }),
        }),
      );
    });

    it("should block Branch Admin from creating customer in a different branch", async () => {
      const req = {
        body: {
          branchId: otherBranchId,
          name: "Different Branch Customer",
          phone: "+251922334455",
        },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.BRANCH_ADMIN,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
      const next = vi.fn();

      await controller.createCustomer(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(AuthorizationError));
    });

    it("should process route sale and return 201 with sale payload", async () => {
      const req = {
        body: {
          customerId: testCustomerId,
          items: [{ variantId: randomUUID(), quantity: 24 }],
          paidAmount: "720.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.DRIVER,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
      const next = vi.fn();

      mockProcessRouteSaleUseCase.execute.mockResolvedValueOnce({
        id: testSaleId,
        saleNumber: "SAL-BALE-0001",
        channel: "VEHICLE",
        totalAmount: "720.00",
        paymentStatus: "PAID",
      });

      await controller.processRouteSale(req, res, next);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({ saleNumber: "SAL-BALE-0001" }),
        }),
      );
    });

    it("should process counter sale and return 201 with sale payload", async () => {
      const req = {
        body: {
          branchId: testBranchId,
          customerId: testCustomerId,
          items: [{ variantId: randomUUID(), quantity: 48 }],
          paidAmount: "1000.00",
        },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.BRANCH_ADMIN,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
      const next = vi.fn();

      mockProcessCounterSaleUseCase.execute.mockResolvedValueOnce({
        id: testSaleId,
        saleNumber: "SAL-BALE-0002",
        channel: "BRANCH_COUNTER",
        totalAmount: "1440.00",
        paidAmount: "1000.00",
        outstandingAmount: "440.00",
        paymentStatus: "PARTIAL",
      });

      await controller.processCounterSale(req, res, next);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({ paymentStatus: "PARTIAL" }),
        }),
      );
    });

    it("should record customer payment settlement and return 201", async () => {
      const req = {
        body: {
          customerId: testCustomerId,
          amount: "440.00",
          paymentMethod: PAYMENT_METHODS.MOBILE_TRANSFER,
          transactionReference: "TXN-TB-123",
        },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.BRANCH_ADMIN,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
      const next = vi.fn();

      mockRecordPaymentUseCase.execute.mockResolvedValueOnce({
        id: randomUUID(),
        paymentNumber: "PAY-BALE-0001",
        amount: "440.00",
        paymentMethod: "MOBILE_TRANSFER",
      });

      await controller.recordPayment(req, res, next);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({ paymentNumber: "PAY-BALE-0001" }),
        }),
      );
    });

    it("should extract idempotency-key header in recordPayment and pass it to use case", async () => {
      const idempotencyKey = "test-header-key-123";
      const req = {
        headers: {
          "idempotency-key": idempotencyKey,
        },
        body: {
          customerId: testCustomerId,
          amount: "100.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        },
        user: {
          id: testUserId,
          userId: testUserId,
          role: SYSTEM_ROLES.BRANCH_ADMIN,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
      const next = vi.fn();

      mockRecordPaymentUseCase.execute.mockResolvedValueOnce({
        id: randomUUID(),
        paymentNumber: "PAY-BALE-0002",
        amount: "100.00",
        paymentMethod: "CASH",
      });

      await controller.recordPayment(req, res, next);
      expect(mockRecordPaymentUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ idempotencyKey }),
        testUserId,
        testBranchId,
        testBranchId,
        false,
      );
    });

    it("should block branch user from reading customer from another branch", async () => {
      const req = {
        params: { id: testCustomerId },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.BRANCH_ADMIN,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
      const next = vi.fn();

      mockGetCustomerUseCase.execute.mockResolvedValueOnce({
        id: testCustomerId,
        branchId: otherBranchId, // Foreign branch
        name: "Foreign Customer",
      });

      await controller.getCustomerById(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(AuthorizationError));
    });

    it("should block branch admin from creating counter sale for another branch", async () => {
      const req = {
        body: {
          branchId: otherBranchId, // Foreign branch
          customerId: testCustomerId,
          items: [{ variantId: randomUUID(), quantity: 10 }],
        },
        user: {
          id: testUserId,
          role: SYSTEM_ROLES.BRANCH_ADMIN,
          branchId: testBranchId,
        },
      } as unknown as AppRequest;

      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as any;
      const next = vi.fn();

      await controller.processCounterSale(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(AuthorizationError));
    });
  });
});
