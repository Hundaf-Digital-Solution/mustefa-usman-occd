import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../src/app/app.js";
import { InventoryController } from "../src/modules/inventory/presentation/inventory.controller.js";
import { AppRequest } from "../src/shared/types/index.js";
import { SYSTEM_ROLES } from "@occd/config";
import {
  NotFoundError,
  AuthorizationError,
} from "../src/shared/errors/app-error.js";

describe("Milestone 3 — Slice 6: Inventory Presentation Layer", () => {
  const app = createApp();

  const testBranchId = randomUUID();
  const otherBranchId = randomUUID();
  const testVariantId = randomUUID();
  const testUserId = randomUUID();

  // ============================================================
  // 1. HTTP Route Mounting & Unauthenticated Protection
  // ============================================================
  describe("1. Route Protection & Mounting", () => {
    it("GET /api/v1/inventory/balances should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/inventory/balances");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("AUTHENTICATION_ERROR");
    });

    it("GET /api/v1/inventory/balances/:variantId should return 401 when unauthenticated", async () => {
      const res = await request(app).get(
        `/api/v1/inventory/balances/${testVariantId}`,
      );
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/inventory/adjustments should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/adjustments")
        .send({
          branchId: testBranchId,
          variantId: testVariantId,
          adjustmentType: "ADJUSTMENT_ADD",
          units: 10,
          reason: "Recount",
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/inventory/receipts should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/receipts")
        .send({
          branchId: testBranchId,
          items: [{ variantId: testVariantId, units: 100 }],
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/inventory/transfers should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/transfers")
        .send({
          sourceBranchId: testBranchId,
          destinationBranchId: otherBranchId,
          items: [{ variantId: testVariantId, units: 50 }],
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/inventory/movements should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/inventory/movements");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/inventory/opening-balance should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/opening-balance")
        .send({
          branchId: testBranchId,
          items: [{ variantId: testVariantId, units: 100 }],
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/inventory/opening-balances alias should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/opening-balances")
        .send({
          branchId: testBranchId,
          items: [{ variantId: testVariantId, units: 100 }],
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ============================================================
  // 2. Controller Direct Orchestration & Scoping
  // ============================================================
  describe("2. Controller Orchestration & Authorization Guards", () => {
    const mockGetBalances = { execute: vi.fn() };
    const mockRecordAdjustment = { execute: vi.fn() };
    const mockReceiveStock = { execute: vi.fn() };
    const mockTransferStock = { execute: vi.fn() };
    const mockListMovements = { execute: vi.fn() };
    const mockInitializeOpening = { execute: vi.fn() };

    const controller = new InventoryController(
      mockGetBalances as any,
      mockRecordAdjustment as any,
      mockReceiveStock as any,
      mockTransferStock as any,
      mockListMovements as any,
      mockInitializeOpening as any,
    );

    const createMockRes = () => {
      const res: any = {};
      res.status = vi.fn().mockReturnValue(res);
      res.json = vi.fn().mockReturnValue(res);
      return res;
    };

    it("listBalances should succeed for SUPER_ADMIN with branchId in query", async () => {
      const mockResult = {
        items: [
          {
            id: randomUUID(),
            branchId: testBranchId,
            variantId: testVariantId,
            quantityOnHand: 48,
            quantityReserved: 0,
            availableQuantity: 48,
            crates: 2,
            looseUnits: 0,
            displayQuantity: "2 crates, 0 units",
            updatedAt: new Date(),
          },
        ],
        total: 1,
        page: 1,
        limit: 50,
        totalPages: 1,
      };
      mockGetBalances.execute.mockResolvedValue(mockResult);

      const req = {
        query: { branchId: testBranchId },
        user: {
          userId: testUserId,
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.SUPER_ADMIN,
            branchId: null,
          },
        },
        correlationId: "corr-1",
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.listBalances(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockResult.items,
          meta: expect.objectContaining({
            correlationId: "corr-1",
            pagination: { total: 1, page: 1, limit: 50, totalPages: 1 },
          }),
        }),
      );
      expect(mockGetBalances.execute).toHaveBeenCalledWith(
        expect.objectContaining({ branchId: testBranchId }),
      );
    });

    it("listBalances should automatically bind to BRANCH_ADMIN assigned branch", async () => {
      mockGetBalances.execute.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
      });

      const req = {
        query: {}, // no branchId provided in query
        user: {
          userId: testUserId,
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.listBalances(req, res, next);

      expect(mockGetBalances.execute).toHaveBeenCalledWith(
        expect.objectContaining({ branchId: testBranchId }),
      );
    });

    it("listBalances should reject BRANCH_ADMIN accessing a different branch with AuthorizationError", async () => {
      const req = {
        query: { branchId: otherBranchId },
        user: {
          userId: testUserId,
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.listBalances(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(AuthorizationError));
    });

    it("getBalanceByVariant should return single balance DTO", async () => {
      const balanceDto = {
        id: randomUUID(),
        branchId: testBranchId,
        variantId: testVariantId,
        quantityOnHand: 24,
        quantityReserved: 0,
        availableQuantity: 24,
        crates: 1,
        looseUnits: 0,
        displayQuantity: "1 crates, 0 units",
        updatedAt: new Date(),
      };
      mockGetBalances.execute.mockResolvedValue({
        items: [balanceDto],
        total: 1,
        page: 1,
        limit: 1,
        totalPages: 1,
      });

      const req = {
        params: { variantId: testVariantId },
        query: { branchId: testBranchId },
        user: {
          userId: testUserId,
          resolved: { id: testUserId, role: SYSTEM_ROLES.SUPER_ADMIN },
        },
        correlationId: "corr-2",
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.getBalanceByVariant(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: balanceDto,
        }),
      );
    });

    it("getBalanceByVariant should throw NotFoundError when variant balance is absent", async () => {
      mockGetBalances.execute.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 1,
        totalPages: 0,
      });

      const req = {
        params: { variantId: testVariantId },
        query: { branchId: testBranchId },
        user: {
          userId: testUserId,
          resolved: { id: testUserId, role: SYSTEM_ROLES.SUPER_ADMIN },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.getBalanceByVariant(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(NotFoundError));
    });

    it("recordStockAdjustment should validate schema and return 201", async () => {
      const mockResult = {
        balance: { id: randomUUID(), quantityOnHand: 50 },
        movement: {
          id: randomUUID(),
          movementType: "ADJUSTMENT_ADD",
          quantityDelta: 50,
        },
      };
      mockRecordAdjustment.execute.mockResolvedValue(mockResult);

      const req = {
        body: {
          branchId: testBranchId,
          variantId: testVariantId,
          adjustmentType: "ADJUSTMENT_ADD",
          units: 50,
          reason: "Physical audit recount",
        },
        user: {
          userId: testUserId,
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
        correlationId: "corr-3",
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.recordStockAdjustment(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockResult,
          message: "Stock adjustment recorded successfully",
        }),
      );
      expect(mockRecordAdjustment.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          performedByUserId: testUserId,
          branchId: testBranchId,
        }),
      );
    });

    it("receiveStock should validate schema and return 201", async () => {
      const mockResult = {
        receiptReference: "REC-12345",
        branchId: testBranchId,
        itemsCount: 1,
        totalUnitsReceived: 120,
        movements: [],
        updatedBalances: [],
      };
      mockReceiveStock.execute.mockResolvedValue(mockResult);

      const req = {
        body: {
          branchId: testBranchId,
          supplierReference: "SUP-9988",
          items: [{ variantId: testVariantId, crates: 5 }],
        },
        user: {
          userId: testUserId,
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.receiveStock(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockResult,
        }),
      );
    });

    it("transferStock should validate schema and return 201", async () => {
      const mockResult = {
        transferId: randomUUID(),
        sourceBranchId: testBranchId,
        destinationBranchId: otherBranchId,
        itemsCount: 1,
        totalUnitsTransferred: 48,
        sourceMovements: [],
        destinationMovements: [],
        createdAt: new Date(),
      };
      mockTransferStock.execute.mockResolvedValue(mockResult);

      const req = {
        body: {
          sourceBranchId: testBranchId,
          destinationBranchId: otherBranchId,
          items: [{ variantId: testVariantId, crates: 2 }],
        },
        user: {
          userId: testUserId,
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.transferStock(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockResult,
        }),
      );
    });

    it("listMovements should return paginated movements with branch scoping", async () => {
      const mockResult = {
        items: [
          {
            id: randomUUID(),
            movementType: "PURCHASE_RECEIPT",
            quantityDelta: 120,
            destinationBranchId: testBranchId,
          },
        ],
        total: 1,
        page: 1,
        limit: 50,
        totalPages: 1,
      };
      mockListMovements.execute.mockResolvedValue(mockResult);

      const req = {
        query: { page: "1", limit: "20" },
        user: {
          userId: testUserId,
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.listMovements(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(mockListMovements.execute).toHaveBeenCalledWith(
        expect.objectContaining({ branchId: testBranchId, page: 1, limit: 20 }),
      );
    });

    it("initializeOpeningBalance should validate schema and return 201", async () => {
      const mockResult = {
        branchId: testBranchId,
        itemsCount: 1,
        balances: [],
        movements: [],
      };
      mockInitializeOpening.execute.mockResolvedValue(mockResult);

      const req = {
        body: {
          branchId: testBranchId,
          items: [{ variantId: testVariantId, crates: 10 }],
        },
        user: {
          userId: testUserId,
          resolved: { id: testUserId, role: SYSTEM_ROLES.SUPER_ADMIN },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.initializeOpeningBalance(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockResult,
        }),
      );
    });
  });
});
