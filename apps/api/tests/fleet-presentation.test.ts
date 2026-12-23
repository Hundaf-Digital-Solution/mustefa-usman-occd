import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../src/app/app.js";
import { FleetController } from "../src/modules/fleet/presentation/fleet.controller.js";
import { AppRequest } from "../src/shared/types/index.js";
import { SYSTEM_ROLES } from "@occd/config";
import { AuthorizationError } from "../src/shared/errors/app-error.js";

describe("Milestone 4 — Slice 6 & 7: Fleet Presentation Layer & HTTP Endpoints", () => {
  const app = createApp();

  const testBranchId = randomUUID();
  const otherBranchId = randomUUID();
  const testVehicleId = randomUUID();
  const testDriverId = randomUUID();
  const testUserId = randomUUID();

  // ============================================================
  // 1. HTTP Route Mounting & Unauthenticated Protection (Supertest)
  // ============================================================
  describe("1. Route Protection & Unauthenticated Guards", () => {
    it("GET /api/v1/fleet/vehicles should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/fleet/vehicles");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("AUTHENTICATION_ERROR");
    });

    it("POST /api/v1/fleet/vehicles should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/fleet/vehicles").send({
        branchId: testBranchId,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 200,
      });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/fleet/vehicles/:id should return 401 when unauthenticated", async () => {
      const res = await request(app).get(
        `/api/v1/fleet/vehicles/${testVehicleId}`,
      );
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("PUT /api/v1/fleet/vehicles/:id should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .put(`/api/v1/fleet/vehicles/${testVehicleId}`)
        .send({ model: "Isuzu NPR" });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/fleet/vehicles/:id/balances should return 401 when unauthenticated", async () => {
      const res = await request(app).get(
        `/api/v1/fleet/vehicles/${testVehicleId}/balances`,
      );
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/fleet/drivers should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/fleet/drivers");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/fleet/drivers/assign should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/fleet/drivers/assign").send({
        driverId: testDriverId,
        vehicleId: testVehicleId,
      });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/fleet/drivers/unassign should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/fleet/drivers/unassign")
        .send({
          vehicleId: testVehicleId,
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/fleet/loadings should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/fleet/loadings")
        .send({
          branchId: testBranchId,
          vehicleId: testVehicleId,
          driverId: testDriverId,
          items: [{ variantId: randomUUID(), crates: 5, looseUnits: 0 }],
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/fleet/loadings should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/fleet/loadings");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("POST /api/v1/fleet/returns should return 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/fleet/returns")
        .send({
          branchId: testBranchId,
          vehicleId: testVehicleId,
          driverId: testDriverId,
          items: [
            {
              variantId: randomUUID(),
              returnType: "SALEABLE",
              crates: 1,
              looseUnits: 0,
            },
          ],
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/fleet/returns should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/fleet/returns");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("GET /api/v1/fleet/my-vehicle should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/fleet/my-vehicle");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ============================================================
  // 2. Controller Direct Orchestration & Scoping
  // ============================================================
  describe("2. Controller Orchestration & Authorization Guards", () => {
    const mockRegisterVehicle = { execute: vi.fn() };
    const mockUpdateVehicle = { execute: vi.fn() };
    const mockGetVehicle = { execute: vi.fn() };
    const mockListVehicles = { execute: vi.fn() };
    const mockAssignDriver = { execute: vi.fn() };
    const mockUnassignDriver = { execute: vi.fn() };
    const mockListDrivers = { execute: vi.fn() };
    const mockRecordLoading = { execute: vi.fn() };
    const mockRecordReturn = { execute: vi.fn() };
    const mockListBalances = { execute: vi.fn() };
    const mockListLoadings = { execute: vi.fn() };
    const mockListReturns = { execute: vi.fn() };
    const mockDriverRepo = { findByUserId: vi.fn() };

    const controller = new FleetController(
      mockRegisterVehicle as any,
      mockUpdateVehicle as any,
      mockGetVehicle as any,
      mockListVehicles as any,
      mockAssignDriver as any,
      mockUnassignDriver as any,
      mockListDrivers as any,
      mockRecordLoading as any,
      mockRecordReturn as any,
      mockListBalances as any,
      mockListLoadings as any,
      mockListReturns as any,
      mockDriverRepo as any,
    );

    const createMockRes = () => {
      const res: any = {};
      res.status = vi.fn().mockReturnValue(res);
      res.json = vi.fn().mockReturnValue(res);
      return res;
    };

    // --- Vehicles ---
    it("registerVehicle should register new vehicle for SUPER_ADMIN", async () => {
      const mockCreated = {
        id: testVehicleId,
        branchId: testBranchId,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 200,
        status: "ACTIVE",
        isActive: true,
      };
      mockRegisterVehicle.execute.mockResolvedValue(mockCreated);

      const req = {
        body: {
          branchId: testBranchId,
          code: "TRK-01",
          plateNumber: "ET-3-12345",
          capacityCrates: 200,
        },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.SUPER_ADMIN,
          },
        },
        correlationId: "corr-reg",
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.registerVehicle(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockCreated,
        }),
      );
    });

    it("registerVehicle should reject when BRANCH_ADMIN attempts to register for another branch", async () => {
      const req = {
        body: {
          branchId: otherBranchId,
          code: "TRK-02",
          plateNumber: "ET-3-54321",
          capacityCrates: 200,
        },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.registerVehicle(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(AuthorizationError));
    });

    it("listVehicles should return vehicles with pagination and automatic branch scoping", async () => {
      const mockResult = {
        data: [
          {
            id: testVehicleId,
            branchId: testBranchId,
            code: "TRK-01",
            plateNumber: "ET-3-12345",
            capacityCrates: 200,
            status: "ACTIVE",
            isActive: true,
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockListVehicles.execute.mockResolvedValue(mockResult);

      const req = {
        query: { page: "1", limit: "20" },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
        correlationId: "corr-vlist",
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.listVehicles(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockResult.data,
          meta: expect.objectContaining({
            pagination: mockResult.meta,
          }),
        }),
      );
      expect(mockListVehicles.execute).toHaveBeenCalledWith(
        expect.objectContaining({ branchId: testBranchId }),
      );
    });

    it("getVehicle should return 403 if BRANCH_ADMIN accesses vehicle from another branch", async () => {
      mockGetVehicle.execute.mockResolvedValue({
        id: testVehicleId,
        branchId: otherBranchId,
        code: "TRK-OTHER",
      });

      const req = {
        params: { id: testVehicleId },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.getVehicle(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(AuthorizationError));
    });

    it("getVehicleBalances should return mobile stock balances", async () => {
      mockGetVehicle.execute.mockResolvedValue({
        id: testVehicleId,
        branchId: testBranchId,
      });
      const mockBalances = [
        {
          vehicleId: testVehicleId,
          variantId: randomUUID(),
          quantityOnHand: 48,
          crates: 2,
          looseUnits: 0,
          displayQuantity: "2 crates, 0 units",
        },
      ];
      mockListBalances.execute.mockResolvedValue(mockBalances);

      const req = {
        params: { id: testVehicleId },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.getVehicleBalances(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockBalances,
        }),
      );
    });

    // --- Drivers ---
    it("listDrivers should return drivers list with vehicle info", async () => {
      const mockResult = {
        data: [
          {
            id: testDriverId,
            userId: testUserId,
            branchId: testBranchId,
            fullName: "Abebe Driver",
            licenseNumber: "DL-12345",
            assignedVehicleId: testVehicleId,
            isActive: true,
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockListDrivers.execute.mockResolvedValue(mockResult);

      const req = {
        query: { hasVehicle: "true" },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.SUPER_ADMIN,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.listDrivers(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockResult.data,
        }),
      );
    });

    it("assignDriver should assign driver to vehicle successfully", async () => {
      mockGetVehicle.execute.mockResolvedValue({
        id: testVehicleId,
        branchId: testBranchId,
      });
      const mockAssigned = {
        id: testDriverId,
        assignedVehicleId: testVehicleId,
      };
      mockAssignDriver.execute.mockResolvedValue(mockAssigned);

      const req = {
        body: {
          driverId: testDriverId,
          vehicleId: testVehicleId,
        },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.assignDriver(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockAssigned,
        }),
      );
    });

    // --- Loadings & Returns ---
    it("recordLoading should record vehicle dispatch manifest and return 201", async () => {
      const mockLoadingDoc = {
        id: randomUUID(),
        documentNumber: "VLD-BALE_ROBE-20260909-0001",
        branchId: testBranchId,
        vehicleId: testVehicleId,
        driverId: testDriverId,
        status: "CONFIRMED",
        totalCrates: 10,
        totalBaseUnits: 240,
      };
      mockRecordLoading.execute.mockResolvedValue(mockLoadingDoc);

      const req = {
        body: {
          branchId: testBranchId,
          vehicleId: testVehicleId,
          driverId: testDriverId,
          items: [{ variantId: randomUUID(), crates: 10, looseUnits: 0 }],
        },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.recordLoading(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockLoadingDoc,
        }),
      );
      expect(mockRecordLoading.execute).toHaveBeenCalledWith(
        expect.objectContaining({ branchId: testBranchId }),
        testUserId,
      );
    });

    it("recordReturn should record vehicle evening return reconciliation and return 201", async () => {
      const mockReturnDoc = {
        id: randomUUID(),
        documentNumber: "VRD-BALE_ROBE-20260909-0001",
        branchId: testBranchId,
        vehicleId: testVehicleId,
        driverId: testDriverId,
        status: "CONFIRMED",
        totalSaleableUnits: 48,
        totalDamagedUnits: 2,
      };
      mockRecordReturn.execute.mockResolvedValue(mockReturnDoc);

      const req = {
        body: {
          branchId: testBranchId,
          vehicleId: testVehicleId,
          driverId: testDriverId,
          items: [
            {
              variantId: randomUUID(),
              returnType: "SALEABLE",
              crates: 2,
              looseUnits: 0,
            },
            { variantId: randomUUID(), returnType: "DAMAGED", units: 2 },
          ],
        },
        user: {
          resolved: {
            id: testUserId,
            role: SYSTEM_ROLES.BRANCH_ADMIN,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.recordReturn(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockReturnDoc,
        }),
      );
    });

    // --- Driver Self Service ---
    it("getMyVehicle should return driver profile, vehicle, and stock for DRIVER role", async () => {
      mockDriverRepo.findByUserId.mockResolvedValue({
        id: testDriverId,
        userId: testUserId,
        branchId: testBranchId,
        assignedVehicleId: testVehicleId,
        licenseNumber: "DL-9999",
        licenseExpiry: new Date("2028-01-01"),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockGetVehicle.execute.mockResolvedValue({
        id: testVehicleId,
        code: "TRK-01",
        plateNumber: "ET-3-12345",
        capacityCrates: 200,
      });
      mockListBalances.execute.mockResolvedValue([
        {
          variantId: randomUUID(),
          quantityOnHand: 48,
          crates: 2,
          looseUnits: 0,
          displayQuantity: "2 crates, 0 units",
        },
      ]);

      const req = {
        user: {
          resolved: {
            id: testUserId,
            fullName: "Dawit Driver",
            username: "dawit",
            role: SYSTEM_ROLES.DRIVER,
            branchId: testBranchId,
          },
        },
      } as unknown as AppRequest;
      const res = createMockRes();
      const next = vi.fn();

      await controller.getMyVehicle(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            driver: expect.objectContaining({
              id: testDriverId,
              assignedVehicleId: testVehicleId,
            }),
            vehicle: expect.objectContaining({
              id: testVehicleId,
              code: "TRK-01",
            }),
            balances: expect.arrayContaining([
              expect.objectContaining({ crates: 2 }),
            ]),
          }),
        }),
      );
    });
  });
});
