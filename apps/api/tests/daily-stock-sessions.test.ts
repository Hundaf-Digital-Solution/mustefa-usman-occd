import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { inArray, eq, or } from "drizzle-orm";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  BranchRow,
} from "../src/infrastructure/database/schema/branches.schema.js";
import {
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
} from "../src/infrastructure/database/schema/products.schema.js";
import { usersTable } from "../src/infrastructure/database/schema/users.schema.js";
import { vehiclesTable } from "../src/infrastructure/database/schema/vehicles.schema.js";
import { driversTable } from "../src/infrastructure/database/schema/drivers.schema.js";
import {
  inventoryWarehouseBalancesTable,
  inventoryVehicleBalancesTable,
  inventoryMovementsTable,
} from "../src/infrastructure/database/schema/inventory.schema.js";
import {
  vehicleLoadingDocumentsTable,
  vehicleLoadingLinesTable,
  vehicleReturnDocumentsTable,
  vehicleReturnLinesTable,
} from "../src/infrastructure/database/schema/fleet.schema.js";
import {
  dailyStockSessionsTable,
  dailyStockSessionItemsTable,
  stockAllocationRequestsTable,
  stockAllocationLinesTable,
} from "../src/infrastructure/database/schema/daily-stock-sessions.schema.js";
import {
  STOCK_SESSION_STATUS,
  STOCK_ALLOCATION_STATUS,
  VEHICLE_STATUS,
  VEHICLE_RETURN_TYPE,
  SYSTEM_ROLES,
} from "@occd/config";
import {
  DailyStockSessionEntity,
  DailyStockSessionItemEntity,
} from "../src/modules/fleet/domain/daily-stock-session.entity.js";
import {
  StockAllocationRequestEntity,
  StockAllocationLineEntity,
} from "../src/modules/fleet/domain/stock-allocation.entity.js";
import {
  StartDailyStockSessionUseCase,
  CloseDailyStockSessionUseCase,
  RequestStockAllocationUseCase,
  ApproveStockAllocationUseCase,
  DispatchStockAllocationUseCase,
  GetDailyStockSessionUseCase,
} from "../src/modules/fleet/application/use-cases/index.js";
import { DrizzleBranchReadAdapter } from "../src/modules/inventory/infrastructure/drizzle-branch-read.adapter.js";
import { DrizzleProductReadAdapter } from "../src/modules/products/infrastructure/drizzle-product-read.adapter.js";
import { BusinessRuleError } from "../src/shared/errors/app-error.js";

describe("Milestone 3 — Daily Stock Sessions & Top-Up Allocations Test Suite", () => {
  // =========================================================================
  // Part 1: Pure Domain Layer & Invariant Unit Tests
  // =========================================================================
  describe("Domain Entities: DailyStockSessionEntity", () => {
    const branchId = randomUUID();
    const vehicleId = randomUUID();
    const driverId = randomUUID();
    const openedByUserId = randomUUID();

    it("should instantiate a valid open daily stock session", () => {
      const session = DailyStockSessionEntity.create({
        sessionNumber: "DSS-ROBE-20260917-001",
        sessionDate: "2026-09-17",
        branchId,
        vehicleId,
        driverId,
        openedByUserId,
        openingLoadingDocumentId: null,
        totalMorningLoadedCrates: 20,
        totalMorningLoadedUnits: 480,
        items: [
          DailyStockSessionItemEntity.create({
            variantId: randomUUID(),
            morningLoadedUnits: 480,
          }),
        ],
      });

      expect(session.status).toBe(STOCK_SESSION_STATUS.OPEN);
      expect(session.sessionNumber).toBe("DSS-ROBE-20260917-001");
      expect(session.totalMorningLoadedCrates).toBe(20);
      expect(session.totalMorningLoadedUnits).toBe(480);
      expect(session.totalTopUpUnits).toBe(0);
      expect(session.totalSoldUnits).toBe(0);
      expect(session.items).toHaveLength(1);
    });

    it("should accumulate mid-day top-ups properly", () => {
      const variant1 = randomUUID();
      const session = DailyStockSessionEntity.create({
        sessionNumber: "DSS-ROBE-20260917-002",
        sessionDate: "2026-09-17",
        branchId,
        vehicleId,
        driverId,
        openedByUserId,
        totalMorningLoadedCrates: 10,
        totalMorningLoadedUnits: 240,
        items: [
          DailyStockSessionItemEntity.create({
            variantId: variant1,
            morningLoadedUnits: 240,
          }),
        ],
      });

      session.addTopUpAllocation(5, 120, [{ variantId: variant1, units: 120 }]);

      expect(session.totalTopUpCrates).toBe(5);
      expect(session.totalTopUpUnits).toBe(120);
      expect(session.items[0]!.topUpUnits).toBe(120);
    });

    it("should record route sales and increment sales totals", () => {
      const variant1 = randomUUID();
      const session = DailyStockSessionEntity.create({
        sessionNumber: "DSS-ROBE-20260917-003",
        sessionDate: "2026-09-17",
        branchId,
        vehicleId,
        driverId,
        openedByUserId,
        totalMorningLoadedCrates: 10,
        totalMorningLoadedUnits: 240,
        items: [
          DailyStockSessionItemEntity.create({
            variantId: variant1,
            morningLoadedUnits: 240,
          }),
        ],
      });

      session.recordSalesProgress({
        soldCrates: 6,
        soldUnits: 144,
        salesAmount: 180000,
        expectedEmptiesBottles: 144,
        cashCollected: 100000,
        bankCollected: 80000,
        itemSales: [{ variantId: variant1, soldUnits: 144 }],
      });

      expect(session.totalSoldCrates).toBe(6);
      expect(session.totalSoldUnits).toBe(144);
      expect(session.totalSalesAmount).toBe(180000);
      expect(session.expectedEmptiesBottles).toBe(144);
      expect(session.cashCollected).toBe(100000);
      expect(session.bankCollected).toBe(80000);
      expect(session.items[0]!.soldUnits).toBe(144);
    });

    it("should close and reconcile session calculating invariants and discrepancies", () => {
      const variant1 = randomUUID();
      const session = DailyStockSessionEntity.create({
        sessionNumber: "DSS-ROBE-20260917-004",
        sessionDate: "2026-09-17",
        branchId,
        vehicleId,
        driverId,
        openedByUserId,
        totalMorningLoadedCrates: 10,
        totalMorningLoadedUnits: 240,
        items: [
          DailyStockSessionItemEntity.create({
            variantId: variant1,
            morningLoadedUnits: 240,
          }),
        ],
      });

      // Top up 2 crates (48 units) => Total loaded = 288 units
      session.addTopUpAllocation(2, 48, [{ variantId: variant1, units: 48 }]);

      // Route sales: 8 crates (192 units) => Remaining should be 96 units
      session.recordSalesProgress({
        soldCrates: 8,
        soldUnits: 192,
        salesAmount: 240000,
        expectedEmptiesBottles: 192,
        cashCollected: 240000,
        bankCollected: 0,
        itemSales: [{ variantId: variant1, soldUnits: 192 }],
      });

      // Evening return: 3 crates (72 units) saleable, 1 crate (24 units) damaged => 96 units total returned. Discrepancy = 0
      // Empties returned: 8 crates (192 bottles). Empties discrepancy = 0
      session.closeAndReconcile({
        closedByUserId: randomUUID(),
        returnedSaleableCrates: 3,
        returnedSaleableUnits: 72,
        returnedDamagedCrates: 1,
        returnedDamagedUnits: 24,
        returnedEmptiesBottles: 192,
        itemReturns: [
          {
            variantId: variant1,
            returnedSaleableUnits: 72,
            returnedDamagedUnits: 24,
          },
        ],
        notes:
          "Shift reconciled cleanly with zero stock or empties discrepancy.",
      });

      expect(session.status).toBe(STOCK_SESSION_STATUS.CLOSED);
      expect(session.totalReturnedSaleableCrates).toBe(3);
      expect(session.totalReturnedSaleableUnits).toBe(72);
      expect(session.totalReturnedDamagedCrates).toBe(1);
      expect(session.totalReturnedDamagedUnits).toBe(24);
      expect(session.stockDiscrepancyUnits).toBe(0);
      expect(session.emptiesDiscrepancyBottles).toBe(0);
      expect(session.items[0]!.stockDiscrepancyUnits).toBe(0);
    });

    it("should flag stock and empties discrepancy if numbers do not balance", () => {
      const variant1 = randomUUID();
      const session = DailyStockSessionEntity.create({
        sessionNumber: "DSS-ROBE-20260917-005",
        sessionDate: "2026-09-17",
        branchId,
        vehicleId,
        driverId,
        openedByUserId,
        totalMorningLoadedCrates: 10,
        totalMorningLoadedUnits: 240,
        items: [
          DailyStockSessionItemEntity.create({
            variantId: variant1,
            morningLoadedUnits: 240,
          }),
        ],
      });

      // Sold 5 crates (120 units) -> expected remaining is 120 units
      session.recordSalesProgress({
        soldCrates: 5,
        soldUnits: 120,
        salesAmount: 150000,
        expectedEmptiesBottles: 120,
        cashCollected: 150000,
        bankCollected: 0,
        itemSales: [{ variantId: variant1, soldUnits: 120 }],
      });

      // Returned only 4 crates (96 units) saleable, 0 damaged -> 24 units missing!
      // Returned only 100 empties -> 20 empties missing!
      session.closeAndReconcile({
        closedByUserId: randomUUID(),
        returnedSaleableCrates: 4,
        returnedSaleableUnits: 96,
        returnedDamagedCrates: 0,
        returnedDamagedUnits: 0,
        returnedEmptiesBottles: 100,
        itemReturns: [
          {
            variantId: variant1,
            returnedSaleableUnits: 96,
            returnedDamagedUnits: 0,
          },
        ],
      });

      expect(session.status).toBe(STOCK_SESSION_STATUS.CLOSED);
      // Discrepancy = Returned (96) + Sold (120) - Loaded (240) = 216 - 240 = -24 units
      expect(session.stockDiscrepancyUnits).toBe(-24);
      // Empties discrepancy = Returned (100) - Expected (120) = -20 bottles
      expect(session.emptiesDiscrepancyBottles).toBe(-20);
    });

    it("should throw BusinessRuleError when attempting to close an already closed session", () => {
      const session = DailyStockSessionEntity.create({
        sessionNumber: "DSS-ROBE-20260917-006",
        sessionDate: "2026-09-17",
        branchId,
        vehicleId,
        driverId,
        openedByUserId,
      });

      session.closeAndReconcile({
        closedByUserId: randomUUID(),
        returnedSaleableCrates: 0,
        returnedSaleableUnits: 0,
        returnedDamagedCrates: 0,
        returnedDamagedUnits: 0,
        returnedEmptiesBottles: 0,
        itemReturns: [],
      });

      expect(() =>
        session.closeAndReconcile({
          closedByUserId: randomUUID(),
          returnedSaleableCrates: 0,
          returnedSaleableUnits: 0,
          returnedDamagedCrates: 0,
          returnedDamagedUnits: 0,
          returnedEmptiesBottles: 0,
          itemReturns: [],
        }),
      ).toThrow(BusinessRuleError);
    });
  });

  describe("Domain Entities: StockAllocationRequestEntity", () => {
    const sessionId = randomUUID();
    const branchId = randomUUID();
    const vehicleId = randomUUID();
    const driverId = randomUUID();
    const requestedByUserId = randomUUID();
    const reviewerId = randomUUID();
    const variant1 = randomUUID();

    it("should instantiate a valid top-up request in REQUESTED state", () => {
      const request = StockAllocationRequestEntity.create({
        requestNumber: "TOPUP-20260917-001",
        sessionId,
        branchId,
        vehicleId,
        driverId,
        requestedByUserId,
        totalCrates: 10,
        totalUnits: 240,
        lines: [
          StockAllocationLineEntity.create({
            variantId: variant1,
            requestedCrates: 10,
            requestedLooseUnits: 0,
            requestedTotalUnits: 240,
          }),
        ],
      });

      expect(request.status).toBe(STOCK_ALLOCATION_STATUS.REQUESTED);
      expect(request.totalCrates).toBe(10);
      expect(request.totalUnits).toBe(240);
      expect(request.lines).toHaveLength(1);
    });

    it("should approve request and transition to APPROVED status", () => {
      const request = StockAllocationRequestEntity.create({
        requestNumber: "TOPUP-20260917-002",
        sessionId,
        branchId,
        vehicleId,
        driverId,
        requestedByUserId,
        totalCrates: 5,
        totalUnits: 120,
        lines: [
          StockAllocationLineEntity.create({
            variantId: variant1,
            requestedCrates: 5,
            requestedLooseUnits: 0,
            requestedTotalUnits: 120,
          }),
        ],
      });

      request.approve(
        reviewerId,
        undefined,
        "Approved for afternoon route extension",
      );

      expect(request.status).toBe(STOCK_ALLOCATION_STATUS.APPROVED);
      expect(request.reviewedByUserId).toBe(reviewerId);
      expect(request.reviewedAt).toBeInstanceOf(Date);
      expect(request.notes).toBe("Approved for afternoon route extension");
      expect(request.lines[0]!.approvedTotalUnits).toBe(120);
    });

    it("should reject request and transition to REJECTED status with reason", () => {
      const request = StockAllocationRequestEntity.create({
        requestNumber: "TOPUP-20260917-003",
        sessionId,
        branchId,
        vehicleId,
        driverId,
        requestedByUserId,
        totalCrates: 5,
        totalUnits: 120,
        lines: [
          StockAllocationLineEntity.create({
            variantId: variant1,
            requestedCrates: 5,
            requestedLooseUnits: 0,
            requestedTotalUnits: 120,
          }),
        ],
      });

      request.reject(
        reviewerId,
        "Depot stock insufficient for this route today",
      );

      expect(request.status).toBe(STOCK_ALLOCATION_STATUS.REJECTED);
      expect(request.rejectionReason).toBe(
        "Depot stock insufficient for this route today",
      );
      expect(request.reviewedByUserId).toBe(reviewerId);
    });

    it("should throw BusinessRuleError when attempting to approve already approved or rejected request", () => {
      const request = StockAllocationRequestEntity.create({
        requestNumber: "TOPUP-20260917-004",
        sessionId,
        branchId,
        vehicleId,
        driverId,
        requestedByUserId,
        totalCrates: 5,
        totalUnits: 120,
        lines: [
          StockAllocationLineEntity.create({
            variantId: variant1,
            requestedCrates: 5,
            requestedLooseUnits: 0,
            requestedTotalUnits: 120,
          }),
        ],
      });

      request.approve(reviewerId);
      expect(() => request.approve(reviewerId)).toThrow(BusinessRuleError);
      expect(() => request.reject(reviewerId, "Too late")).toThrow(
        BusinessRuleError,
      );
    });
  });

  // =========================================================================
  // Part 2: Database End-to-End Integration Tests
  // =========================================================================
  describe("Integration: Daily Stock Session Lifecycle with Real DB", () => {
    let isDbOnline = false;
    let testBranch: BranchRow;
    let testUserId: string;
    let testVehicleId: string;
    let testDriverId: string;
    let testCategoryId: string;
    let testBrandId: string;
    let testProductId: string;
    let testVariantId: string;

    const branchReadPort = new DrizzleBranchReadAdapter(db);
    const productReadPort = new DrizzleProductReadAdapter(db);

    const startSessionUC = new StartDailyStockSessionUseCase(
      db,
      branchReadPort,
      productReadPort,
    );
    const closeSessionUC = new CloseDailyStockSessionUseCase(
      db,
      branchReadPort,
      productReadPort,
    );
    const requestAllocationUC = new RequestStockAllocationUseCase(
      db,
      branchReadPort,
      productReadPort,
    );
    const approveAllocationUC = new ApproveStockAllocationUseCase(db);
    const dispatchAllocationUC = new DispatchStockAllocationUseCase(
      db,
      branchReadPort,
      productReadPort,
    );
    const getSessionUC = new GetDailyStockSessionUseCase(db);

    beforeAll(async () => {
      isDbOnline = await checkDatabaseConnection();
      if (!isDbOnline) return;

      const runId = Math.floor(Math.random() * 100000);

      // Seed Branch
      const [branch] = await db
        .insert(branchesTable)
        .values({
          code: `DSS${runId}`.substring(0, 10),
          name: `DSS Test Depot ${runId}`,
          region: "Oromia",
          isActive: true,
        })
        .returning();
      testBranch = branch!;

      // Seed User
      const [user] = await db
        .insert(usersTable)
        .values({
          username: `dss_user_${runId}`,
          email: `dss_user_${runId}@example.com`,
          passwordHash: "hashed_dummy_pw",
          fullName: `DSS Test Manager ${runId}`,
          role: SYSTEM_ROLES.SUPER_ADMIN,
          branchId: testBranch.id,
          isActive: true,
        })
        .returning();
      testUserId = user!.id;

      // Seed Vehicle
      const [vehicle] = await db
        .insert(vehiclesTable)
        .values({
          branchId: testBranch.id,
          plateNumber: `ET-${runId}`,
          code: `TRK-${runId}`,
          model: "Isuzu NPR",
          capacityCrates: 200,
          status: VEHICLE_STATUS.ACTIVE,
          isActive: true,
        })
        .returning();
      testVehicleId = vehicle!.id;

      // Seed Driver
      const [driver] = await db
        .insert(driversTable)
        .values({
          userId: testUserId,
          branchId: testBranch.id,
          assignedVehicleId: testVehicleId,
          licenseNumber: `DL-${runId}`,
          isActive: true,
        })
        .returning();
      testDriverId = driver!.id;

      // Seed Product Category, Brand, Product & Variant
      const [category] = await db
        .insert(productCategoriesTable)
        .values({
          code: `CAT_${runId}`,
          name: "Beverages",
        })
        .returning();
      testCategoryId = category!.id;

      const [brand] = await db
        .insert(brandsTable)
        .values({
          code: `BRD_${runId}`,
          name: "Coca-Cola",
        })
        .returning();
      testBrandId = brand!.id;

      const [product] = await db
        .insert(productsTable)
        .values({
          categoryId: testCategoryId,
          brandId: testBrandId,
          code: `PRD_${runId}`,
          name: "Coca-Cola 300ml RGB",
        })
        .returning();
      testProductId = product!.id;

      const [variant] = await db
        .insert(productVariantsTable)
        .values({
          productId: testProductId,
          sku: `SKU-${runId}`,
          name: "Coca-Cola 300ml Glass",
          sizeVolume: "300ml",
          packagingType: "RGB_BOTTLE",
          unitsPerCrate: 24,
          unitPrice: "25.00",
          isReturnable: true,
          crateDepositPrice: "300.00",
          bottleDepositPrice: "10.00",
          isActive: true,
        })
        .returning();
      testVariantId = variant!.id;

      // Seed warehouse balance: 2000 units (enough for morning load + top-up)
      await db.insert(inventoryWarehouseBalancesTable).values({
        branchId: testBranch.id,
        variantId: testVariantId,
        quantityOnHand: 2000,
        quantityReserved: 0,
      });
    });

    afterAll(async () => {
      if (!isDbOnline || !testBranch) return;

      try {
        const sessions = await db
          .select({ id: dailyStockSessionsTable.id })
          .from(dailyStockSessionsTable)
          .where(eq(dailyStockSessionsTable.branchId, testBranch.id));
        const sessionIds = sessions.map((s) => s.id);

        if (sessionIds.length > 0) {
          const reqs = await db
            .select({ id: stockAllocationRequestsTable.id })
            .from(stockAllocationRequestsTable)
            .where(inArray(stockAllocationRequestsTable.sessionId, sessionIds));
          const reqIds = reqs.map((r) => r.id);

          if (reqIds.length > 0) {
            await db
              .delete(stockAllocationLinesTable)
              .where(inArray(stockAllocationLinesTable.requestId, reqIds));
            await db
              .delete(stockAllocationRequestsTable)
              .where(inArray(stockAllocationRequestsTable.id, reqIds));
          }

          await db
            .delete(dailyStockSessionItemsTable)
            .where(inArray(dailyStockSessionItemsTable.sessionId, sessionIds));
          await db
            .delete(dailyStockSessionsTable)
            .where(inArray(dailyStockSessionsTable.id, sessionIds));
        }

        await db
          .delete(inventoryMovementsTable)
          .where(
            or(
              eq(inventoryMovementsTable.sourceBranchId, testBranch.id),
              eq(inventoryMovementsTable.destinationBranchId, testBranch.id),
              eq(inventoryMovementsTable.sourceVehicleId, testVehicleId),
              eq(inventoryMovementsTable.destinationVehicleId, testVehicleId),
            ),
          );

        const loadings = await db
          .select({ id: vehicleLoadingDocumentsTable.id })
          .from(vehicleLoadingDocumentsTable)
          .where(eq(vehicleLoadingDocumentsTable.branchId, testBranch.id));
        const loadingIds = loadings.map((l) => l.id);
        if (loadingIds.length > 0) {
          await db
            .delete(vehicleLoadingLinesTable)
            .where(
              inArray(vehicleLoadingLinesTable.loadingDocumentId, loadingIds),
            );
          await db
            .delete(vehicleLoadingDocumentsTable)
            .where(inArray(vehicleLoadingDocumentsTable.id, loadingIds));
        }

        const returns = await db
          .select({ id: vehicleReturnDocumentsTable.id })
          .from(vehicleReturnDocumentsTable)
          .where(eq(vehicleReturnDocumentsTable.branchId, testBranch.id));
        const returnIds = returns.map((r) => r.id);
        if (returnIds.length > 0) {
          await db
            .delete(vehicleReturnLinesTable)
            .where(
              inArray(vehicleReturnLinesTable.returnDocumentId, returnIds),
            );
          await db
            .delete(vehicleReturnDocumentsTable)
            .where(inArray(vehicleReturnDocumentsTable.id, returnIds));
        }

        await db
          .delete(inventoryVehicleBalancesTable)
          .where(eq(inventoryVehicleBalancesTable.vehicleId, testVehicleId));
        await db
          .delete(inventoryWarehouseBalancesTable)
          .where(eq(inventoryWarehouseBalancesTable.branchId, testBranch.id));
        await db.delete(driversTable).where(eq(driversTable.id, testDriverId));
        await db
          .delete(vehiclesTable)
          .where(eq(vehiclesTable.id, testVehicleId));
        await db.delete(usersTable).where(eq(usersTable.id, testUserId));
        if (testVariantId)
          await db
            .delete(productVariantsTable)
            .where(eq(productVariantsTable.id, testVariantId));
        if (testProductId)
          await db
            .delete(productsTable)
            .where(eq(productsTable.id, testProductId));
        if (testBrandId)
          await db.delete(brandsTable).where(eq(brandsTable.id, testBrandId));
        if (testCategoryId)
          await db
            .delete(productCategoriesTable)
            .where(eq(productCategoriesTable.id, testCategoryId));
        if (testBranch?.id)
          await db
            .delete(branchesTable)
            .where(eq(branchesTable.id, testBranch.id));
      } catch (err: any) {
        console.error("Cleanup error in step:", err?.message || err);
      }
    });

    it("should start a daily stock session with initial morning truck loading", async () => {
      if (!isDbOnline) return;

      const session = await startSessionUC.execute(
        {
          branchId: testBranch.id,
          vehicleId: testVehicleId,
          driverId: testDriverId,
          sessionDate: "2026-09-17",
          items: [
            {
              variantId: testVariantId,
              crates: 20,
              looseUnits: 0,
            },
          ],
          notes: "Morning shift start test",
        },
        testUserId,
      );

      expect(session).toBeDefined();
      expect(session.status).toBe(STOCK_SESSION_STATUS.OPEN);
      expect(session.sessionNumber).toContain("SES-");
      expect(session.totalMorningLoadedCrates).toBe(20);
      expect(session.totalMorningLoadedUnits).toBe(480);
      expect(session.items).toHaveLength(1);
      expect(session.items![0]!.morningLoadedUnits).toBe(480);

      // Verify warehouse balance decreased: 2000 - 480 = 1520
      const [wh] = await db
        .select()
        .from(inventoryWarehouseBalancesTable)
        .where(
          inArray(inventoryWarehouseBalancesTable.variantId, [testVariantId]),
        );
      expect(wh?.quantityOnHand).toBe(1520);

      // Verify vehicle balance increased: 480
      const [vb] = await db
        .select()
        .from(inventoryVehicleBalancesTable)
        .where(
          inArray(inventoryVehicleBalancesTable.vehicleId, [testVehicleId]),
        );
      expect(vb?.quantityOnHand).toBe(480);
    });

    it("should reject starting a duplicate session for the same vehicle on the same date", async () => {
      if (!isDbOnline) return;

      await expect(
        startSessionUC.execute(
          {
            branchId: testBranch.id,
            vehicleId: testVehicleId,
            driverId: testDriverId,
            sessionDate: "2026-09-17",
          },
          testUserId,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should handle full mid-day top-up lifecycle: Request -> Approve -> Dispatch", async () => {
      if (!isDbOnline) return;

      // 1. Get active session
      const [session] = await db
        .select()
        .from(dailyStockSessionsTable)
        .where(inArray(dailyStockSessionsTable.vehicleId, [testVehicleId]));
      expect(session).toBeDefined();

      // 2. Request top-up for 10 crates (240 units)
      const topupRequest = await requestAllocationUC.execute(
        {
          sessionId: session!.id,
          items: [
            {
              variantId: testVariantId,
              crates: 10,
              looseUnits: 0,
            },
          ],
          notes: "Need 10 more crates of Coca-Cola for afternoon market route",
        },
        testUserId,
      );

      expect(topupRequest.status).toBe(STOCK_ALLOCATION_STATUS.REQUESTED);
      expect(topupRequest.totalCrates).toBe(10);
      expect(topupRequest.totalUnits).toBe(240);

      // 3. Approve top-up
      const approvedRequest = await approveAllocationUC.execute(
        {
          id: topupRequest.id,
          notes: "Approved by depot manager",
        },
        testUserId,
      );
      expect(approvedRequest.status).toBe(STOCK_ALLOCATION_STATUS.APPROVED);

      // 4. Dispatch top-up (deducts warehouse, credits truck, increments session top-up)
      const dispatchedRequest = await dispatchAllocationUC.execute(
        {
          id: approvedRequest.id,
          notes: "Loaded into truck bay 2",
        },
        testUserId,
      );
      expect(dispatchedRequest.status).toBe(STOCK_ALLOCATION_STATUS.DISPATCHED);
      expect(dispatchedRequest.loadingDocumentId).toBeDefined();

      // Verify warehouse balance: 1520 - 240 = 1280
      const [wh] = await db
        .select()
        .from(inventoryWarehouseBalancesTable)
        .where(
          inArray(inventoryWarehouseBalancesTable.variantId, [testVariantId]),
        );
      expect(wh?.quantityOnHand).toBe(1280);

      // Verify vehicle balance: 480 + 240 = 720
      const [vb] = await db
        .select()
        .from(inventoryVehicleBalancesTable)
        .where(
          inArray(inventoryVehicleBalancesTable.vehicleId, [testVehicleId]),
        );
      expect(vb?.quantityOnHand).toBe(720);

      // Verify session top-up totals updated
      const updatedSession = await getSessionUC.execute(session!.id);
      expect(updatedSession.totalTopUpCrates).toBe(10);
      expect(updatedSession.totalTopUpUnits).toBe(240);
    });

    it("should close daily session, unload returned stock, log breakage, and compute reconciliation", async () => {
      if (!isDbOnline) return;

      const [session] = await db
        .select()
        .from(dailyStockSessionsTable)
        .where(inArray(dailyStockSessionsTable.vehicleId, [testVehicleId]));

      // Total loaded = 480 (morning) + 240 (topup) = 720 units (30 crates)
      // End-of-day return:
      // - 10 crates saleable returned (240 units)
      // - 1 crate damaged returned (24 units)
      // Total returned = 264 units.
      // Empties returned: 18 crates (432 bottles)
      const closedSession = await closeSessionUC.execute(
        {
          id: session!.id,
          returnedItems: [
            {
              variantId: testVariantId,
              returnType: VEHICLE_RETURN_TYPE.SALEABLE,
              crates: 10,
            },
            {
              variantId: testVariantId,
              returnType: VEHICLE_RETURN_TYPE.DAMAGED,
              crates: 1,
            },
          ],
          returnedEmptiesCrates: 18,
          returnedEmptiesLooseBottles: 0,
          cashHandedIn: 300000,
          notes:
            "End-of-day return successfully verified by warehouse inspector",
        },
        testUserId,
      );

      expect(closedSession.status).toBe(STOCK_SESSION_STATUS.CLOSED);
      expect(closedSession.totalReturnedSaleableCrates).toBe(10);
      expect(closedSession.totalReturnedSaleableUnits).toBe(240);
      expect(closedSession.totalReturnedDamagedCrates).toBe(1);
      expect(closedSession.totalReturnedDamagedUnits).toBe(24);
      expect(closedSession.returnedEmptiesBottles).toBe(432);

      // Verify warehouse balance received saleable returns: 1280 + 240 = 1520
      const [wh] = await db
        .select()
        .from(inventoryWarehouseBalancesTable)
        .where(
          inArray(inventoryWarehouseBalancesTable.variantId, [testVariantId]),
        );
      expect(wh?.quantityOnHand).toBe(1520);

      // Verify vehicle balance deducted returned units: 720 - 264 = 456
      const [vb] = await db
        .select()
        .from(inventoryVehicleBalancesTable)
        .where(
          inArray(inventoryVehicleBalancesTable.vehicleId, [testVehicleId]),
        );
      expect(vb?.quantityOnHand).toBe(456);
    });
  });
});
