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
  VEHICLE_STATUS,
  VEHICLE_RETURN_TYPE,
  SYSTEM_ROLES,
} from "@occd/config";
import {
  DrizzleVehicleRepository,
  DrizzleDriverRepository,
  DrizzleVehicleBalanceRepository,
  DrizzleVehicleLoadingRepository,
  DrizzleVehicleReturnRepository,
  DrizzleUserReadAdapter,
} from "../src/modules/fleet/infrastructure/index.js";
import { DrizzleWarehouseBalanceRepository } from "../src/modules/inventory/infrastructure/drizzle-warehouse-balance.repository.js";
import { DrizzleBranchReadAdapter } from "../src/modules/inventory/infrastructure/drizzle-branch-read.adapter.js";
import { DrizzleProductReadAdapter } from "../src/modules/products/infrastructure/drizzle-product-read.adapter.js";
import {
  RegisterVehicleUseCase,
  UpdateVehicleUseCase,
  GetVehicleUseCase,
  ListVehiclesUseCase,
  AssignDriverUseCase,
  UnassignDriverUseCase,
  ListDriversUseCase,
  RecordVehicleLoadingUseCase,
  RecordVehicleReturnUseCase,
  ListVehicleBalancesUseCase,
  ListVehicleLoadingsUseCase,
  ListVehicleReturnsUseCase,
} from "../src/modules/fleet/application/use-cases/index.js";
import { WarehouseInventoryBalanceEntity } from "../src/modules/inventory/domain/warehouse-balance.entity.js";
import { DriverEntity } from "../src/modules/fleet/domain/driver.entity.js";
import { VehicleInventoryBalanceEntity } from "../src/modules/fleet/domain/vehicle-balance.entity.js";
import {
  ConflictError,
  NotFoundError,
  BusinessRuleError,
} from "../src/shared/errors/app-error.js";

describe("Milestone 4: Fleet Application Use Cases Test Suite", () => {
  let isDbOnline = false;
  let testBranch: BranchRow;
  let testUserId: string;
  let testVariantId1: string;
  let testVariantId2: string;

  const vehicleRepo = new DrizzleVehicleRepository(db);
  const driverRepo = new DrizzleDriverRepository(db);
  const balanceRepo = new DrizzleVehicleBalanceRepository(db);
  const loadingRepo = new DrizzleVehicleLoadingRepository(db);
  const returnRepo = new DrizzleVehicleReturnRepository(db);
  const warehouseBalanceRepo = new DrizzleWarehouseBalanceRepository(db);
  const branchReadPort = new DrizzleBranchReadAdapter(db);
  const productReadPort = new DrizzleProductReadAdapter(db);
  const userReadPort = new DrizzleUserReadAdapter(db);

  // Use cases
  const registerVehicleUC = new RegisterVehicleUseCase(
    vehicleRepo,
    branchReadPort,
  );
  const updateVehicleUC = new UpdateVehicleUseCase(
    vehicleRepo,
    balanceRepo,
    driverRepo,
    branchReadPort,
  );
  const getVehicleUC = new GetVehicleUseCase(
    vehicleRepo,
    driverRepo,
    branchReadPort,
  );
  const listVehiclesUC = new ListVehiclesUseCase(
    vehicleRepo,
    driverRepo,
    branchReadPort,
  );
  const assignDriverUC = new AssignDriverUseCase(
    driverRepo,
    vehicleRepo,
    branchReadPort,
    userReadPort,
  );
  const unassignDriverUC = new UnassignDriverUseCase(
    driverRepo,
    balanceRepo,
    branchReadPort,
    userReadPort,
  );
  const listDriversUC = new ListDriversUseCase(
    driverRepo,
    vehicleRepo,
    branchReadPort,
    userReadPort,
  );
  const recordLoadingUC = new RecordVehicleLoadingUseCase(
    db,
    branchReadPort,
    productReadPort,
  );
  const recordReturnUC = new RecordVehicleReturnUseCase(
    db,
    branchReadPort,
    productReadPort,
  );
  const listBalancesUC = new ListVehicleBalancesUseCase(
    vehicleRepo,
    balanceRepo,
    productReadPort,
  );
  const listLoadingsUC = new ListVehicleLoadingsUseCase(
    loadingRepo,
    vehicleRepo,
    driverRepo,
    branchReadPort,
    productReadPort,
    userReadPort,
  );
  const listReturnsUC = new ListVehicleReturnsUseCase(
    returnRepo,
    vehicleRepo,
    driverRepo,
    branchReadPort,
    productReadPort,
    userReadPort,
  );

  const cleanup = {
    loadingDocIds: [] as string[],
    returnDocIds: [] as string[],
    movementRefIds: [] as string[],
    vehicleIds: [] as string[],
    driverIds: [] as string[],
    warehouseBalanceIds: [] as string[],
    variantIds: [] as string[],
    productIds: [] as string[],
    brandIds: [] as string[],
    categoryIds: [] as string[],
    userIds: [] as string[],
    branchIds: [] as string[],
  };

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    expect(isDbOnline).toBe(true);

    // 1. Get or create test branch
    const existingBranch = await db.query.branchesTable.findFirst();
    if (existingBranch) {
      testBranch = existingBranch;
    } else {
      const newBranchId = randomUUID();
      const [inserted] = await db
        .insert(branchesTable)
        .values({
          id: newBranchId,
          code: `ROBE_${Date.now()}`,
          name: "Bale Robe Warehouse Depot",
          region: "Oromia",
          zone: "Bale",
          address: "Bale Robe Main Depot",
          isActive: true,
        })
        .returning();
      testBranch = inserted!;
      cleanup.branchIds.push(newBranchId);
    }

    // 2. Create test user
    testUserId = randomUUID();
    await db.insert(usersTable).values({
      id: testUserId,
      fullName: "Fleet UseCase Test User",
      username: `fleet_uc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
      role: SYSTEM_ROLES.SUPER_ADMIN,
      branchId: testBranch.id,
      isActive: true,
    });
    cleanup.userIds.push(testUserId);

    // 3. Create products and variants
    const catId = randomUUID();
    await db.insert(productCategoriesTable).values({
      id: catId,
      name: `Cat_${Date.now()}`,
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
      name: `Coca-Cola Bottle ${Date.now()}`,
      code: `PRD_${Date.now().toString().slice(-4)}`,
    });
    cleanup.productIds.push(prodId);

    testVariantId1 = randomUUID();
    await db.insert(productVariantsTable).values({
      id: testVariantId1,
      productId: prodId,
      sku: `SKU-RGB-350-${Date.now().toString().slice(-4)}`,
      name: "350ml RGB Glass Bottle",
      packagingType: "RGB",
      sizeVolume: "350ml",
      unitsPerCrate: 24,
      unitPrice: "35.00",
    });
    cleanup.variantIds.push(testVariantId1);

    testVariantId2 = randomUUID();
    await db.insert(productVariantsTable).values({
      id: testVariantId2,
      productId: prodId,
      sku: `SKU-PET-500-${Date.now().toString().slice(-4)}`,
      name: "500ml PET Plastic Bottle",
      packagingType: "PET",
      sizeVolume: "500ml",
      unitsPerCrate: 12,
      unitPrice: "45.00",
    });
    cleanup.variantIds.push(testVariantId2);

    // Seed initial warehouse inventory for testing loadings
    const wb1 = WarehouseInventoryBalanceEntity.create({
      branchId: testBranch.id,
      variantId: testVariantId1,
      quantityOnHand: 480, // 20 crates * 24
    });
    await warehouseBalanceRepo.save(wb1);
    cleanup.warehouseBalanceIds.push(wb1.id);

    const wb2 = WarehouseInventoryBalanceEntity.create({
      branchId: testBranch.id,
      variantId: testVariantId2,
      quantityOnHand: 240, // 20 crates * 12
    });
    await warehouseBalanceRepo.save(wb2);
    cleanup.warehouseBalanceIds.push(wb2.id);
  });

  afterAll(async () => {
    // Teardown
    try {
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
          .where(
            inArray(vehicleLoadingDocumentsTable.id, cleanup.loadingDocIds),
          );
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
      if (cleanup.vehicleIds.length > 0) {
        await db
          .delete(vehicleReturnLinesTable)
          .where(
            inArray(
              vehicleReturnLinesTable.returnDocumentId,
              db
                .select({ id: vehicleReturnDocumentsTable.id })
                .from(vehicleReturnDocumentsTable)
                .where(
                  inArray(
                    vehicleReturnDocumentsTable.vehicleId,
                    cleanup.vehicleIds,
                  ),
                ),
            ),
          );
        await db
          .delete(vehicleReturnDocumentsTable)
          .where(
            inArray(vehicleReturnDocumentsTable.vehicleId, cleanup.vehicleIds),
          );
        await db
          .delete(vehicleLoadingLinesTable)
          .where(
            inArray(
              vehicleLoadingLinesTable.loadingDocumentId,
              db
                .select({ id: vehicleLoadingDocumentsTable.id })
                .from(vehicleLoadingDocumentsTable)
                .where(
                  inArray(
                    vehicleLoadingDocumentsTable.vehicleId,
                    cleanup.vehicleIds,
                  ),
                ),
            ),
          );
        await db
          .delete(vehicleLoadingDocumentsTable)
          .where(
            inArray(vehicleLoadingDocumentsTable.vehicleId, cleanup.vehicleIds),
          );
      }
      if (cleanup.movementRefIds.length > 0) {
        await db
          .delete(inventoryMovementsTable)
          .where(
            inArray(
              inventoryMovementsTable.referenceId,
              cleanup.movementRefIds,
            ),
          );
      }
      if (cleanup.vehicleIds.length > 0) {
        await db
          .delete(inventoryVehicleBalancesTable)
          .where(
            inArray(
              inventoryVehicleBalancesTable.vehicleId,
              cleanup.vehicleIds,
            ),
          );
        await db
          .delete(driversTable)
          .where(inArray(driversTable.assignedVehicleId, cleanup.vehicleIds));
        await db
          .delete(vehiclesTable)
          .where(inArray(vehiclesTable.id, cleanup.vehicleIds));
      }
      if (cleanup.driverIds.length > 0) {
        await db
          .delete(driversTable)
          .where(inArray(driversTable.id, cleanup.driverIds));
      }
    } catch (e) {
      console.warn("Cleanup warning:", e);
    }
    if (cleanup.warehouseBalanceIds.length > 0) {
      await db
        .delete(inventoryWarehouseBalancesTable)
        .where(
          inArray(
            inventoryWarehouseBalancesTable.id,
            cleanup.warehouseBalanceIds,
          ),
        );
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
  // 1. Vehicle Registration & Profile Use Cases
  // =========================================================================
  describe("Vehicle Registration & Profile Use Cases", () => {
    let createdVehicleId: string;
    const code = `TRK-UC-${Date.now().toString().slice(-4)}`;
    const plate = `ET-3-UC-${Date.now().toString().slice(-4)}`;

    it("should register a new vehicle with valid input", async () => {
      const result = await registerVehicleUC.execute({
        branchId: testBranch.id,
        code,
        plateNumber: plate,
        model: "Isuzu Forward 8-Ton",
        capacityCrates: 400,
      });

      expect(result.id).toBeDefined();
      expect(result.code).toBe(code);
      expect(result.plateNumber).toBe(plate);
      expect(result.capacityCrates).toBe(400);
      expect(result.status).toBe(VEHICLE_STATUS.ACTIVE);
      expect(result.branchName).toBe(testBranch.name);

      createdVehicleId = result.id;
      cleanup.vehicleIds.push(createdVehicleId);
    });

    it("should reject duplicate vehicle code", async () => {
      await expect(
        registerVehicleUC.execute({
          branchId: testBranch.id,
          code, // Duplicate code
          plateNumber: `ET-DIFF-${Date.now().toString().slice(-4)}`,
          capacityCrates: 200,
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should reject duplicate plate number", async () => {
      await expect(
        registerVehicleUC.execute({
          branchId: testBranch.id,
          code: `TRK-DIFF-${Date.now().toString().slice(-4)}`,
          plateNumber: plate, // Duplicate plate
          capacityCrates: 200,
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should reject invalid branch ID", async () => {
      await expect(
        registerVehicleUC.execute({
          branchId: randomUUID(),
          code: `TRK-INV-${Date.now().toString().slice(-4)}`,
          plateNumber: `ET-INV-${Date.now().toString().slice(-4)}`,
          capacityCrates: 200,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it("should update vehicle details", async () => {
      const updated = await updateVehicleUC.execute(createdVehicleId, {
        capacityCrates: 450,
        model: "Isuzu Forward 8-Ton Turbo",
      });

      expect(updated.capacityCrates).toBe(450);
      expect(updated.model).toBe("Isuzu Forward 8-Ton Turbo");
    });

    it("should get vehicle by ID with enrichment", async () => {
      const vehicle = await getVehicleUC.execute(createdVehicleId);
      expect(vehicle.id).toBe(createdVehicleId);
      expect(vehicle.code).toBe(code);
      expect(vehicle.branchName).toBe(testBranch.name);
    });

    it("should list vehicles with pagination and filters", async () => {
      const list = await listVehiclesUC.execute({
        branchId: testBranch.id,
        search: code,
        page: 1,
        limit: 10,
      });

      expect(list.data.length).toBeGreaterThan(0);
      expect(list.data.some((v) => v.id === createdVehicleId)).toBe(true);
      expect(list.meta.total).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // 2. Driver Management & Assignment Use Cases
  // =========================================================================
  describe("Driver Management & Assignment Use Cases", () => {
    let driverId: string;
    let driverUserId: string;
    let vehicleId: string;
    const licenseNumber = `DL-UC-${Date.now().toString().slice(-5)}`;

    beforeAll(async () => {
      // Driver user
      driverUserId = randomUUID();
      await db.insert(usersTable).values({
        id: driverUserId,
        fullName: "Bekele Tadesse",
        username: `bekele_${Date.now().toString().slice(-4)}`,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        role: SYSTEM_ROLES.DRIVER,
        branchId: testBranch.id,
        isActive: true,
      });
      cleanup.userIds.push(driverUserId);

      // Vehicle
      const v = await registerVehicleUC.execute({
        branchId: testBranch.id,
        code: `TRK-ASN-${Date.now().toString().slice(-4)}`,
        plateNumber: `ET-3-ASN-${Date.now().toString().slice(-4)}`,
        capacityCrates: 250,
      });
      vehicleId = v.id;
      cleanup.vehicleIds.push(vehicleId);

      // Save driver entity directly to repository
      const d = await driverRepo.save(
        DriverEntity.create({
          userId: driverUserId,
          branchId: testBranch.id,
          licenseNumber,
          licenseExpiry: new Date("2032-01-01"),
        }),
      );
      driverId = d.id;
      cleanup.driverIds.push(driverId);
    });

    it("should assign driver to vehicle", async () => {
      const assigned = await assignDriverUC.execute({
        driverId,
        vehicleId,
      });

      expect(assigned.id).toBe(driverId);
      expect(assigned.assignedVehicleId).toBe(vehicleId);
      expect(assigned.fullName).toBe("Bekele Tadesse");
    });

    it("should list drivers with assigned vehicle enrichment", async () => {
      const list = await listDriversUC.execute({
        branchId: testBranch.id,
        hasVehicle: true,
      });

      const found = list.data.find((d) => d.id === driverId);
      expect(found).toBeDefined();
      expect(found!.assignedVehicleId).toBe(vehicleId);
      expect(found!.assignedVehicleCode).toBeDefined();
    });

    it("should unassign driver from vehicle when vehicle has no stock", async () => {
      const unassigned = await unassignDriverUC.execute({
        vehicleId,
      });

      expect(unassigned.id).toBe(driverId);
      expect(unassigned.assignedVehicleId).toBeNull();
    });

    it("should reject unassigning driver when vehicle holds active mobile stock", async () => {
      // Re-assign driver
      await assignDriverUC.execute({ driverId, vehicleId });

      // Simulate positive stock on vehicle
      await balanceRepo.save(
        VehicleInventoryBalanceEntity.create({
          vehicleId,
          variantId: testVariantId1,
          quantityOnHand: 48,
        }),
      );

      await expect(unassignDriverUC.execute({ vehicleId })).rejects.toThrow(
        BusinessRuleError,
      );

      // Reset balance to zero
      const b = await balanceRepo.findByVehicleAndVariant(
        vehicleId,
        testVariantId1,
      );
      b!.debit(48);
      await balanceRepo.save(b!);
    });
  });

  // =========================================================================
  // 3. Vehicle Loading & Return Manifest Transaction Use Cases
  // =========================================================================
  describe("Vehicle Loading & Return Manifest Transaction Use Cases", () => {
    let vehicleId: string;
    let driverId: string;

    beforeAll(async () => {
      const v = await registerVehicleUC.execute({
        branchId: testBranch.id,
        code: `TRK-MF-${Date.now().toString().slice(-4)}`,
        plateNumber: `ET-3-MF-${Date.now().toString().slice(-4)}`,
        capacityCrates: 200,
      });
      vehicleId = v.id;
      cleanup.vehicleIds.push(vehicleId);

      const dUser = randomUUID();
      await db.insert(usersTable).values({
        id: dUser,
        fullName: "Haile Gebrselassie Driver",
        username: `haile_${Date.now().toString().slice(-4)}`,
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$dummyhash",
        role: SYSTEM_ROLES.DRIVER,
        branchId: testBranch.id,
        isActive: true,
      });
      cleanup.userIds.push(dUser);

      const d = await driverRepo.save(
        DriverEntity.create({
          userId: dUser,
          branchId: testBranch.id,
          licenseNumber: `DL-MF-${Date.now().toString().slice(-4)}`,
          licenseExpiry: new Date("2030-01-01"),
        }),
      );
      driverId = d.id;
      cleanup.driverIds.push(driverId);
    });

    it("should execute two-phase vehicle loading transaction", async () => {
      // Load 5 crates of variant 1 (5 * 24 = 120 units) and 5 crates of variant 2 (5 * 12 = 60 units)
      const loading = await recordLoadingUC.execute(
        {
          branchId: testBranch.id,
          vehicleId,
          driverId,
          notes: "Morning delivery run loading manifest",
          items: [
            {
              variantId: testVariantId1,
              crates: 5,
              looseUnits: 0,
            },
            {
              variantId: testVariantId2,
              crates: 5,
              looseUnits: 0,
            },
          ],
        },
        testUserId,
      );

      cleanup.loadingDocIds.push(loading.id);
      cleanup.movementRefIds.push(loading.id);

      expect(loading.id).toBeDefined();
      expect(loading.totalCrates).toBe(10);
      expect(loading.totalBaseUnits).toBe(120 + 60);
      expect(loading.status).toBe("CONFIRMED");
      expect(loading.items?.length).toBe(2);

      // Verify mobile balance updated on vehicle
      const mobileBal1 = await balanceRepo.findByVehicleAndVariant(
        vehicleId,
        testVariantId1,
      );
      expect(mobileBal1).not.toBeNull();
      expect(mobileBal1!.quantityOnHand).toBe(120);

      const mobileBal2 = await balanceRepo.findByVehicleAndVariant(
        vehicleId,
        testVariantId2,
      );
      expect(mobileBal2).not.toBeNull();
      expect(mobileBal2!.quantityOnHand).toBe(60);

      // Verify warehouse balance debited
      const wb1 = await warehouseBalanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      expect(wb1!.quantityOnHand).toBe(480 - 120); // 360 units
    });

    it("should list vehicle mobile balances with dynamic crate breakdown", async () => {
      const balances = await listBalancesUC.execute(vehicleId);
      expect(balances.length).toBe(2);

      const b1 = balances.find((b) => b.variantId === testVariantId1);
      expect(b1).toBeDefined();
      expect(b1!.quantityOnHand).toBe(120);
      expect(b1!.crates).toBe(5);
      expect(b1!.looseUnits).toBe(0);
      expect(b1!.displayQuantity).toBe("5 crates, 0 units");
      expect(b1!.productName).toBeDefined();
    });

    it("should reject loading exceeding vehicle crate capacity", async () => {
      // Vehicle capacity is 200 crates. Request 201 crates!
      await expect(
        recordLoadingUC.execute(
          {
            branchId: testBranch.id,
            vehicleId,
            driverId,
            items: [
              {
                variantId: testVariantId1,
                crates: 201, // Exceeds capacity of 200
                looseUnits: 0,
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should reject loading when warehouse inventory is insufficient", async () => {
      // Warehouse currently has 360 units of testVariantId1. Request 20 crates = 480 units!
      await expect(
        recordLoadingUC.execute(
          {
            branchId: testBranch.id,
            vehicleId,
            driverId,
            items: [
              {
                variantId: testVariantId1,
                crates: 20, // 480 units > 360 available
                looseUnits: 0,
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should execute vehicle evening return reconciling saleable and damaged stock", async () => {
      // Currently vehicle holds:
      // variant 1: 120 units (5 crates)
      // variant 2: 60 units (5 crates)
      // Return:
      // - variant 1: 2 crates SALEABLE (48 units) + 2 units DAMAGED (breakage) = 50 units returned
      // - variant 2: 1 crate SALEABLE (12 units) = 12 units returned
      const returnDoc = await recordReturnUC.execute(
        {
          branchId: testBranch.id,
          vehicleId,
          driverId,
          notes: "Evening return and breakage logging",
          items: [
            {
              variantId: testVariantId1,
              returnType: VEHICLE_RETURN_TYPE.SALEABLE,
              crates: 2,
              looseUnits: 0,
            },
            {
              variantId: testVariantId1,
              returnType: VEHICLE_RETURN_TYPE.DAMAGED,
              units: 2,
            },
            {
              variantId: testVariantId2,
              returnType: VEHICLE_RETURN_TYPE.SALEABLE,
              crates: 1,
              looseUnits: 0,
            },
          ],
        },
        testUserId,
      );

      cleanup.returnDocIds.push(returnDoc.id);
      cleanup.movementRefIds.push(returnDoc.id);

      expect(returnDoc.id).toBeDefined();
      expect(returnDoc.totalSaleableUnits).toBe(48 + 12);
      expect(returnDoc.totalDamagedUnits).toBe(2);
      expect(returnDoc.items?.length).toBe(3);

      // Verify vehicle balance was debited by total returned (50 units for v1, 12 units for v2)
      const vBal1 = await balanceRepo.findByVehicleAndVariant(
        vehicleId,
        testVariantId1,
      );
      expect(vBal1!.quantityOnHand).toBe(120 - 50); // 70 units remaining on truck

      const vBal2 = await balanceRepo.findByVehicleAndVariant(
        vehicleId,
        testVariantId2,
      );
      expect(vBal2!.quantityOnHand).toBe(60 - 12); // 48 units remaining on truck

      // Verify warehouse balance was credited ONLY for saleable units (48 units for v1)
      const wb1 = await warehouseBalanceRepo.findByBranchAndVariant(
        testBranch.id,
        testVariantId1,
      );
      expect(wb1!.quantityOnHand).toBe(360 + 48); // 408 units (damaged 2 units were NOT credited to warehouse stock)
    });

    it("should reject return when vehicle mobile inventory is insufficient", async () => {
      // Vehicle holds 70 units of variant 1. Attempting to return 100 units!
      await expect(
        recordReturnUC.execute(
          {
            branchId: testBranch.id,
            vehicleId,
            driverId,
            items: [
              {
                variantId: testVariantId1,
                returnType: VEHICLE_RETURN_TYPE.SALEABLE,
                units: 100, // 100 > 70
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should list loading and return documents with metadata", async () => {
      const loadings = await listLoadingsUC.execute({
        branchId: testBranch.id,
        vehicleId,
      });
      expect(loadings.data.length).toBeGreaterThan(0);
      expect(loadings.data[0]!.vehicleCode).toBeDefined();

      const returns = await listReturnsUC.execute({
        branchId: testBranch.id,
        vehicleId,
      });
      expect(returns.data.length).toBeGreaterThan(0);
      expect(returns.data[0]!.totalSaleableUnits).toBeGreaterThan(0);
    });
  });
});
