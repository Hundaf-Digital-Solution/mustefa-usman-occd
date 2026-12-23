import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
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
import { STOCK_MOVEMENT_TYPES, SYSTEM_ROLES } from "@occd/config";
import { DrizzleWarehouseBalanceRepository } from "../src/modules/inventory/infrastructure/drizzle-warehouse-balance.repository.js";
import { DrizzleInventoryMovementRepository } from "../src/modules/inventory/infrastructure/drizzle-inventory-movement.repository.js";
import { DrizzleInventoryTransactionAdapter } from "../src/modules/inventory/infrastructure/drizzle-inventory-transaction.adapter.js";
import { DrizzleInventoryReadAdapter } from "../src/modules/inventory/infrastructure/drizzle-inventory-read.adapter.js";
import { WarehouseInventoryBalanceEntity } from "../src/modules/inventory/domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../src/modules/inventory/domain/inventory-movement.entity.js";

describe("Milestone 3: Inventory Infrastructure Repositories & Transactions", () => {
  let isDbOnline = false;
  let testBranch: BranchRow;
  let testUserId: string;

  const balanceRepo = new DrizzleWarehouseBalanceRepository(db);
  const movementRepo = new DrizzleInventoryMovementRepository(db);
  const transactionAdapter = new DrizzleInventoryTransactionAdapter(db);
  const readAdapter = new DrizzleInventoryReadAdapter(db);

  const cleanup = {
    balanceIds: [] as string[],
    movementIds: [] as string[],
    variantIds: [] as string[],
    productIds: [] as string[],
    brandIds: [] as string[],
    categoryIds: [] as string[],
    branchIds: [] as string[],
    userIds: [] as string[],
  };

  let testVariantId1: string;
  let testVariantId2: string;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    expect(isDbOnline).toBe(true);

    // 1. Get or create a test branch
    const existingBranch = await db.query.branchesTable.findFirst();
    if (existingBranch) {
      testBranch = existingBranch;
    } else {
      const newBranchId = randomUUID();
      const [inserted] = await db
        .insert(branchesTable)
        .values({
          id: newBranchId,
          code: `TEST_BRANCH_${Date.now()}`,
          name: "Test Branch Depot",
          region: "Oromia",
          zone: "Bale",
          address: "Test Depot",
          isActive: true,
        })
        .returning();
      testBranch = inserted!;
      cleanup.branchIds.push(newBranchId);
    }

    // 2. Always create a dedicated test user for this suite
    testUserId = randomUUID();
    await db.insert(usersTable).values({
      id: testUserId,
      fullName: "Inventory Infra Test User",
      username: `inv_infra_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
      role: SYSTEM_ROLES.SUPER_ADMIN,
      isActive: true,
    });
    cleanup.userIds.push(testUserId);

    // 3. Create test category, brand, product, and variants
    const categoryId = randomUUID();
    await db.insert(productCategoriesTable).values({
      id: categoryId,
      code: `CAT_INV_${Date.now()}`,
      name: "Inventory Test Category",
      isActive: true,
    });
    cleanup.categoryIds.push(categoryId);

    const brandId = randomUUID();
    await db.insert(brandsTable).values({
      id: brandId,
      code: `BRD_INV_${Date.now()}`,
      name: "Inventory Test Brand",
      isActive: true,
    });
    cleanup.brandIds.push(brandId);

    const productId = randomUUID();
    await db.insert(productsTable).values({
      id: productId,
      categoryId,
      brandId,
      code: `PRD_INV_${Date.now()}`,
      name: "Inventory Test Drink",
      isActive: true,
    });
    cleanup.productIds.push(productId);

    testVariantId1 = randomUUID();
    await db.insert(productVariantsTable).values({
      id: testVariantId1,
      productId,
      sku: `SKU-INV-1-${Date.now()}`,
      name: "Test Variant 350ml RGB",
      sizeVolume: "350ml",
      packagingType: "RGB",
      unitsPerCrate: 24,
      unitPrice: "25.00",
      isActive: true,
    });
    cleanup.variantIds.push(testVariantId1);

    testVariantId2 = randomUUID();
    await db.insert(productVariantsTable).values({
      id: testVariantId2,
      productId,
      sku: `SKU-INV-2-${Date.now()}`,
      name: "Test Variant 500ml PET",
      sizeVolume: "500ml",
      packagingType: "PET",
      unitsPerCrate: 12,
      unitPrice: "35.00",
      isActive: true,
    });
    cleanup.variantIds.push(testVariantId2);
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    for (const id of cleanup.movementIds) {
      await db
        .delete(inventoryMovementsTable)
        .where(eq(inventoryMovementsTable.id, id));
    }
    for (const id of cleanup.balanceIds) {
      await db
        .delete(inventoryWarehouseBalancesTable)
        .where(eq(inventoryWarehouseBalancesTable.id, id));
    }
    for (const id of cleanup.variantIds) {
      await db
        .delete(productVariantsTable)
        .where(eq(productVariantsTable.id, id));
    }
    for (const id of cleanup.productIds) {
      await db.delete(productsTable).where(eq(productsTable.id, id));
    }
    for (const id of cleanup.brandIds) {
      await db.delete(brandsTable).where(eq(brandsTable.id, id));
    }
    for (const id of cleanup.categoryIds) {
      await db
        .delete(productCategoriesTable)
        .where(eq(productCategoriesTable.id, id));
    }
    for (const id of cleanup.userIds) {
      await db.delete(usersTable).where(eq(usersTable.id, id));
    }
    for (const id of cleanup.branchIds) {
      await db.delete(branchesTable).where(eq(branchesTable.id, id));
    }
  });

  // =========================================================================
  // 1. Warehouse Balance Repository
  // =========================================================================
  describe("DrizzleWarehouseBalanceRepository", () => {
    it("should save and retrieve a warehouse balance entity", async () => {
      const balance = WarehouseInventoryBalanceEntity.create({
        branchId: testBranch.id,
        variantId: testVariantId1,
        quantityOnHand: 240,
        quantityReserved: 24,
      });
      cleanup.balanceIds.push(balance.id);

      await balanceRepo.save(balance);

      const retrieved = await balanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      expect(retrieved).not.toBeNull();
      expect(retrieved!.id).toBe(balance.id);
      expect(retrieved!.branchId).toBe(testBranch.id);
      expect(retrieved!.variantId).toBe(testVariantId1);
      expect(retrieved!.quantityOnHand).toBe(240);
      expect(retrieved!.quantityReserved).toBe(24);
      expect(retrieved!.availableQuantity).toBe(216);
    });

    it("should update existing balance on save (upsert behavior)", async () => {
      const existing = await balanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      expect(existing).not.toBeNull();

      existing!.applyDelta(48); // 240 + 48 = 288
      await balanceRepo.save(existing!);

      const updated = await balanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      expect(updated).not.toBeNull();
      expect(updated!.quantityOnHand).toBe(288);
      expect(updated!.availableQuantity).toBe(264);
    });

    it("should lock row with findByBranchAndVariantForUpdate in a transaction", async () => {
      await db.transaction(async (tx) => {
        const repo = new DrizzleWarehouseBalanceRepository(tx);
        const locked = await repo.findByBranchAndVariantForUpdate(
          testBranch.id,
          testVariantId1,
        );
        expect(locked).not.toBeNull();
        expect(locked!.variantId).toBe(testVariantId1);
      });
    });

    it("should batch lock rows with findManyByBranchAndVariantsForUpdate", async () => {
      // Create second balance
      const balance2 = WarehouseInventoryBalanceEntity.create({
        branchId: testBranch.id,
        variantId: testVariantId2,
        quantityOnHand: 120,
      });
      cleanup.balanceIds.push(balance2.id);
      await balanceRepo.save(balance2);

      await db.transaction(async (tx) => {
        const repo = new DrizzleWarehouseBalanceRepository(tx);
        const map = await repo.findManyByBranchAndVariantsForUpdate(
          testBranch.id,
          [testVariantId1, testVariantId2],
        );

        expect(map.size).toBe(2);
        expect(map.get(testVariantId1)?.quantityOnHand).toBe(288);
        expect(map.get(testVariantId2)?.quantityOnHand).toBe(120);
      });
    });

    it("should list balances by branch with pagination", async () => {
      const result = await balanceRepo.listByBranch(testBranch.id, {
        page: 1,
        limit: 10,
      });

      expect(result.total).toBeGreaterThanOrEqual(2);
      expect(result.items.length).toBeGreaterThanOrEqual(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
      expect(result.totalPages).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // 2. Inventory Movement Repository
  // =========================================================================
  describe("DrizzleInventoryMovementRepository", () => {
    it("should save and retrieve an immutable movement entry", async () => {
      const movement = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        variantId: testVariantId1,
        quantityDelta: 240,
        destinationBranchId: testBranch.id,
        performedByUserId: testUserId,
        referenceType: "FACTORY_RECEIPT",
        referenceId: randomUUID(),
        batchNumber: "LOT-TEST-001",
        notes: "Test factory delivery arrival",
      });
      cleanup.movementIds.push(movement.id);

      await movementRepo.save(movement);

      const retrieved = await movementRepo.findById(movement.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved!.id).toBe(movement.id);
      expect(retrieved!.movementType).toBe(
        STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
      );
      expect(retrieved!.quantityDelta).toBe(240);
      expect(retrieved!.destinationBranchId).toBe(testBranch.id);
      expect(retrieved!.notes).toBe("Test factory delivery arrival");
    });

    it("should batch save movement entries", async () => {
      const m1 = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
        variantId: testVariantId1,
        quantityDelta: 10,
        destinationBranchId: testBranch.id,
        performedByUserId: testUserId,
        notes: "Batch adjustment 1",
      });
      const m2 = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
        variantId: testVariantId2,
        quantityDelta: 12,
        destinationBranchId: testBranch.id,
        performedByUserId: testUserId,
        notes: "Batch adjustment 2",
      });
      cleanup.movementIds.push(m1.id, m2.id);

      await movementRepo.saveBatch([m1, m2]);

      const retrieved1 = await movementRepo.findById(m1.id);
      const retrieved2 = await movementRepo.findById(m2.id);
      expect(retrieved1).not.toBeNull();
      expect(retrieved2).not.toBeNull();
    });

    it("should list movements with filtering by branch and movementType", async () => {
      const result = await movementRepo.list({
        branchId: testBranch.id,
        movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        page: 1,
        limit: 10,
      });

      expect(result.total).toBeGreaterThanOrEqual(1);
      expect(
        result.items.every(
          (m) => m.movementType === STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        ),
      ).toBe(true);
    });
  });

  // =========================================================================
  // 3. Transaction Adapter & Atomic Consistency
  // =========================================================================
  describe("DrizzleInventoryTransactionAdapter", () => {
    it("should commit balance update and movement log atomically", async () => {
      const movementId = randomUUID();
      cleanup.movementIds.push(movementId);

      await transactionAdapter.runInTransaction(async (uow) => {
        const balance =
          await uow.warehouseBalances.findByBranchAndVariantForUpdate(
            testBranch.id,
            testVariantId1,
          );
        expect(balance).not.toBeNull();

        balance!.applyDelta(24);
        await uow.warehouseBalances.save(balance!);

        const movement = InventoryMovementEntity.create({
          id: movementId,
          movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
          variantId: testVariantId1,
          quantityDelta: 24,
          destinationBranchId: testBranch.id,
          performedByUserId: testUserId,
          notes: "Atomic transaction commit test",
        });
        await uow.movements.save(movement);
      });

      // Verify both persisted
      const balanceAfter = await balanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      const movementAfter = await movementRepo.findById(movementId);

      expect(balanceAfter).not.toBeNull();
      expect(movementAfter).not.toBeNull();
      expect(movementAfter!.id).toBe(movementId);
    });

    it("should roll back both balance update and movement log on failure", async () => {
      const balanceBefore = await balanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      const initialQty = balanceBefore!.quantityOnHand;

      const failedMovementId = randomUUID();
      cleanup.movementIds.push(failedMovementId);

      await expect(
        transactionAdapter.runInTransaction(async (uow) => {
          const balance =
            await uow.warehouseBalances.findByBranchAndVariantForUpdate(
              testBranch.id,
              testVariantId1,
            );

          balance!.applyDelta(100);
          await uow.warehouseBalances.save(balance!);

          const movement = InventoryMovementEntity.create({
            id: failedMovementId,
            movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
            variantId: testVariantId1,
            quantityDelta: 100,
            destinationBranchId: testBranch.id,
            performedByUserId: testUserId,
            notes: "Will fail",
          });
          await uow.movements.save(movement);

          // Force transaction failure
          throw new Error("Simulated database failure during transaction");
        }),
      ).rejects.toThrow("Simulated database failure during transaction");

      // Verify balance did NOT change
      const balanceAfter = await balanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      expect(balanceAfter!.quantityOnHand).toBe(initialQty);

      // Verify movement was NOT inserted
      const movementAfter = await movementRepo.findById(failedMovementId);
      expect(movementAfter).toBeNull();
    });
  });

  // =========================================================================
  // 4. Inventory Read Adapter
  // =========================================================================
  describe("DrizzleInventoryReadAdapter", () => {
    it("should return available stock for a variant", async () => {
      const balance = await balanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      expect(balance).not.toBeNull();

      const available = await readAdapter.getAvailableStock(
        testBranch.id,
        testVariantId1,
      );
      expect(available).toBe(balance!.availableQuantity);
    });

    it("should check stock availability accurately", async () => {
      const isAvailable = await readAdapter.checkStockAvailability(
        testBranch.id,
        [{ variantId: testVariantId1, quantity: 10 }],
      );
      expect(isAvailable).toBe(true);

      const isUnavailable = await readAdapter.checkStockAvailability(
        testBranch.id,
        [{ variantId: testVariantId1, quantity: 999999 }],
      );
      expect(isUnavailable).toBe(false);
    });

    it("should return batch warehouse balances", async () => {
      const list = await readAdapter.getWarehouseBalances(testBranch.id, [
        testVariantId1,
        testVariantId2,
      ]);

      expect(list.length).toBe(2);
      const v1 = list.find((item) => item.variantId === testVariantId1);
      const v2 = list.find((item) => item.variantId === testVariantId2);
      expect(v1).toBeDefined();
      expect(v2).toBeDefined();
      expect(v1!.availableQuantity).toBeGreaterThan(0);
    });
  });
});
