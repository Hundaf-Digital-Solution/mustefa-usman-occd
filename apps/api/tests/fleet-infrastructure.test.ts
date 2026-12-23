import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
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
import { inventoryVehicleBalancesTable } from "../src/infrastructure/database/schema/inventory.schema.js";
import {
  vehicleLoadingDocumentsTable,
  vehicleLoadingLinesTable,
  vehicleReturnDocumentsTable,
  vehicleReturnLinesTable,
} from "../src/infrastructure/database/schema/fleet.schema.js";
import {
  VEHICLE_STATUS,
  VEHICLE_LOADING_STATUS,
  VEHICLE_RETURN_TYPE,
  SYSTEM_ROLES,
} from "@occd/config";
import {
  DrizzleVehicleRepository,
  DrizzleDriverRepository,
  DrizzleVehicleBalanceRepository,
  DrizzleVehicleLoadingRepository,
  DrizzleVehicleReturnRepository,
  DrizzleVehicleReadAdapter,
} from "../src/modules/fleet/infrastructure/index.js";
import { VehicleEntity } from "../src/modules/fleet/domain/vehicle.entity.js";
import { DriverEntity } from "../src/modules/fleet/domain/driver.entity.js";
import { VehicleInventoryBalanceEntity } from "../src/modules/fleet/domain/vehicle-balance.entity.js";
import {
  VehicleLoadingDocumentEntity,
  VehicleLoadingLineEntity,
} from "../src/modules/fleet/domain/vehicle-loading.entity.js";
import {
  VehicleReturnDocumentEntity,
  VehicleReturnLineEntity,
} from "../src/modules/fleet/domain/vehicle-return.entity.js";

describe("Milestone 4: Fleet Infrastructure Repositories & Database Persistence", () => {
  let isDbOnline = false;
  let testBranch: BranchRow;
  let testUserId: string;
  let testVariantId: string;

  const vehicleRepo = new DrizzleVehicleRepository(db);
  const driverRepo = new DrizzleDriverRepository(db);
  const balanceRepo = new DrizzleVehicleBalanceRepository(db);
  const loadingRepo = new DrizzleVehicleLoadingRepository(db);
  const returnRepo = new DrizzleVehicleReturnRepository(db);
  const readAdapter = new DrizzleVehicleReadAdapter(db);

  const cleanup = {
    loadingDocIds: [] as string[],
    returnDocIds: [] as string[],
    balanceVehicleIds: [] as string[],
    driverIds: [] as string[],
    vehicleIds: [] as string[],
    variantIds: [] as string[],
    productIds: [] as string[],
    brandIds: [] as string[],
    categoryIds: [] as string[],
    branchIds: [] as string[],
    userIds: [] as string[],
  };

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    expect(isDbOnline).toBe(true);

    // 1. Create isolated test branch for this test suite run
    const newBranchId = randomUUID();
    const branchCode = `FLT_${Date.now().toString().slice(-4)}_${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
    const [inserted] = await db
      .insert(branchesTable)
      .values({
        id: newBranchId,
        code: branchCode,
        name: `Fleet Test Depot ${branchCode}`,
        region: "Oromia",
        zone: "Bale",
        address: "Bale Robe Warehouse",
        isActive: true,
      })
      .returning();
    testBranch = inserted!;
    cleanup.branchIds.push(newBranchId);

    // 2. Create test user
    testUserId = randomUUID();
    await db.insert(usersTable).values({
      id: testUserId,
      fullName: "Fleet Infra Test User",
      username: `fleet_infra_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
      role: SYSTEM_ROLES.SUPER_ADMIN,
      branchId: testBranch.id,
      isActive: true,
    });
    cleanup.userIds.push(testUserId);

    // 3. Create test product & variant for loading/return items
    const catId = randomUUID();
    await db.insert(productCategoriesTable).values({
      id: catId,
      name: `Category_${Date.now()}`,
      code: `CAT_${Date.now().toString().slice(-4)}`,
    });
    cleanup.categoryIds.push(catId);

    const brandId = randomUUID();
    await db.insert(brandsTable).values({
      id: brandId,
      name: `Brand_${Date.now()}`,
      code: `BRD_${Date.now().toString().slice(-4)}`,
    });
    cleanup.brandIds.push(brandId);

    const prodId = randomUUID();
    await db.insert(productsTable).values({
      id: prodId,
      categoryId: catId,
      brandId: brandId,
      name: `Fleet Test Soft Drink ${Date.now()}`,
      code: `PRD_${Date.now().toString().slice(-4)}`,
    });
    cleanup.productIds.push(prodId);

    testVariantId = randomUUID();
    await db.insert(productVariantsTable).values({
      id: testVariantId,
      productId: prodId,
      sku: `SKU-FLT-${Date.now().toString().slice(-4)}`,
      name: "350ml RGB Glass Bottle",
      packagingType: "RGB",
      sizeVolume: "350ml",
      unitsPerCrate: 24,
      unitPrice: "30.00",
    });
    cleanup.variantIds.push(testVariantId);
  });

  afterAll(async () => {
    // Cleanup in reverse dependency order
    if (cleanup.loadingDocIds.length > 0) {
      await db
        .delete(vehicleLoadingLinesTable)
        .where(
          inArray(
            vehicleLoadingLinesTable.loadingDocumentId,
            cleanup.loadingDocIds,
          ),
        );
      await db
        .delete(vehicleLoadingDocumentsTable)
        .where(inArray(vehicleLoadingDocumentsTable.id, cleanup.loadingDocIds));
    }
    if (cleanup.returnDocIds.length > 0) {
      await db
        .delete(vehicleReturnLinesTable)
        .where(
          inArray(
            vehicleReturnLinesTable.returnDocumentId,
            cleanup.returnDocIds,
          ),
        );
      await db
        .delete(vehicleReturnDocumentsTable)
        .where(inArray(vehicleReturnDocumentsTable.id, cleanup.returnDocIds));
    }
    if (cleanup.balanceVehicleIds.length > 0) {
      await db
        .delete(inventoryVehicleBalancesTable)
        .where(
          inArray(
            inventoryVehicleBalancesTable.vehicleId,
            cleanup.balanceVehicleIds,
          ),
        );
    }
    if (cleanup.driverIds.length > 0) {
      await db
        .delete(driversTable)
        .where(inArray(driversTable.id, cleanup.driverIds));
    }
    if (cleanup.vehicleIds.length > 0) {
      await db
        .delete(vehiclesTable)
        .where(inArray(vehiclesTable.id, cleanup.vehicleIds));
    }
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
    if (cleanup.userIds.length > 0) {
      await db
        .delete(usersTable)
        .where(inArray(usersTable.id, cleanup.userIds));
    }
    if (cleanup.branchIds.length > 0) {
      await db
        .delete(branchesTable)
        .where(inArray(branchesTable.id, cleanup.branchIds));
    }
  });

  // =========================================================================
  // 1. Vehicle Repository
  // =========================================================================
  describe("DrizzleVehicleRepository", () => {
    let testVehicle: VehicleEntity;
    const vehicleCode = `TRK-${Date.now().toString().slice(-4)}`;
    const plate = `ET-3-${Date.now().toString().slice(-5)}`;

    it("should save a new vehicle", async () => {
      const entity = VehicleEntity.create({
        branchId: testBranch.id,
        code: vehicleCode,
        plateNumber: plate,
        model: "Isuzu NPR 4-Ton",
        capacityCrates: 250,
      });

      const saved = await vehicleRepo.save(entity);
      cleanup.vehicleIds.push(saved.id);

      expect(saved.id).toBe(entity.id);
      expect(saved.code).toBe(vehicleCode);
      testVehicle = saved;
    });

    it("should find vehicle by ID", async () => {
      const found = await vehicleRepo.findById(testVehicle.id);
      expect(found).not.toBeNull();
      expect(found!.id).toBe(testVehicle.id);
      expect(found!.code).toBe(vehicleCode);
      expect(found!.capacityCrates).toBe(250);
    });

    it("should find vehicle by uppercase code", async () => {
      const found = await vehicleRepo.findByCode(vehicleCode.toLowerCase());
      expect(found).not.toBeNull();
      expect(found!.id).toBe(testVehicle.id);
    });

    it("should find vehicle by plate number", async () => {
      const found = await vehicleRepo.findByPlateNumber(plate.toLowerCase());
      expect(found).not.toBeNull();
      expect(found!.id).toBe(testVehicle.id);
    });

    it("should list vehicles with filtering and pagination", async () => {
      const result = await vehicleRepo.list({
        branchId: testBranch.id,
        status: VEHICLE_STATUS.ACTIVE,
        search: vehicleCode,
        page: 1,
        limit: 10,
      });

      expect(result.items.length).toBeGreaterThan(0);
      expect(result.items.some((v) => v.id === testVehicle.id)).toBe(true);
      expect(result.total).toBeGreaterThan(0);
    });

    it("should update vehicle details on save", async () => {
      testVehicle.updateDetails({
        capacityCrates: 300,
        model: "Isuzu NPR 5-Ton Upgraded",
      });
      await vehicleRepo.save(testVehicle);

      const updated = await vehicleRepo.findById(testVehicle.id);
      expect(updated!.capacityCrates).toBe(300);
      expect(updated!.model).toBe("Isuzu NPR 5-Ton Upgraded");
    });

    it("should correctly report exists()", async () => {
      expect(await vehicleRepo.exists(testVehicle.id)).toBe(true);
      expect(await vehicleRepo.exists(randomUUID())).toBe(false);
    });
  });

  // =========================================================================
  // 2. Driver Repository
  // =========================================================================
  describe("DrizzleDriverRepository", () => {
    let testDriver: DriverEntity;
    let driverUser: string;
    let assignedVehicleId: string;
    const licenseNumber = `DL-${Date.now().toString().slice(-6)}`;

    beforeAll(async () => {
      // Driver user
      driverUser = randomUUID();
      await db.insert(usersTable).values({
        id: driverUser,
        fullName: "Test Driver Individual",
        username: `driver_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        role: SYSTEM_ROLES.DRIVER,
        branchId: testBranch.id,
        isActive: true,
      });
      cleanup.userIds.push(driverUser);

      // Vehicle for assignment
      const vehicle = VehicleEntity.create({
        branchId: testBranch.id,
        code: `TRK-DRV-${Date.now().toString().slice(-4)}`,
        plateNumber: `ET-2-${Date.now().toString().slice(-5)}`,
        capacityCrates: 200,
      });
      const savedVehicle = await vehicleRepo.save(vehicle);
      assignedVehicleId = savedVehicle.id;
      cleanup.vehicleIds.push(assignedVehicleId);
    });

    it("should save a new driver profile", async () => {
      const entity = DriverEntity.create({
        userId: driverUser,
        branchId: testBranch.id,
        licenseNumber,
        licenseExpiry: new Date("2030-01-01"),
      });

      const saved = await driverRepo.save(entity);
      cleanup.driverIds.push(saved.id);

      expect(saved.id).toBe(entity.id);
      expect(saved.licenseNumber).toBe(licenseNumber);
      testDriver = saved;
    });

    it("should find driver by ID and by user ID", async () => {
      const byId = await driverRepo.findById(testDriver.id);
      expect(byId).not.toBeNull();
      expect(byId!.userId).toBe(driverUser);

      const byUser = await driverRepo.findByUserId(driverUser);
      expect(byUser).not.toBeNull();
      expect(byUser!.id).toBe(testDriver.id);
    });

    it("should find driver by license number", async () => {
      const byLicense = await driverRepo.findByLicenseNumber(licenseNumber);
      expect(byLicense).not.toBeNull();
      expect(byLicense!.id).toBe(testDriver.id);
    });

    it("should assign vehicle, save, and find by assignedVehicleId", async () => {
      testDriver.assignVehicle({
        id: assignedVehicleId,
        branchId: testBranch.id,
        status: VEHICLE_STATUS.ACTIVE,
        isActive: true,
      });

      await driverRepo.save(testDriver);

      const byVehicle =
        await driverRepo.findByAssignedVehicleId(assignedVehicleId);
      expect(byVehicle).not.toBeNull();
      expect(byVehicle!.id).toBe(testDriver.id);
    });

    it("should list drivers with filters", async () => {
      const result = await driverRepo.list({
        branchId: testBranch.id,
        hasVehicle: true,
        page: 1,
        limit: 10,
      });

      expect(result.items.some((d) => d.id === testDriver.id)).toBe(true);
    });

    it("should correctly report exists()", async () => {
      expect(await driverRepo.exists(testDriver.id)).toBe(true);
      expect(await driverRepo.exists(randomUUID())).toBe(false);
    });
  });

  // =========================================================================
  // 3. Vehicle Balance Repository
  // =========================================================================
  describe("DrizzleVehicleBalanceRepository", () => {
    let vehicleId: string;

    beforeAll(async () => {
      const vehicle = VehicleEntity.create({
        branchId: testBranch.id,
        code: `TRK-BAL-${Date.now().toString().slice(-4)}`,
        plateNumber: `ET-5-${Date.now().toString().slice(-5)}`,
        capacityCrates: 200,
      });
      const savedVehicle = await vehicleRepo.save(vehicle);
      vehicleId = savedVehicle.id;
      cleanup.vehicleIds.push(vehicleId);
      cleanup.balanceVehicleIds.push(vehicleId);
    });

    it("should save mobile balance and retrieve it", async () => {
      const balance = VehicleInventoryBalanceEntity.create({
        vehicleId,
        variantId: testVariantId,
        quantityOnHand: 144, // 6 crates * 24
      });

      await balanceRepo.save(balance);

      const found = await balanceRepo.findByVehicleAndVariant(
        vehicleId,
        testVariantId,
      );
      expect(found).not.toBeNull();
      expect(found!.quantityOnHand).toBe(144);
    });

    it("should find balance for update inside transaction", async () => {
      await db.transaction(async (tx) => {
        const txBalanceRepo = new DrizzleVehicleBalanceRepository(tx);
        const locked = await txBalanceRepo.findByVehicleAndVariantForUpdate(
          vehicleId,
          testVariantId,
        );
        expect(locked).not.toBeNull();
        expect(locked!.quantityOnHand).toBe(144);

        locked!.credit(24);
        await txBalanceRepo.save(locked!);
      });

      const updated = await balanceRepo.findByVehicleAndVariant(
        vehicleId,
        testVariantId,
      );
      expect(updated!.quantityOnHand).toBe(168);
    });

    it("should find multiple balances for update", async () => {
      await db.transaction(async (tx) => {
        const txBalanceRepo = new DrizzleVehicleBalanceRepository(tx);
        const map = await txBalanceRepo.findManyByVehicleAndVariantsForUpdate(
          vehicleId,
          [testVariantId],
        );
        expect(map.has(testVariantId)).toBe(true);
        expect(map.get(testVariantId)!.quantityOnHand).toBe(168);
      });
    });

    it("should calculate total units on vehicle", async () => {
      const totalUnits = await balanceRepo.getTotalUnitsOnVehicle(vehicleId);
      expect(totalUnits).toBe(168);
    });

    it("should list balances by vehicle", async () => {
      const balances = await balanceRepo.listByVehicle(vehicleId);
      expect(balances.length).toBe(1);
      expect(balances[0]!.variantId).toBe(testVariantId);
    });
  });

  // =========================================================================
  // 4. Vehicle Loading Repository
  // =========================================================================
  describe("DrizzleVehicleLoadingRepository", () => {
    let vehicleId: string;
    let driverId: string;

    beforeAll(async () => {
      const v = await vehicleRepo.save(
        VehicleEntity.create({
          branchId: testBranch.id,
          code: `TRK-LOD-${Date.now().toString().slice(-4)}`,
          plateNumber: `ET-6-${Date.now().toString().slice(-5)}`,
          capacityCrates: 200,
        }),
      );
      vehicleId = v.id;
      cleanup.vehicleIds.push(vehicleId);

      const d = await driverRepo.save(
        DriverEntity.create({
          userId: testUserId,
          branchId: testBranch.id,
          licenseNumber: `DL-LOD-${Date.now().toString().slice(-4)}`,
        }),
      );
      driverId = d.id;
      cleanup.driverIds.push(driverId);
    });

    it("should generate next loading document number", async () => {
      const docNum = await loadingRepo.generateNextDocumentNumber(
        testBranch.code,
      );
      expect(docNum).toMatch(
        new RegExp(`^VLD-${testBranch.code}-\\d{8}-\\d{4}$`),
      );
    });

    it("should save loading document with lines and retrieve it", async () => {
      const docNum = await loadingRepo.generateNextDocumentNumber(
        testBranch.code,
      );
      const doc = VehicleLoadingDocumentEntity.create({
        documentNumber: docNum,
        branchId: testBranch.id,
        vehicleId,
        driverId,
        loadedByUserId: testUserId,
      });

      const line = VehicleLoadingLineEntity.create({
        loadingDocumentId: doc.id,
        variantId: testVariantId,
        crates: 10,
        looseUnits: 0,
        unitsPerCrate: 24,
      });

      doc.setLines([line]);
      await loadingRepo.save(doc);
      cleanup.loadingDocIds.push(doc.id);

      const retrieved = await loadingRepo.findById(doc.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved!.documentNumber).toBe(docNum);
      expect(retrieved!.lines.length).toBe(1);
      expect(retrieved!.lines[0]!.crates).toBe(10);
      expect(retrieved!.lines[0]!.totalUnits).toBe(240);
    });

    it("should find loading document by document number and list by branch", async () => {
      const doc = cleanup.loadingDocIds[0]!;
      const existing = await loadingRepo.findById(doc);
      expect(existing).not.toBeNull();

      const byNum = await loadingRepo.findByDocumentNumber(
        existing!.documentNumber,
      );
      expect(byNum).not.toBeNull();
      expect(byNum!.id).toBe(doc);

      const listResult = await loadingRepo.list({
        branchId: testBranch.id,
        vehicleId,
        status: VEHICLE_LOADING_STATUS.DRAFT,
      });
      expect(listResult.items.some((d) => d.id === doc)).toBe(true);
    });
  });

  // =========================================================================
  // 5. Vehicle Return Repository
  // =========================================================================
  describe("DrizzleVehicleReturnRepository", () => {
    let vehicleId: string;
    let driverId: string;

    beforeAll(async () => {
      const v = await vehicleRepo.save(
        VehicleEntity.create({
          branchId: testBranch.id,
          code: `TRK-RET-${Date.now().toString().slice(-4)}`,
          plateNumber: `ET-7-${Date.now().toString().slice(-5)}`,
          capacityCrates: 200,
        }),
      );
      vehicleId = v.id;
      cleanup.vehicleIds.push(vehicleId);

      const returnDriverUser = randomUUID();
      await db.insert(usersTable).values({
        id: returnDriverUser,
        fullName: "Return Driver Individual",
        username: `ret_driver_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        role: SYSTEM_ROLES.DRIVER,
        branchId: testBranch.id,
        isActive: true,
      });
      cleanup.userIds.push(returnDriverUser);

      const d = await driverRepo.save(
        DriverEntity.create({
          userId: returnDriverUser,
          branchId: testBranch.id,
          licenseNumber: `DL-RET-${Date.now().toString().slice(-4)}`,
        }),
      );
      driverId = d.id;
      cleanup.driverIds.push(driverId);
    });

    it("should generate next return document number", async () => {
      const docNum = await returnRepo.generateNextDocumentNumber(
        testBranch.code,
      );
      expect(docNum).toMatch(
        new RegExp(`^VRD-${testBranch.code}-\\d{8}-\\d{4}$`),
      );
    });

    it("should save return document with saleable and damaged lines", async () => {
      const docNum = await returnRepo.generateNextDocumentNumber(
        testBranch.code,
      );
      const docId = randomUUID();

      const lineSaleable = VehicleReturnLineEntity.create({
        returnDocumentId: docId,
        variantId: testVariantId,
        returnType: VEHICLE_RETURN_TYPE.SALEABLE,
        crates: 2,
        looseUnits: 0,
        unitsPerCrate: 24,
      });

      const lineDamaged = VehicleReturnLineEntity.create({
        returnDocumentId: docId,
        variantId: testVariantId,
        returnType: VEHICLE_RETURN_TYPE.DAMAGED,
        crates: 0,
        looseUnits: 3,
        unitsPerCrate: 24,
      });

      const doc = VehicleReturnDocumentEntity.create({
        id: docId,
        documentNumber: docNum,
        branchId: testBranch.id,
        vehicleId,
        driverId,
        receivedByUserId: testUserId,
        lines: [lineSaleable, lineDamaged],
      });

      await returnRepo.save(doc);
      cleanup.returnDocIds.push(doc.id);

      const retrieved = await returnRepo.findById(doc.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved!.totalSaleableUnits).toBe(48);
      expect(retrieved!.totalDamagedUnits).toBe(3);
      expect(retrieved!.lines.length).toBe(2);
    });

    it("should find return document by document number and list", async () => {
      const doc = cleanup.returnDocIds[0]!;
      const existing = await returnRepo.findById(doc);

      const byNum = await returnRepo.findByDocumentNumber(
        existing!.documentNumber,
      );
      expect(byNum).not.toBeNull();
      expect(byNum!.id).toBe(doc);

      const listResult = await returnRepo.list({
        branchId: testBranch.id,
        vehicleId,
      });
      expect(listResult.items.some((d) => d.id === doc)).toBe(true);
    });
  });

  // =========================================================================
  // 6. Vehicle Read Adapter
  // =========================================================================
  describe("DrizzleVehicleReadAdapter", () => {
    let vehicleId: string;
    let driverUserId: string;
    let driverEntityId: string;

    beforeAll(async () => {
      driverUserId = randomUUID();
      await db.insert(usersTable).values({
        id: driverUserId,
        fullName: "Adapter Driver Individual",
        username: `adapter_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        role: SYSTEM_ROLES.DRIVER,
        branchId: testBranch.id,
        isActive: true,
      });
      cleanup.userIds.push(driverUserId);

      const v = await vehicleRepo.save(
        VehicleEntity.create({
          branchId: testBranch.id,
          code: `TRK-ADP-${Date.now().toString().slice(-4)}`,
          plateNumber: `ET-8-${Date.now().toString().slice(-5)}`,
          capacityCrates: 200,
        }),
      );
      vehicleId = v.id;
      cleanup.vehicleIds.push(vehicleId);
      cleanup.balanceVehicleIds.push(vehicleId);

      const d = await driverRepo.save(
        DriverEntity.create({
          userId: driverUserId,
          branchId: testBranch.id,
          assignedVehicleId: vehicleId,
          licenseNumber: `DL-ADP-${Date.now().toString().slice(-4)}`,
        }),
      );
      driverEntityId = d.id;
      cleanup.driverIds.push(driverEntityId);

      // Seed stock
      await balanceRepo.save(
        VehicleInventoryBalanceEntity.create({
          vehicleId,
          variantId: testVariantId,
          quantityOnHand: 72,
        }),
      );
    });

    it("should get vehicle by ID", async () => {
      const v = await readAdapter.getVehicleById(vehicleId);
      expect(v).not.toBeNull();
      expect(v!.id).toBe(vehicleId);
      expect(v!.capacityCrates).toBe(200);
      expect(v!.status).toBe(VEHICLE_STATUS.ACTIVE);
    });

    it("should get driver by userId and by entity ID", async () => {
      const byUser = await readAdapter.getDriverByUserId(driverUserId);
      expect(byUser).not.toBeNull();
      expect(byUser!.id).toBe(driverEntityId);

      const byId = await readAdapter.getDriverById(driverEntityId);
      expect(byId).not.toBeNull();
      expect(byId!.userId).toBe(driverUserId);
    });

    it("should get vehicle balance for specific variant", async () => {
      const balance = await readAdapter.getVehicleBalance(
        vehicleId,
        testVariantId,
      );
      expect(balance).toBe(72);

      const nonExistent = await readAdapter.getVehicleBalance(
        vehicleId,
        randomUUID(),
      );
      expect(nonExistent).toBe(0);
    });

    it("should get all vehicle balances", async () => {
      const balances = await readAdapter.getVehicleBalances(vehicleId);
      expect(balances.length).toBe(1);
      expect(balances[0]!.variantId).toBe(testVariantId);
      expect(balances[0]!.quantityOnHand).toBe(72);
    });

    it("should check if vehicle is available for loading", async () => {
      const activeCheck =
        await readAdapter.isVehicleAvailableForLoading(vehicleId);
      expect(activeCheck.available).toBe(true);

      const missingCheck =
        await readAdapter.isVehicleAvailableForLoading(randomUUID());
      expect(missingCheck.available).toBe(false);
      expect(missingCheck.reason).toBe("Vehicle not found");
    });
  });
});
