import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { inArray, eq } from "drizzle-orm";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import { branchesTable } from "../src/infrastructure/database/schema/branches.schema.js";
import { usersTable } from "../src/infrastructure/database/schema/users.schema.js";
import {
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
} from "../src/infrastructure/database/schema/products.schema.js";
import { vehiclesTable } from "../src/infrastructure/database/schema/vehicles.schema.js";
import { driversTable } from "../src/infrastructure/database/schema/drivers.schema.js";
import {
  customersTable,
  salesTable,
  saleItemsTable,
  paymentsTable,
  inventoryWarehouseBalancesTable,
  inventoryVehicleBalancesTable,
  inventoryMovementsTable,
  documentSequencesTable,
  idempotencyKeysTable,
} from "../src/infrastructure/database/schema/index.js";
import {
  DrizzleCustomerRepository,
  DrizzleSaleRepository,
  DrizzlePaymentRepository,
} from "../src/modules/sales/infrastructure/index.js";
import { DrizzleBranchReadAdapter } from "../src/modules/inventory/infrastructure/drizzle-branch-read.adapter.js";
import { DrizzleProductReadAdapter } from "../src/modules/products/infrastructure/drizzle-product-read.adapter.js";
import {
  CreateCustomerUseCase,
  UpdateCustomerUseCase,
  ProcessCounterSaleUseCase,
  ProcessRouteSaleUseCase,
  RecordPaymentUseCase,
  GetCustomerUseCase,
} from "../src/modules/sales/application/use-cases/index.js";
import { SYSTEM_ROLES, PAYMENT_METHODS } from "@occd/config";
import {
  AuthorizationError,
  ConflictError,
  BusinessRuleError,
} from "../src/shared/errors/app-error.js";

describe("Milestone 5 Remediation: Sales Security, Concurrency & Idempotency Hardening", () => {
  const testRunId = randomUUID().slice(0, 8);

  // Branches
  const branchAId = randomUUID();
  const branchBId = randomUUID();
  const branchACode = `RA${testRunId.slice(0, 2)}`.toUpperCase();
  const branchBCode = `RB${testRunId.slice(0, 2)}`.toUpperCase();

  // Users
  const superAdminUserId = randomUUID();
  const branchAAdminUserId = randomUUID();
  const branchBAdminUserId = randomUUID();
  const driverAUserId = randomUUID();
  const driverBUserId = randomUUID();
  const unassignedDriverUserId = randomUUID();

  // Products
  const categoryId = randomUUID();
  const brandId = randomUUID();
  const productId = randomUUID();
  const variantId = randomUUID();
  const CATALOG_PRICE = "50.00";

  // Vehicles & Drivers
  const vehicleAId = randomUUID();
  const vehicleBId = randomUUID();
  const driverAId = randomUUID();
  const driverBId = randomUUID();
  const unassignedDriverId = randomUUID();

  // Customers
  let customerAId: string;
  let customerBId: string;

  // Repos & Adapters
  let branchReadAdapter: DrizzleBranchReadAdapter;
  let productReadAdapter: DrizzleProductReadAdapter;
  let customerRepo: DrizzleCustomerRepository;
  let saleRepo: DrizzleSaleRepository;
  let paymentRepo: DrizzlePaymentRepository;

  // Use Cases
  let createCustomerUseCase: CreateCustomerUseCase;
  let updateCustomerUseCase: UpdateCustomerUseCase;
  let processCounterSaleUseCase: ProcessCounterSaleUseCase;
  let processRouteSaleUseCase: ProcessRouteSaleUseCase;
  let recordPaymentUseCase: RecordPaymentUseCase;
  let getCustomerUseCase: GetCustomerUseCase;

  // Cleanup tracking
  const createdSaleIds: string[] = [];
  const createdPaymentIds: string[] = [];
  const createdCustomerIds: string[] = [];

  beforeAll(async () => {
    const isConnected = await checkDatabaseConnection();
    if (!isConnected) {
      throw new Error("Cannot connect to test database");
    }

    // 1. Seed Branches
    await db.insert(branchesTable).values([
      {
        id: branchAId,
        code: branchACode,
        name: `Remediation Branch A ${testRunId}`,
        region: "Oromia",
        zone: "Bale",
        isActive: true,
      },
      {
        id: branchBId,
        code: branchBCode,
        name: `Remediation Branch B ${testRunId}`,
        region: "Oromia",
        zone: "Arsi",
        isActive: true,
      },
    ]);

    // 2. Seed Users
    await db.insert(usersTable).values([
      {
        id: superAdminUserId,
        fullName: `Super Admin ${testRunId}`,
        username: `superadmin_${testRunId}`,
        email: `superadmin_${testRunId}@occd.com`,
        passwordHash: "$2b$10$fakehashfortesting1234567890abcdef",
        role: SYSTEM_ROLES.SUPER_ADMIN,
        isActive: true,
      },
      {
        id: branchAAdminUserId,
        branchId: branchAId,
        fullName: `Branch A Admin ${testRunId}`,
        username: `adminA_${testRunId}`,
        email: `adminA_${testRunId}@occd.com`,
        passwordHash: "$2b$10$fakehashfortesting1234567890abcdef",
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        isActive: true,
      },
      {
        id: branchBAdminUserId,
        branchId: branchBId,
        fullName: `Branch B Admin ${testRunId}`,
        username: `adminB_${testRunId}`,
        email: `adminB_${testRunId}@occd.com`,
        passwordHash: "$2b$10$fakehashfortesting1234567890abcdef",
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        isActive: true,
      },
      {
        id: driverAUserId,
        branchId: branchAId,
        fullName: `Driver A ${testRunId}`,
        username: `driverA_${testRunId}`,
        email: `driverA_${testRunId}@occd.com`,
        passwordHash: "$2b$10$fakehashfortesting1234567890abcdef",
        role: SYSTEM_ROLES.DRIVER,
        isActive: true,
      },
      {
        id: driverBUserId,
        branchId: branchBId,
        fullName: `Driver B ${testRunId}`,
        username: `driverB_${testRunId}`,
        email: `driverB_${testRunId}@occd.com`,
        passwordHash: "$2b$10$fakehashfortesting1234567890abcdef",
        role: SYSTEM_ROLES.DRIVER,
        isActive: true,
      },
      {
        id: unassignedDriverUserId,
        branchId: branchAId,
        fullName: `Unassigned Driver ${testRunId}`,
        username: `unassigned_${testRunId}`,
        email: `unassigned_${testRunId}@occd.com`,
        passwordHash: "$2b$10$fakehashfortesting1234567890abcdef",
        role: SYSTEM_ROLES.DRIVER,
        isActive: true,
      },
    ]);

    // 3. Seed Catalog
    await db.insert(productCategoriesTable).values({
      id: categoryId,
      code: `CAT_${testRunId}`,
      name: `Category ${testRunId}`,
      isActive: true,
    });
    await db.insert(brandsTable).values({
      id: brandId,
      code: `BRD_${testRunId}`,
      name: `Brand ${testRunId}`,
      isActive: true,
    });
    await db.insert(productsTable).values({
      id: productId,
      categoryId,
      brandId,
      code: `PRD_${testRunId}`,
      name: `Product ${testRunId}`,
      isActive: true,
    });
    await db.insert(productVariantsTable).values({
      id: variantId,
      productId,
      sku: `SKU_${testRunId}`,
      name: `Variant 300ml RGB ${testRunId}`,
      sizeVolume: "300ml",
      packagingType: "RGB",
      unitsPerCrate: 24,
      unitPrice: CATALOG_PRICE,
      isActive: true,
    });

    // 4. Seed Vehicles & Drivers
    await db.insert(vehiclesTable).values([
      {
        id: vehicleAId,
        branchId: branchAId,
        code: `VA_${testRunId}`,
        plateNumber: `ET-VA-${testRunId}`,
        model: "Fuso Canter",
        capacityCrates: 250,
        status: "ACTIVE",
        isActive: true,
      },
      {
        id: vehicleBId,
        branchId: branchBId,
        code: `VB_${testRunId}`,
        plateNumber: `ET-VB-${testRunId}`,
        model: "Isuzu NPR",
        capacityCrates: 300,
        status: "ACTIVE",
        isActive: true,
      },
    ]);

    await db.insert(driversTable).values([
      {
        id: driverAId,
        userId: driverAUserId,
        branchId: branchAId,
        assignedVehicleId: vehicleAId,
        licenseNumber: `DL_A_${testRunId}`,
        isActive: true,
      },
      {
        id: driverBId,
        userId: driverBUserId,
        branchId: branchBId,
        assignedVehicleId: vehicleBId,
        licenseNumber: `DL_B_${testRunId}`,
        isActive: true,
      },
      {
        id: unassignedDriverId,
        userId: unassignedDriverUserId,
        branchId: branchAId,
        assignedVehicleId: null,
        licenseNumber: `DL_U_${testRunId}`,
        isActive: true,
      },
    ]);

    // 5. Seed Warehouse and Vehicle Stock Balances
    await db.insert(inventoryWarehouseBalancesTable).values([
      {
        id: randomUUID(),
        branchId: branchAId,
        variantId,
        quantityOnHand: 1000,
        quantityReserved: 0,
      },
      {
        id: randomUUID(),
        branchId: branchBId,
        variantId,
        quantityOnHand: 1000,
        quantityReserved: 0,
      },
    ]);

    await db.insert(inventoryVehicleBalancesTable).values([
      {
        id: randomUUID(),
        vehicleId: vehicleAId,
        variantId,
        quantityOnHand: 500,
      },
      {
        id: randomUUID(),
        vehicleId: vehicleBId,
        variantId,
        quantityOnHand: 500,
      },
    ]);

    // 6. Initialize Repos & Use Cases
    branchReadAdapter = new DrizzleBranchReadAdapter(db);
    productReadAdapter = new DrizzleProductReadAdapter(db);
    customerRepo = new DrizzleCustomerRepository(db);
    saleRepo = new DrizzleSaleRepository(db);
    paymentRepo = new DrizzlePaymentRepository(db);

    createCustomerUseCase = new CreateCustomerUseCase(
      customerRepo,
      branchReadAdapter,
    );
    updateCustomerUseCase = new UpdateCustomerUseCase(
      customerRepo,
      branchReadAdapter,
    );
    getCustomerUseCase = new GetCustomerUseCase(
      customerRepo,
      branchReadAdapter,
    );
    processCounterSaleUseCase = new ProcessCounterSaleUseCase(
      db,
      branchReadAdapter,
      productReadAdapter,
    );
    processRouteSaleUseCase = new ProcessRouteSaleUseCase(
      db,
      branchReadAdapter,
      productReadAdapter,
    );
    recordPaymentUseCase = new RecordPaymentUseCase(db, branchReadAdapter);

    // 7. Seed Test Customers
    const custA = await createCustomerUseCase.execute({
      branchId: branchAId,
      name: `Customer A ${testRunId}`,
      businessName: `Store A`,
      phone: `+251911${testRunId.slice(0, 6)}`,
      creditLimit: "10000.00",
    });
    customerAId = custA.id;
    createdCustomerIds.push(customerAId);

    const custB = await createCustomerUseCase.execute({
      branchId: branchBId,
      name: `Customer B ${testRunId}`,
      businessName: `Store B`,
      phone: `+251922${testRunId.slice(0, 6)}`,
      creditLimit: "10000.00",
    });
    customerBId = custB.id;
    createdCustomerIds.push(customerBId);
  });

  afterAll(async () => {
    // Teardown in dependency order
    await db
      .delete(idempotencyKeysTable)
      .where(inArray(idempotencyKeysTable.branchId, [branchAId, branchBId]));
    await db
      .delete(documentSequencesTable)
      .where(
        inArray(documentSequencesTable.branchCode, [branchACode, branchBCode]),
      );
    await db
      .delete(paymentsTable)
      .where(inArray(paymentsTable.branchId, [branchAId, branchBId]));
    if (createdSaleIds.length > 0) {
      await db
        .delete(saleItemsTable)
        .where(inArray(saleItemsTable.saleId, createdSaleIds));
      await db.delete(salesTable).where(inArray(salesTable.id, createdSaleIds));
    }
    if (createdCustomerIds.length > 0) {
      await db
        .delete(customersTable)
        .where(inArray(customersTable.id, createdCustomerIds));
    }
    await db
      .delete(inventoryMovementsTable)
      .where(inArray(inventoryMovementsTable.variantId, [variantId]));
    await db
      .delete(inventoryVehicleBalancesTable)
      .where(
        inArray(inventoryVehicleBalancesTable.vehicleId, [
          vehicleAId,
          vehicleBId,
        ]),
      );
    await db
      .delete(inventoryWarehouseBalancesTable)
      .where(
        inArray(inventoryWarehouseBalancesTable.branchId, [
          branchAId,
          branchBId,
        ]),
      );
    await db
      .delete(driversTable)
      .where(
        inArray(driversTable.id, [driverAId, driverBId, unassignedDriverId]),
      );
    await db
      .delete(vehiclesTable)
      .where(inArray(vehiclesTable.id, [vehicleAId, vehicleBId]));
    await db
      .delete(productVariantsTable)
      .where(inArray(productVariantsTable.id, [variantId]));
    await db
      .delete(productsTable)
      .where(inArray(productsTable.id, [productId]));
    await db.delete(brandsTable).where(inArray(brandsTable.id, [brandId]));
    await db
      .delete(productCategoriesTable)
      .where(inArray(productCategoriesTable.id, [categoryId]));
    await db
      .delete(usersTable)
      .where(
        inArray(usersTable.id, [
          superAdminUserId,
          branchAAdminUserId,
          branchBAdminUserId,
          driverAUserId,
          driverBUserId,
          unassignedDriverUserId,
        ]),
      );
    await db
      .delete(branchesTable)
      .where(inArray(branchesTable.id, [branchAId, branchBId]));
  });

  // =========================================================================
  // REMEDIATION 1: Dedicated Atomic Document Sequences & Concurrency Hardening
  // =========================================================================
  describe("Remediation 1: Document Sequence Numbering Hardening", () => {
    it("should generate strictly sequential sale numbers using document_sequences", async () => {
      const saleNum1 = await saleRepo.generateNextSaleNumber(branchACode);
      const saleNum2 = await saleRepo.generateNextSaleNumber(branchACode);
      const saleNum3 = await saleRepo.generateNextSaleNumber(branchACode);

      expect(saleNum1).toBe(`SAL-${branchACode}-0001`);
      expect(saleNum2).toBe(`SAL-${branchACode}-0002`);
      expect(saleNum3).toBe(`SAL-${branchACode}-0003`);
    });

    it("should generate strictly sequential payment receipts using document_sequences", async () => {
      const payNum1 = await paymentRepo.generateNextPaymentNumber(branchACode);
      const payNum2 = await paymentRepo.generateNextPaymentNumber(branchACode);

      expect(payNum1).toBe(`PAY-${branchACode}-0001`);
      expect(payNum2).toBe(`PAY-${branchACode}-0002`);
    });

    it("should maintain atomic, collision-free numbers under high concurrency", async () => {
      // Execute 15 concurrent calls to generateNextSaleNumber on branchB
      const CONCURRENCY = 15;
      const promises = Array.from({ length: CONCURRENCY }, () =>
        saleRepo.generateNextSaleNumber(branchBCode),
      );

      const results = await Promise.all(promises);

      // Verify all 15 results are unique
      const uniqueResults = new Set(results);
      expect(uniqueResults.size).toBe(CONCURRENCY);

      // Verify format and extract sequential numbers
      const sequenceNumbers = results
        .map((num) => parseInt(num.split("-")[2]!, 10))
        .sort((a, b) => a - b);

      expect(sequenceNumbers).toEqual(
        Array.from({ length: CONCURRENCY }, (_, i) => i + 1),
      );

      // Verify the sequence table reflects the exact counter
      const seqRecord = await db.query.documentSequencesTable.findFirst({
        where: (table, { and, eq }) =>
          and(
            eq(table.branchCode, branchBCode),
            eq(table.documentType, "SALE"),
          ),
      });
      expect(seqRecord?.currentValue).toBe(CONCURRENCY);
    });

    it("should isolate sequences across different branches", async () => {
      // Branch A already had 3 numbers generated (currentValue: 3)
      const branchANext = await saleRepo.generateNextSaleNumber(branchACode);
      expect(branchANext).toBe(`SAL-${branchACode}-0004`);

      // Branch B was at 15
      const branchBNext = await saleRepo.generateNextSaleNumber(branchBCode);
      expect(branchBNext).toBe(`SAL-${branchBCode}-0016`);
    });
  });

  // =========================================================================
  // REMEDIATION 2: Driver & Vehicle Authorization Hardening
  // =========================================================================
  describe("Remediation 2: Driver & Vehicle Authorization Hardening", () => {
    it("should allow authorized driver to process route sale with their assigned vehicle", async () => {
      const result = await processRouteSaleUseCase.execute(
        {
          customerId: customerAId,
          paymentMethod: PAYMENT_METHODS.CASH,
          items: [{ variantId, quantity: 2 }],
        },
        driverAUserId,
        SYSTEM_ROLES.DRIVER,
        branchAId,
      );

      createdSaleIds.push(result.id);
      expect(result.channel).toBe("VEHICLE");
      expect(result.driverId).toBe(driverAId);
      expect(result.vehicleId).toBe(vehicleAId);
      expect(result.branchId).toBe(branchAId);
    });

    it("should reject driver attempting to spoof another driver's ID", async () => {
      await expect(
        processRouteSaleUseCase.execute(
          {
            driverId: driverBId, // Attempting to record under driver B
            customerId: customerAId,
            paymentMethod: PAYMENT_METHODS.CASH,
            items: [{ variantId, quantity: 1 }],
          },
          driverAUserId,
          SYSTEM_ROLES.DRIVER,
          branchAId,
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should reject driver attempting to record sale from a vehicle not assigned to them", async () => {
      await expect(
        processRouteSaleUseCase.execute(
          {
            vehicleId: vehicleBId, // Attempting to use vehicle B
            customerId: customerAId,
            paymentMethod: PAYMENT_METHODS.CASH,
            items: [{ variantId, quantity: 1 }],
          },
          driverAUserId,
          SYSTEM_ROLES.DRIVER,
          branchAId,
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should reject driver who has no assigned active vehicle", async () => {
      await expect(
        processRouteSaleUseCase.execute(
          {
            customerId: customerAId,
            paymentMethod: PAYMENT_METHODS.CASH,
            items: [{ variantId, quantity: 1 }],
          },
          unassignedDriverUserId,
          SYSTEM_ROLES.DRIVER,
          branchAId,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should allow branch admin to record route sale on behalf of an assigned driver/vehicle", async () => {
      const result = await processRouteSaleUseCase.execute(
        {
          driverId: driverAId,
          vehicleId: vehicleAId,
          customerId: customerAId,
          paymentMethod: PAYMENT_METHODS.CASH,
          items: [{ variantId, quantity: 1 }],
        },
        branchAAdminUserId,
        SYSTEM_ROLES.BRANCH_ADMIN,
        branchAId,
      );

      createdSaleIds.push(result.id);
      expect(result.driverId).toBe(driverAId);
      expect(result.vehicleId).toBe(vehicleAId);
    });
  });

  // =========================================================================
  // REMEDIATION 3: Idempotency Mechanics for Sales and Payments
  // =========================================================================
  describe("Remediation 3: Idempotency for Sales and Payments", () => {
    it("should replay identical route sale request without duplicate sale or inventory deduction", async () => {
      const idempotencyKey = `idemp-route-${randomUUID()}`;
      const payload = {
        idempotencyKey,
        customerId: customerAId,
        paymentMethod: PAYMENT_METHODS.CASH,
        items: [{ variantId, quantity: 5 }],
      };

      // Get current vehicle inventory balance
      const balanceBefore =
        await db.query.inventoryVehicleBalancesTable.findFirst({
          where: (t, { and, eq }) =>
            and(eq(t.vehicleId, vehicleAId), eq(t.variantId, variantId)),
        });
      const stockBefore = balanceBefore?.quantityOnHand ?? 0;

      // 1. First execution
      const firstResult = await processRouteSaleUseCase.execute(
        payload,
        driverAUserId,
        SYSTEM_ROLES.DRIVER,
        branchAId,
      );
      createdSaleIds.push(firstResult.id);

      // Verify stock decreased by 5
      const balanceAfterFirst =
        await db.query.inventoryVehicleBalancesTable.findFirst({
          where: (t, { and, eq }) =>
            and(eq(t.vehicleId, vehicleAId), eq(t.variantId, variantId)),
        });
      expect(balanceAfterFirst?.quantityOnHand).toBe(stockBefore - 5);

      // 2. Replay with identical idempotencyKey & payload
      const replayResult = await processRouteSaleUseCase.execute(
        payload,
        driverAUserId,
        SYSTEM_ROLES.DRIVER,
        branchAId,
      );

      // Replay must return the identical sale DTO
      expect(replayResult.id).toBe(firstResult.id);
      expect(replayResult.saleNumber).toBe(firstResult.saleNumber);

      // Stock must NOT have decreased again
      const balanceAfterReplay =
        await db.query.inventoryVehicleBalancesTable.findFirst({
          where: (t, { and, eq }) =>
            and(eq(t.vehicleId, vehicleAId), eq(t.variantId, variantId)),
        });
      expect(balanceAfterReplay?.quantityOnHand).toBe(stockBefore - 5);
    });

    it("should reject replayed sale request with modified payload with 409 Conflict", async () => {
      const idempotencyKey = `idemp-conflict-${randomUUID()}`;
      const payload = {
        idempotencyKey,
        customerId: customerAId,
        paymentMethod: PAYMENT_METHODS.CASH,
        items: [{ variantId, quantity: 2 }],
      };

      // First call succeeds
      const firstResult = await processRouteSaleUseCase.execute(
        payload,
        driverAUserId,
        SYSTEM_ROLES.DRIVER,
        branchAId,
      );
      createdSaleIds.push(firstResult.id);

      // Second call with same key but changed quantity
      const alteredPayload = {
        ...payload,
        items: [{ variantId, quantity: 10 }],
      };

      await expect(
        processRouteSaleUseCase.execute(
          alteredPayload,
          driverAUserId,
          SYSTEM_ROLES.DRIVER,
          branchAId,
        ),
      ).rejects.toThrow(ConflictError);
    });

    it("should replay identical payment request without double-crediting customer balance", async () => {
      const idempotencyKey = `idemp-pay-${randomUUID()}`;
      const paymentPayload = {
        idempotencyKey,
        customerId: customerAId,
        amount: "150.00",
        paymentMethod: PAYMENT_METHODS.CASH,
        notes: "Test idempotency payment",
      };

      // Set customer initial credit balance to 1000.00
      await db
        .update(customersTable)
        .set({ currentCreditBalance: "1000.00" })
        .where(eq(customersTable.id, customerAId));

      // 1. First execution
      const firstPayment = await recordPaymentUseCase.execute(
        paymentPayload,
        branchAAdminUserId,
        branchAId,
        branchAId,
        false,
      );
      createdPaymentIds.push(firstPayment.id);
      expect(firstPayment.amount).toBe("150.00");

      const customerAfterFirst = await getCustomerUseCase.execute(customerAId);
      expect(customerAfterFirst.currentCreditBalance).toBe("850.00");

      // 2. Replay with identical key & payload
      const replayedPayment = await recordPaymentUseCase.execute(
        paymentPayload,
        branchAAdminUserId,
        branchAId,
        branchAId,
        false,
      );

      expect(replayedPayment.id).toBe(firstPayment.id);
      expect(replayedPayment.paymentNumber).toBe(firstPayment.paymentNumber);

      // Customer credit balance must remain 850.00 (NOT deducted again to 700.00)
      const customerAfterReplay = await getCustomerUseCase.execute(customerAId);
      expect(customerAfterReplay.currentCreditBalance).toBe("850.00");

      // 3. Replay with modified amount must throw ConflictError
      const alteredPaymentPayload = {
        ...paymentPayload,
        amount: "200.00",
      };

      await expect(
        recordPaymentUseCase.execute(
          alteredPaymentPayload,
          branchAAdminUserId,
          branchAId,
          branchAId,
          false,
        ),
      ).rejects.toThrow(ConflictError);
    });
  });

  // =========================================================================
  // REMEDIATION 4: Customer Branch Isolation Hardening
  // =========================================================================
  describe("Remediation 4: Customer Branch Isolation Hardening", () => {
    it("should reject branch admin updating customer of another branch", async () => {
      await expect(
        updateCustomerUseCase.execute(
          customerAId, // Customer in Branch A
          { name: "Hacked Customer Name" },
          branchBId, // Operator in Branch B
          false, // Not super admin
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should allow super admin to update customer in any branch", async () => {
      const updated = await updateCustomerUseCase.execute(
        customerAId,
        { name: "Legitimate SuperAdmin Update" },
        undefined,
        true, // Is super admin
      );

      expect(updated.name).toBe("Legitimate SuperAdmin Update");
    });

    it("should reject counter sale if customer belongs to a different branch", async () => {
      await expect(
        processCounterSaleUseCase.execute(
          {
            branchId: branchBId, // Branch B counter
            customerId: customerAId, // Branch A customer
            paymentMethod: PAYMENT_METHODS.CASH,
            items: [{ variantId, quantity: 1 }],
          },
          branchBAdminUserId,
          branchBId,
          SYSTEM_ROLES.BRANCH_ADMIN,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should reject route sale if customer belongs to a different branch", async () => {
      await expect(
        processRouteSaleUseCase.execute(
          {
            customerId: customerBId, // Customer in Branch B
            paymentMethod: PAYMENT_METHODS.CASH,
            items: [{ variantId, quantity: 1 }],
          },
          driverAUserId,
          SYSTEM_ROLES.DRIVER,
          branchAId, // Driver in Branch A
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should reject payment recording if customer belongs to a different branch", async () => {
      await expect(
        recordPaymentUseCase.execute(
          {
            customerId: customerAId, // Customer in Branch A
            amount: "100.00",
            paymentMethod: PAYMENT_METHODS.CASH,
          },
          branchBAdminUserId, // User in Branch B
          branchBId,
          branchBId,
          false, // Non-superadmin
        ),
      ).rejects.toThrow(AuthorizationError);
    });
  });

  // =========================================================================
  // REMEDIATION 5: Payment Row Locking & Balance Validation
  // =========================================================================
  describe("Remediation 5: Payment Row Locking & Balance Validation", () => {
    let testCreditSaleId: string;

    beforeAll(async () => {
      // Create a credit sale in Branch A: 10 units @ 50.00 = 500.00 ETB
      const creditSale = await processCounterSaleUseCase.execute(
        {
          branchId: branchAId,
          customerId: customerAId,
          paymentMethod: PAYMENT_METHODS.CREDIT,
          items: [{ variantId, quantity: 10 }],
        },
        branchAAdminUserId,
        branchAId,
        SYSTEM_ROLES.BRANCH_ADMIN,
      );

      testCreditSaleId = creditSale.id;
      createdSaleIds.push(testCreditSaleId);
    });

    it("should acquire row lock via findByIdForUpdate inside transaction", async () => {
      await db.transaction(async (tx) => {
        const lockedSale = await saleRepo.findByIdForUpdate(
          testCreditSaleId,
          tx,
        );
        expect(lockedSale).toBeDefined();
        expect(lockedSale?.id).toBe(testCreditSaleId);
        expect(lockedSale?.totalAmount).toBe("500.00");
      });
    });

    it("should reject payment that exceeds the sale's outstanding balance", async () => {
      // Sale total is 500.00, amountPaid is 0.00 -> outstanding is 500.00
      // Attempting to pay 600.00 must be rejected
      await expect(
        recordPaymentUseCase.execute(
          {
            saleId: testCreditSaleId,
            customerId: customerAId,
            amount: "600.00", // Exceeds 500.00
            paymentMethod: PAYMENT_METHODS.CASH,
          },
          branchAAdminUserId,
          branchAId,
          branchAId,
          false,
        ),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("should correctly process partial payment and update sale & customer balances", async () => {
      // Record partial payment of 200.00 against the 500.00 sale
      const payment = await recordPaymentUseCase.execute(
        {
          saleId: testCreditSaleId,
          customerId: customerAId,
          amount: "200.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        },
        branchAAdminUserId,
        branchAId,
        branchAId,
        false,
      );

      createdPaymentIds.push(payment.id);
      expect(payment.amount).toBe("200.00");

      // Verify Sale state
      const updatedSale = await saleRepo.findById(testCreditSaleId);
      expect(updatedSale?.paidAmount).toBe("200.00");
      expect(updatedSale?.paymentStatus).toBe("PARTIAL");

      // Verify outstanding balance is now 300.00; paying 301.00 must fail
      await expect(
        recordPaymentUseCase.execute(
          {
            saleId: testCreditSaleId,
            customerId: customerAId,
            amount: "301.00",
            paymentMethod: PAYMENT_METHODS.CASH,
          },
          branchAAdminUserId,
          branchAId,
          branchAId,
          false,
        ),
      ).rejects.toThrow(BusinessRuleError);

      // Paying remaining 300.00 settles the sale
      const finalPayment = await recordPaymentUseCase.execute(
        {
          saleId: testCreditSaleId,
          customerId: customerAId,
          amount: "300.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        },
        branchAAdminUserId,
        branchAId,
        branchAId,
        false,
      );

      createdPaymentIds.push(finalPayment.id);
      const settledSale = await saleRepo.findById(testCreditSaleId);
      expect(settledSale?.paidAmount).toBe("500.00");
      expect(settledSale?.paymentStatus).toBe("PAID");
    });
  });

  // =========================================================================
  // REMEDIATION 6: Line-Item Price Override Restriction
  // =========================================================================
  describe("Remediation 6: Line-Item Price Override Restriction", () => {
    it("should reject driver attempting to override catalog unit price", async () => {
      // Catalog price is 50.00; driver attempts to override to 35.00
      await expect(
        processRouteSaleUseCase.execute(
          {
            customerId: customerAId,
            paymentMethod: PAYMENT_METHODS.CASH,
            items: [
              {
                variantId,
                quantity: 2,
                unitPrice: "35.00", // Unauthorized override
              },
            ],
          },
          driverAUserId,
          SYSTEM_ROLES.DRIVER,
          branchAId,
        ),
      ).rejects.toThrow(AuthorizationError);
    });

    it("should allow driver to sell using default catalog price", async () => {
      const sale = await processRouteSaleUseCase.execute(
        {
          customerId: customerAId,
          paymentMethod: PAYMENT_METHODS.CASH,
          items: [
            {
              variantId,
              quantity: 2,
              // unitPrice omitted -> defaults to catalog price 50.00
            },
          ],
        },
        driverAUserId,
        SYSTEM_ROLES.DRIVER,
        branchAId,
      );

      createdSaleIds.push(sale.id);
      expect(sale.items?.[0]?.unitPrice).toBe(CATALOG_PRICE);
      expect(sale.totalAmount).toBe("100.00"); // 2 * 50.00
    });

    it("should allow branch admin to perform price override on counter sale", async () => {
      // Branch admin overrides price to 45.00
      const sale = await processCounterSaleUseCase.execute(
        {
          branchId: branchAId,
          customerId: customerAId,
          paymentMethod: PAYMENT_METHODS.CASH,
          items: [
            {
              variantId,
              quantity: 4,
              unitPrice: "45.00", // Authorized discount override
            },
          ],
        },
        branchAAdminUserId,
        branchAId,
        SYSTEM_ROLES.BRANCH_ADMIN,
      );

      createdSaleIds.push(sale.id);
      expect(sale.items?.[0]?.unitPrice).toBe("45.00");
      expect(sale.totalAmount).toBe("180.00"); // 4 * 45.00
    });

    it("should allow super admin to perform price override on route sale", async () => {
      const sale = await processRouteSaleUseCase.execute(
        {
          driverId: driverAId,
          vehicleId: vehicleAId,
          customerId: customerAId,
          paymentMethod: PAYMENT_METHODS.CASH,
          items: [
            {
              variantId,
              quantity: 3,
              unitPrice: "40.00", // Super admin price override
            },
          ],
        },
        superAdminUserId,
        SYSTEM_ROLES.SUPER_ADMIN,
        branchAId,
      );

      createdSaleIds.push(sale.id);
      expect(sale.items?.[0]?.unitPrice).toBe("40.00");
      expect(sale.totalAmount).toBe("120.00"); // 3 * 40.00
    });
  });
});
