import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { createApp } from "../src/app/app.js";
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
import {
  inventoryWarehouseBalancesTable,
  inventoryMovementsTable,
} from "../src/infrastructure/database/schema/inventory.schema.js";
import { usersTable } from "../src/infrastructure/database/schema/users.schema.js";
import { tokenService } from "../src/modules/auth/presentation/auth.routes.js";
import { SYSTEM_ROLES, STOCK_MOVEMENT_TYPES } from "@occd/config";
import {
  WarehouseBalanceDto,
  InventoryMovementDto,
  StockAdjustmentResultDto,
  StockReceiptResultDto,
  StockTransferResultDto,
  OpeningBalanceResultDto,
} from "@occd/contracts";

describe("Milestone 3: Slice 7 — End-to-End Warehouse Inventory Management & RBAC Suite", () => {
  const app = createApp();

  let isDbOnline = false;

  let branch1: BranchRow;
  let branch2: BranchRow;

  let variant1Id: string;
  let variant2Id: string;

  const cleanup = {
    movementIds: [] as string[],
    balanceIds: [] as string[],
    variantIds: [] as string[],
    productIds: [] as string[],
    brandIds: [] as string[],
    categoryIds: [] as string[],
    branchIds: [] as string[],
    userIds: [] as string[],
  };

  // Auth tokens
  let superAdminToken: string;
  let branch1AdminToken: string;
  let branch2AdminToken: string;
  let driverToken: string;
  let financeToken: string;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    expect(isDbOnline).toBe(true);

    const timestamp = Date.now();

    // 1. Resolve or create two operational branches
    const existingBranches = await db.query.branchesTable.findMany({
      limit: 2,
    });
    if (existingBranches.length >= 2) {
      branch1 = existingBranches[0]!;
      branch2 = existingBranches[1]!;
    } else {
      const [b1] = await db
        .insert(branchesTable)
        .values({
          code: `TEST_ROBE_${timestamp}`,
          name: "Test Robe Branch",
          region: "Oromia",
          isActive: true,
        })
        .returning();
      branch1 = b1!;
      cleanup.branchIds.push(b1!.id);

      const [b2] = await db
        .insert(branchesTable)
        .values({
          code: `TEST_GINIR_${timestamp}`,
          name: "Test Ginir Branch",
          region: "Oromia",
          isActive: true,
        })
        .returning();
      branch2 = b2!;
      cleanup.branchIds.push(b2!.id);
    }

    // 2. Create test users with distinct roles and branch bindings
    const [superUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Super Admin",
        username: `inv_super_${timestamp}`,
        email: `inv_super_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.SUPER_ADMIN,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        branchId: null,
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(superUser!.id);
    superAdminToken = tokenService.signAccessToken({
      sub: superUser!.id,
      sid: randomUUID(),
    });

    const [b1AdminUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Branch 1 Admin",
        username: `inv_b1admin_${timestamp}`,
        email: `inv_b1admin_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        branchId: branch1.id,
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(b1AdminUser!.id);
    branch1AdminToken = tokenService.signAccessToken({
      sub: b1AdminUser!.id,
      sid: randomUUID(),
    });

    const [b2AdminUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Branch 2 Admin",
        username: `inv_b2admin_${timestamp}`,
        email: `inv_b2admin_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        branchId: branch2.id,
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(b2AdminUser!.id);
    branch2AdminToken = tokenService.signAccessToken({
      sub: b2AdminUser!.id,
      sid: randomUUID(),
    });

    const [driverUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Driver User",
        username: `inv_driver_${timestamp}`,
        email: `inv_driver_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.DRIVER,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        branchId: branch1.id,
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(driverUser!.id);
    driverToken = tokenService.signAccessToken({
      sub: driverUser!.id,
      sid: randomUUID(),
    });

    const [financeUser] = await db
      .insert(usersTable)
      .values({
        fullName: "Test Finance User",
        username: `inv_finance_${timestamp}`,
        email: `inv_finance_${timestamp}@occd.et`,
        role: SYSTEM_ROLES.FINANCE,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        branchId: null,
        isActive: true,
      })
      .returning();
    cleanup.userIds.push(financeUser!.id);
    financeToken = tokenService.signAccessToken({
      sub: financeUser!.id,
      sid: randomUUID(),
    });

    // 3. Create test product catalog hierarchy
    const [category] = await db
      .insert(productCategoriesTable)
      .values({
        code: `INV_CAT_${timestamp}`,
        name: "Inventory Sparkling",
      })
      .returning();
    cleanup.categoryIds.push(category!.id);

    const [brand] = await db
      .insert(brandsTable)
      .values({
        code: `INV_BRD_${timestamp}`,
        name: "Inventory Coca-Cola Co",
      })
      .returning();
    cleanup.brandIds.push(brand!.id);

    const [product] = await db
      .insert(productsTable)
      .values({
        categoryId: category!.id,
        brandId: brand!.id,
        code: `INV_PROD_${timestamp}`,
        name: "Inventory Coke Soft Drink",
      })
      .returning();
    cleanup.productIds.push(product!.id);

    const [variant1] = await db
      .insert(productVariantsTable)
      .values({
        productId: product!.id,
        sku: `INV-CC-350-${timestamp}`,
        name: "Coke 350ml Glass Bottle",
        sizeVolume: "350ml",
        packagingType: "RGB",
        unitsPerCrate: 24,
        unitPrice: "25.00",
      })
      .returning();
    variant1Id = variant1!.id;
    cleanup.variantIds.push(variant1!.id);

    const [variant2] = await db
      .insert(productVariantsTable)
      .values({
        productId: product!.id,
        sku: `INV-FO-350-${timestamp}`,
        name: "Fanta Orange 350ml Glass Bottle",
        sizeVolume: "350ml",
        packagingType: "RGB",
        unitsPerCrate: 24,
        unitPrice: "25.00",
      })
      .returning();
    variant2Id = variant2!.id;
    cleanup.variantIds.push(variant2!.id);
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    // Delete in reverse foreign key order
    if (cleanup.movementIds.length > 0) {
      await db
        .delete(inventoryMovementsTable)
        .where(inArray(inventoryMovementsTable.id, cleanup.movementIds));
    }
    // Clean up any movements created in the test for these variants
    if (cleanup.variantIds.length > 0) {
      await db
        .delete(inventoryMovementsTable)
        .where(inArray(inventoryMovementsTable.variantId, cleanup.variantIds));
    }
    // Clean up warehouse balances created for these variants
    if (cleanup.variantIds.length > 0) {
      await db
        .delete(inventoryWarehouseBalancesTable)
        .where(
          inArray(
            inventoryWarehouseBalancesTable.variantId,
            cleanup.variantIds,
          ),
        );
    }
    // Clean up product catalog entities
    if (cleanup.variantIds.length > 0) {
      await db
        .delete(productVariantsTable)
        .where(inArray(productVariantsTable.id, cleanup.variantIds));
    }
    if (cleanup.productIds.length > 0) {
      await db
        .delete(productsTable)
        .where(inArray(productsTable.id, cleanup.productIds));
    }
    if (cleanup.brandIds.length > 0) {
      await db
        .delete(brandsTable)
        .where(inArray(brandsTable.id, cleanup.brandIds));
    }
    if (cleanup.categoryIds.length > 0) {
      await db
        .delete(productCategoriesTable)
        .where(inArray(productCategoriesTable.id, cleanup.categoryIds));
    }
    // Clean up test branches if created
    if (cleanup.branchIds.length > 0) {
      await db
        .delete(branchesTable)
        .where(inArray(branchesTable.id, cleanup.branchIds));
    }
    // Clean up test users
    if (cleanup.userIds.length > 0) {
      await db
        .delete(usersTable)
        .where(inArray(usersTable.id, cleanup.userIds));
    }
  });

  // ============================================================
  // 1. RBAC & Multi-Tenant Branch Scoping Matrix
  // ============================================================
  describe("1. RBAC & Multi-Tenant Branch Scoping Matrix", () => {
    it("should reject unauthenticated requests with 401 across all endpoints", async () => {
      const endpoints = [
        request(app).get("/api/v1/inventory/balances"),
        request(app).get(`/api/v1/inventory/balances/${variant1Id}`),
        request(app).post("/api/v1/inventory/adjustments").send({}),
        request(app).post("/api/v1/inventory/receipts").send({}),
        request(app).post("/api/v1/inventory/transfers").send({}),
        request(app).get("/api/v1/inventory/movements"),
        request(app).post("/api/v1/inventory/opening-balance").send({}),
      ];

      for (const reqPromise of endpoints) {
        const res = await reqPromise;
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
      }
    });

    it("DRIVER should be denied access (403) to warehouse balances", async () => {
      const res = await request(app)
        .get(`/api/v1/inventory/balances?branchId=${branch1.id}`)
        .set("Authorization", `Bearer ${driverToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it("DRIVER should be denied access (403) to record stock adjustments", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/adjustments")
        .set("Authorization", `Bearer ${driverToken}`)
        .send({
          branchId: branch1.id,
          variantId: variant1Id,
          adjustmentType: "ADJUSTMENT_ADD",
          units: 10,
          reason: "Driver attempt",
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it("FINANCE should be permitted to view warehouse balances", async () => {
      const res = await request(app)
        .get(`/api/v1/inventory/balances?branchId=${branch1.id}`)
        .set("Authorization", `Bearer ${financeToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it("FINANCE should be denied access (403) to mutate stock via receipts or adjustments", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/receipts")
        .set("Authorization", `Bearer ${financeToken}`)
        .send({
          branchId: branch1.id,
          items: [{ variantId: variant1Id, units: 10 }],
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it("BRANCH_ADMIN cannot view or manage inventory of another branch", async () => {
      // Branch 1 Admin attempting to query Branch 2 balances
      const res = await request(app)
        .get(`/api/v1/inventory/balances?branchId=${branch2.id}`)
        .set("Authorization", `Bearer ${branch1AdminToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it("BRANCH_ADMIN cannot initialize opening balances (SUPER_ADMIN only)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/opening-balance")
        .set("Authorization", `Bearer ${branch1AdminToken}`)
        .send({
          branchId: branch1.id,
          items: [{ variantId: variant1Id, units: 100 }],
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  // ============================================================
  // 2. Complete End-to-End Inventory Lifecycle Workflow
  // ============================================================
  describe("2. End-to-End Inventory Lifecycle Workflow", () => {
    // ------------------------------------------------------------
    // Step 1: Opening Balance Initialization
    // ------------------------------------------------------------
    it("Step 1: SUPER_ADMIN initializes opening balance for Branch 1 (10 crates of Variant 1)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/opening-balance")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          branchId: branch1.id,
          notes: "Initial branch depot physical count",
          items: [
            {
              variantId: variant1Id,
              crates: 10, // 10 * 24 = 240 base units
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: OpeningBalanceResultDto = res.body.data;
      expect(data.branchId).toBe(branch1.id);
      expect(data.itemsCount).toBe(1);
      expect(data.balances).toHaveLength(1);

      const bal = data.balances[0]!;
      expect(bal.variantId).toBe(variant1Id);
      expect(bal.quantityOnHand).toBe(240);
      expect(bal.crates).toBe(10);
      expect(bal.looseUnits).toBe(0);
      expect(bal.displayQuantity).toBe("10 crates, 0 units");
      expect(bal.unitsPerCrate).toBe(24);
      expect(bal.variantSku).toContain("INV-CC-350");

      expect(data.movements).toHaveLength(1);
      const m = data.movements[0]!;
      expect(m.movementType).toBe(STOCK_MOVEMENT_TYPES.OPENING_BALANCE);
      expect(m.quantityDelta).toBe(240);
      expect(m.destinationBranchId).toBe(branch1.id);
      cleanup.movementIds.push(m.id);
    });

    it("Step 1b: Duplicate opening balance initialization for same variant is rejected (422)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/opening-balance")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          branchId: branch1.id,
          items: [
            {
              variantId: variant1Id,
              crates: 5,
            },
          ],
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("BUSINESS_RULE_VIOLATION");
    });

    // ------------------------------------------------------------
    // Step 2: Querying Warehouse Balances & Single Variant Lookup
    // ------------------------------------------------------------
    it("Step 2: BRANCH_ADMIN queries warehouse balances and receives crate breakdown", async () => {
      const res = await request(app)
        .get("/api/v1/inventory/balances")
        .set("Authorization", `Bearer ${branch1AdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const balances: WarehouseBalanceDto[] = res.body.data;
      expect(balances.length).toBeGreaterThanOrEqual(1);

      const bal = balances.find((b) => b.variantId === variant1Id)!;
      expect(bal).toBeDefined();
      expect(bal.quantityOnHand).toBe(240);
      expect(bal.crates).toBe(10);
      expect(bal.looseUnits).toBe(0);
      expect(bal.displayQuantity).toBe("10 crates, 0 units");
      expect(bal.productName).toBe("Inventory Coke Soft Drink");

      expect(res.body.meta.pagination).toBeDefined();
      expect(res.body.meta.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it("Step 2b: GET /balances/:variantId returns real-time balance for single variant", async () => {
      const res = await request(app)
        .get(`/api/v1/inventory/balances/${variant1Id}`)
        .set("Authorization", `Bearer ${branch1AdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const bal: WarehouseBalanceDto = res.body.data;
      expect(bal.variantId).toBe(variant1Id);
      expect(bal.quantityOnHand).toBe(240);
      expect(bal.crates).toBe(10);
    });

    // ------------------------------------------------------------
    // Step 3: Supplier Shipment Stock Receipt
    // ------------------------------------------------------------
    it("Step 3: BRANCH_ADMIN receives factory shipment (Variant 1: 5 crates, Variant 2: 2 crates + 6 units)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/receipts")
        .set("Authorization", `Bearer ${branch1AdminToken}`)
        .send({
          branchId: branch1.id,
          supplierReference: "EABSC-SHPT-2026-001",
          notes: "Direct brewery transport delivery",
          items: [
            {
              variantId: variant1Id,
              crates: 5, // 5 * 24 = 120 units
            },
            {
              variantId: variant2Id,
              crates: 2,
              looseUnits: 6, // 2 * 24 + 6 = 54 units
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: StockReceiptResultDto = res.body.data;
      expect(data.receiptReference).toBe("EABSC-SHPT-2026-001");
      expect(data.totalUnitsReceived).toBe(120 + 54);
      expect(data.itemsCount).toBe(2);

      // Verify updated balances:
      // Variant 1: 240 + 120 = 360 units (15 crates, 0 units)
      const v1Bal = data.updatedBalances.find(
        (b) => b.variantId === variant1Id,
      )!;
      expect(v1Bal.quantityOnHand).toBe(360);
      expect(v1Bal.crates).toBe(15);
      expect(v1Bal.looseUnits).toBe(0);

      // Variant 2: 0 + 54 = 54 units (2 crates, 6 units)
      const v2Bal = data.updatedBalances.find(
        (b) => b.variantId === variant2Id,
      )!;
      expect(v2Bal.quantityOnHand).toBe(54);
      expect(v2Bal.crates).toBe(2);
      expect(v2Bal.looseUnits).toBe(6);

      // Track movement IDs for cleanup
      for (const m of data.movements) {
        cleanup.movementIds.push(m.id);
      }
    });

    // ------------------------------------------------------------
    // Step 4: Physical Stock Adjustments
    // ------------------------------------------------------------
    it("Step 4a: BRANCH_ADMIN records positive adjustment (+6 units)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/adjustments")
        .set("Authorization", `Bearer ${branch1AdminToken}`)
        .send({
          branchId: branch1.id,
          variantId: variant1Id,
          adjustmentType: "ADJUSTMENT_ADD",
          looseUnits: 6, // +6 units
          reason: "Unrecorded surplus bottles found in bay 3",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: StockAdjustmentResultDto = res.body.data;
      // 360 + 6 = 366 units (15 crates, 6 units)
      expect(data.balance.quantityOnHand).toBe(366);
      expect(data.balance.crates).toBe(15);
      expect(data.balance.looseUnits).toBe(6);
      expect(data.movement.movementType).toBe(
        STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
      );
      expect(data.movement.quantityDelta).toBe(6);
      cleanup.movementIds.push(data.movement.id);
    });

    it("Step 4b: BRANCH_ADMIN records negative adjustment for breakage (-18 units)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/adjustments")
        .set("Authorization", `Bearer ${branch1AdminToken}`)
        .send({
          branchId: branch1.id,
          variantId: variant1Id,
          adjustmentType: "ADJUSTMENT_SUBTRACT",
          units: 18,
          reason: "Forklift drop accident in warehouse",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: StockAdjustmentResultDto = res.body.data;
      // 366 - 18 = 348 units (14 crates, 12 units)
      expect(data.balance.quantityOnHand).toBe(348);
      expect(data.balance.crates).toBe(14);
      expect(data.balance.looseUnits).toBe(12);
      expect(data.movement.movementType).toBe(
        STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT,
      );
      expect(data.movement.quantityDelta).toBe(-18);
      cleanup.movementIds.push(data.movement.id);
    });

    it("Step 4c: Rejects negative adjustment exceeding available stock (422)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/adjustments")
        .set("Authorization", `Bearer ${branch1AdminToken}`)
        .send({
          branchId: branch1.id,
          variantId: variant1Id,
          adjustmentType: "ADJUSTMENT_SUBTRACT",
          units: 1000, // Available is only 348
          reason: "Massive phantom loss",
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("BUSINESS_RULE_VIOLATION");
    });

    // ------------------------------------------------------------
    // Step 5: Inter-Branch Stock Transfer
    // ------------------------------------------------------------
    it("Step 5a: BRANCH_ADMIN transfers 2 crates (48 units) from Branch 1 to Branch 2", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/transfers")
        .set("Authorization", `Bearer ${branch1AdminToken}`)
        .send({
          sourceBranchId: branch1.id,
          destinationBranchId: branch2.id,
          notes: "Replenishing Ginir depot from Robe central warehouse",
          items: [
            {
              variantId: variant1Id,
              crates: 2, // 48 units
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const data: StockTransferResultDto = res.body.data;
      expect(data.sourceBranchId).toBe(branch1.id);
      expect(data.destinationBranchId).toBe(branch2.id);
      expect(data.totalUnitsTransferred).toBe(48);

      expect(data.sourceMovements).toHaveLength(1);
      expect(data.sourceMovements[0]!.movementType).toBe(
        STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
      );
      expect(data.sourceMovements[0]!.quantityDelta).toBe(-48);
      cleanup.movementIds.push(data.sourceMovements[0]!.id);

      expect(data.destinationMovements).toHaveLength(1);
      expect(data.destinationMovements[0]!.movementType).toBe(
        STOCK_MOVEMENT_TYPES.TRANSFER_IN,
      );
      expect(data.destinationMovements[0]!.quantityDelta).toBe(48);
      cleanup.movementIds.push(data.destinationMovements[0]!.id);

      // Verify source balance in DB: 348 - 48 = 300 units (12 crates, 12 units)
      const sourceBalanceRes = await request(app)
        .get(`/api/v1/inventory/balances/${variant1Id}`)
        .set("Authorization", `Bearer ${branch1AdminToken}`);
      expect(sourceBalanceRes.body.data.quantityOnHand).toBe(300);
      expect(sourceBalanceRes.body.data.crates).toBe(12);
      expect(sourceBalanceRes.body.data.looseUnits).toBe(12);

      // Verify destination balance in DB: 0 + 48 = 48 units (2 crates, 0 units)
      const destBalanceRes = await request(app)
        .get(`/api/v1/inventory/balances/${variant1Id}`)
        .set("Authorization", `Bearer ${branch2AdminToken}`);
      expect(destBalanceRes.body.data.quantityOnHand).toBe(48);
      expect(destBalanceRes.body.data.crates).toBe(2);
    });

    it("Step 5b: Rejects transfer where source and destination branches are identical (400)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/transfers")
        .set("Authorization", `Bearer ${branch1AdminToken}`)
        .send({
          sourceBranchId: branch1.id,
          destinationBranchId: branch1.id,
          items: [{ variantId: variant1Id, crates: 1 }],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("Step 5c: Rejects transfer exceeding available source stock (422)", async () => {
      const res = await request(app)
        .post("/api/v1/inventory/transfers")
        .set("Authorization", `Bearer ${branch1AdminToken}`)
        .send({
          sourceBranchId: branch1.id,
          destinationBranchId: branch2.id,
          items: [{ variantId: variant1Id, units: 10000 }],
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("BUSINESS_RULE_VIOLATION");
    });

    // ------------------------------------------------------------
    // Step 6: Movement Audit Trail Querying & Filtering
    // ------------------------------------------------------------
    it("Step 6a: Queries movement audit ledger for Branch 1", async () => {
      const res = await request(app)
        .get("/api/v1/inventory/movements")
        .set("Authorization", `Bearer ${branch1AdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const movements: InventoryMovementDto[] = res.body.data;
      expect(movements.length).toBeGreaterThanOrEqual(4); // Opening, Receipt, Add, Subtract, TransferOut

      // Validate delta crate breakdown projection on movements
      const transferOut = movements.find(
        (m) => m.movementType === STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
      )!;
      expect(transferOut).toBeDefined();
      expect(transferOut.quantityDelta).toBe(-48);
      expect(transferOut.deltaCrates).toBe(-2);
      expect(transferOut.deltaLooseUnits).toBe(0);
      expect(transferOut.variantSku).toContain("INV-CC-350");
    });

    it("Step 6b: Filters movements by movementType=PURCHASE_RECEIPT", async () => {
      const res = await request(app)
        .get(
          `/api/v1/inventory/movements?movementType=${STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT}`,
        )
        .set("Authorization", `Bearer ${branch1AdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const movements: InventoryMovementDto[] = res.body.data;
      expect(movements.length).toBeGreaterThanOrEqual(1);
      for (const m of movements) {
        expect(m.movementType).toBe(STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT);
      }
    });

    it("Step 6c: Filters movements by variantId", async () => {
      const res = await request(app)
        .get(`/api/v1/inventory/movements?variantId=${variant2Id}`)
        .set("Authorization", `Bearer ${branch1AdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const movements: InventoryMovementDto[] = res.body.data;
      for (const m of movements) {
        expect(m.variantId).toBe(variant2Id);
      }
    });
  });
});
