import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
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
  ListCustomersUseCase,
  GetCustomerUseCase,
  ProcessCounterSaleUseCase,
  ProcessRouteSaleUseCase,
  RecordPaymentUseCase,
  GetSaleUseCase,
  ListSalesUseCase,
  ListPaymentsUseCase,
} from "../src/modules/sales/application/use-cases/index.js";
import { SYSTEM_ROLES, PAYMENT_METHODS } from "@occd/config";

describe("Milestone 5: Sales Application Use Cases Integration", () => {
  const testRunId = randomUUID().slice(0, 8);
  const branchId = randomUUID();
  const userId = randomUUID();
  const driverUserId = randomUUID();
  const categoryId = randomUUID();
  const brandId = randomUUID();
  const productId = randomUUID();
  const variantId = randomUUID();
  const vehicleId = randomUUID();
  const driverId = randomUUID();

  // Adapters
  let branchReadAdapter: DrizzleBranchReadAdapter;
  let productReadAdapter: DrizzleProductReadAdapter;
  let customerRepo: DrizzleCustomerRepository;
  let saleRepo: DrizzleSaleRepository;
  let paymentRepo: DrizzlePaymentRepository;

  // Use cases
  let createCustomerUseCase: CreateCustomerUseCase;
  let updateCustomerUseCase: UpdateCustomerUseCase;
  let listCustomersUseCase: ListCustomersUseCase;
  let getCustomerUseCase: GetCustomerUseCase;
  let processCounterSaleUseCase: ProcessCounterSaleUseCase;
  let processRouteSaleUseCase: ProcessRouteSaleUseCase;
  let recordPaymentUseCase: RecordPaymentUseCase;
  let getSaleUseCase: GetSaleUseCase;
  let listSalesUseCase: ListSalesUseCase;
  let listPaymentsUseCase: ListPaymentsUseCase;

  // Tracking
  const createdCustomerIds: string[] = [];
  const createdSaleIds: string[] = [];
  const createdPaymentIds: string[] = [];

  beforeAll(async () => {
    const isConnected = await checkDatabaseConnection();
    if (!isConnected) {
      throw new Error("Cannot connect to test database");
    }

    // Seed test branch
    await db.insert(branchesTable).values({
      id: branchId,
      code: `UC_${testRunId}`,
      name: `Use Cases Test Branch ${testRunId}`,
      region: "Oromia",
      zone: "Bale",
      isActive: true,
    });

    // Seed test users
    await db.insert(usersTable).values([
      {
        id: userId,
        branchId,
        fullName: `Cashier ${testRunId}`,
        username: `cashier_${testRunId}`,
        passwordHash: "test_hash",
        role: SYSTEM_ROLES.BRANCH_ADMIN,
        isActive: true,
      },
      {
        id: driverUserId,
        branchId,
        fullName: `Route Driver ${testRunId}`,
        username: `driver_${testRunId}`,
        passwordHash: "test_hash",
        role: SYSTEM_ROLES.DRIVER,
        isActive: true,
      },
    ]);

    // Seed products
    await db.insert(productCategoriesTable).values({
      id: categoryId,
      code: `UCCAT_${testRunId}`,
      name: "Soft Drinks",
      isActive: true,
    });

    await db.insert(brandsTable).values({
      id: brandId,
      code: `UCBRD_${testRunId}`,
      name: "Coca-Cola",
      isActive: true,
    });

    await db.insert(productsTable).values({
      id: productId,
      categoryId,
      brandId,
      code: `UCPROD_${testRunId}`,
      name: "Sprite",
      isActive: true,
    });

    await db.insert(productVariantsTable).values({
      id: variantId,
      productId,
      sku: `UCSKU_${testRunId}`,
      name: "Sprite 300ml RGB",
      sizeVolume: "300ml",
      packagingType: "Glass Bottle",
      unitsPerCrate: 24,
      unitPrice: "30.00",
      isActive: true,
    });

    // Seed vehicle and driver
    await db.insert(vehiclesTable).values({
      id: vehicleId,
      branchId,
      code: `UV_${testRunId}`,
      plateNumber: `ET-UC-${testRunId}`,
      model: "Fuso Canter",
      capacityCrates: 250,
      status: "ACTIVE",
      isActive: true,
    });

    await db.insert(driversTable).values({
      id: driverId,
      userId: driverUserId,
      branchId,
      assignedVehicleId: vehicleId,
      licenseNumber: `UCDL_${testRunId}`,
      isActive: true,
    });

    // Seed initial stock balances:
    // 1. Warehouse: 1000 units (approx 41 crates)
    await db.insert(inventoryWarehouseBalancesTable).values({
      id: randomUUID(),
      branchId,
      variantId,
      quantityOnHand: 1000,
      quantityReserved: 0,
    });

    // 2. Vehicle: 240 units (10 crates)
    await db.insert(inventoryVehicleBalancesTable).values({
      id: randomUUID(),
      vehicleId,
      variantId,
      quantityOnHand: 240,
    });

    // Initialize adapters and repos
    branchReadAdapter = new DrizzleBranchReadAdapter(db);
    productReadAdapter = new DrizzleProductReadAdapter(db);
    customerRepo = new DrizzleCustomerRepository(db);
    saleRepo = new DrizzleSaleRepository(db);
    paymentRepo = new DrizzlePaymentRepository(db);

    // Instantiate use cases
    createCustomerUseCase = new CreateCustomerUseCase(
      customerRepo,
      branchReadAdapter,
    );
    updateCustomerUseCase = new UpdateCustomerUseCase(
      customerRepo,
      branchReadAdapter,
    );
    listCustomersUseCase = new ListCustomersUseCase(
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

    getSaleUseCase = new GetSaleUseCase(
      saleRepo,
      customerRepo,
      branchReadAdapter,
      productReadAdapter,
    );
    listSalesUseCase = new ListSalesUseCase(
      saleRepo,
      customerRepo,
      branchReadAdapter,
    );
    listPaymentsUseCase = new ListPaymentsUseCase(
      paymentRepo,
      customerRepo,
      saleRepo,
      branchReadAdapter,
    );
  });

  afterAll(async () => {
    // Teardown
    await db
      .delete(paymentsTable)
      .where(inArray(paymentsTable.branchId, [branchId]));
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
      .where(inArray(inventoryVehicleBalancesTable.vehicleId, [vehicleId]));
    await db
      .delete(inventoryWarehouseBalancesTable)
      .where(inArray(inventoryWarehouseBalancesTable.branchId, [branchId]));
    await db.delete(driversTable).where(inArray(driversTable.id, [driverId]));
    await db
      .delete(vehiclesTable)
      .where(inArray(vehiclesTable.id, [vehicleId]));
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
      .where(inArray(usersTable.id, [userId, driverUserId]));
    await db.delete(branchesTable).where(inArray(branchesTable.id, [branchId]));
  });

  describe("Customer Management Use Cases", () => {
    it("should create a customer with credit limit", async () => {
      const customer = await createCustomerUseCase.execute({
        branchId,
        name: "Abdi Mohammed Grocery",
        businessName: "Abdi Store",
        phone: `+251933${testRunId.slice(0, 6)}`,
        creditLimit: "20000.00",
      });

      createdCustomerIds.push(customer.id);
      expect(customer.name).toBe("Abdi Mohammed Grocery");
      expect(customer.creditLimit).toBe("20000.00");
      expect(customer.currentCreditBalance).toBe("0.00");
      expect(customer.branchName).toContain(testRunId);
    });

    it("should reject duplicate phone in the same branch", async () => {
      const phone = `+251933${testRunId.slice(0, 6)}`;
      await expect(
        createCustomerUseCase.execute({
          branchId,
          name: "Duplicate Phone Cafe",
          phone,
        }),
      ).rejects.toThrow("already exists in this branch");
    });

    it("should update customer credit limit and details", async () => {
      const customerId = createdCustomerIds[0]!;
      const updated = await updateCustomerUseCase.execute(customerId, {
        creditLimit: "35000.00",
        address: "Bale Robe Market Street No. 4",
      });

      expect(updated.creditLimit).toBe("35000.00");
      expect(updated.address).toBe("Bale Robe Market Street No. 4");
    });

    it("should retrieve customer by ID", async () => {
      const customerId = createdCustomerIds[0]!;
      const customer = await getCustomerUseCase.execute(customerId);
      expect(customer.id).toBe(customerId);
    });

    it("should list customers with pagination", async () => {
      const list = await listCustomersUseCase.execute({
        branchId,
        page: 1,
        limit: 10,
      });

      expect(list.total).toBeGreaterThanOrEqual(1);
      expect(
        list.items.some((c: { id: string }) => c.id === createdCustomerIds[0]),
      ).toBe(true);
    });
  });

  describe("ProcessCounterSaleUseCase", () => {
    it("should execute a direct counter cash & credit sale and deduct warehouse inventory", async () => {
      const customerId = createdCustomerIds[0]!;

      // Sale: 48 bottles (2 crates) * 30 ETB = 1440 ETB
      // Paid: 500 ETB cash, Remaining: 940 ETB on credit
      const sale = await processCounterSaleUseCase.execute(
        {
          branchId,
          customerId,
          items: [{ variantId, quantity: 48 }],
          paidAmount: "500.00",
          paymentMethod: PAYMENT_METHODS.CASH,
          notes: "Walk-in retailer depot purchase",
        },
        userId,
      );

      createdSaleIds.push(sale.id);
      expect(sale.channel).toBe("BRANCH_COUNTER");
      expect(sale.totalAmount).toBe("1440.00");
      expect(sale.netAmount).toBe("1440.00");
      expect(sale.paidAmount).toBe("500.00");
      expect(sale.outstandingAmount).toBe("940.00");
      expect(sale.paymentStatus).toBe("PARTIAL");
      expect(sale.items).toHaveLength(1);
      expect(sale.items![0]?.crateQuantityFormatted).toBe("2 crt");

      // Verify warehouse balance was deducted from 1000 down to 952
      const [wb] = await db
        .select()
        .from(inventoryWarehouseBalancesTable)
        .where(inArray(inventoryWarehouseBalancesTable.branchId, [branchId]));
      expect(wb?.quantityOnHand).toBe(952);

      // Verify customer credit balance was incremented by 940.00
      const customer = await getCustomerUseCase.execute(customerId);
      expect(customer.currentCreditBalance).toBe("940.00");
    });

    it("should reject counter sale if warehouse stock is insufficient", async () => {
      const customerId = createdCustomerIds[0]!;

      await expect(
        processCounterSaleUseCase.execute(
          {
            branchId,
            customerId,
            items: [{ variantId, quantity: 5000 }], // Only 952 available
          },
          userId,
        ),
      ).rejects.toThrow("Insufficient warehouse stock");
    });

    it("should reject counter sale if customer credit limit is exceeded", async () => {
      // Create a customer with small credit limit
      const tightCustomer = await createCustomerUseCase.execute({
        branchId,
        name: "Low Credit Retailer",
        phone: `+251944${testRunId.slice(0, 6)}`,
        creditLimit: "500.00",
      });
      createdCustomerIds.push(tightCustomer.id);

      // Order total: 48 * 30 = 1440 ETB, Paid 0 -> requested credit 1440 > 500 limit
      await expect(
        processCounterSaleUseCase.execute(
          {
            branchId,
            customerId: tightCustomer.id,
            items: [{ variantId, quantity: 48 }],
            paidAmount: "0.00",
          },
          userId,
        ),
      ).rejects.toThrow("Customer credit limit exceeded");
    });
  });

  describe("ProcessRouteSaleUseCase", () => {
    it("should execute a vehicle route sale from mobile truck inventory", async () => {
      const customerId = createdCustomerIds[0]!;

      // Route sale by driver: 72 bottles (3 crates) * 30 ETB = 2160 ETB
      // Full cash payment of 2160 ETB
      const sale = await processRouteSaleUseCase.execute(
        {
          customerId,
          items: [{ variantId, quantity: 72 }],
          paidAmount: "2160.00",
          paymentMethod: PAYMENT_METHODS.CASH,
          notes: "Direct store delivery to kiosk",
        },
        driverUserId,
      );

      createdSaleIds.push(sale.id);
      expect(sale.channel).toBe("VEHICLE");
      expect(sale.vehiclePlateNumber).toBe(`ET-UC-${testRunId}`);
      expect(sale.totalAmount).toBe("2160.00");
      expect(sale.paidAmount).toBe("2160.00");
      expect(sale.outstandingAmount).toBe("0.00");
      expect(sale.paymentStatus).toBe("PAID");

      // Verify vehicle stock balance was deducted from 240 down to 168 (7 crates remaining)
      const [vb] = await db
        .select()
        .from(inventoryVehicleBalancesTable)
        .where(inArray(inventoryVehicleBalancesTable.vehicleId, [vehicleId]));
      expect(vb?.quantityOnHand).toBe(168);
    });

    it("should reject route sale when requested quantity exceeds vehicle mobile stock", async () => {
      const customerId = createdCustomerIds[0]!;

      await expect(
        processRouteSaleUseCase.execute(
          {
            customerId,
            items: [{ variantId, quantity: 500 }], // Only 168 available on vehicle
            paidAmount: "15000.00",
          },
          driverUserId,
        ),
      ).rejects.toThrow("Insufficient mobile stock on vehicle");
    });
  });

  describe("RecordPaymentUseCase & Payment Receipts", () => {
    it("should record customer debt repayment and reduce credit balance", async () => {
      const customerId = createdCustomerIds[0]!;
      // Current debt is 940.00 from earlier counter sale
      const prevCustomer = await getCustomerUseCase.execute(customerId);
      expect(parseFloat(prevCustomer.currentCreditBalance)).toBe(940);

      // Repay 500 ETB
      const payment = await recordPaymentUseCase.execute(
        {
          customerId,
          amount: "500.00",
          paymentMethod: PAYMENT_METHODS.MOBILE_TRANSFER,
          transactionReference: "TELEBIRR-REC-12345",
          notes: "Customer settled 500 ETB via Telebirr",
        },
        userId,
      );

      createdPaymentIds.push(payment.id);
      expect(payment.amount).toBe("500.00");
      expect(payment.paymentMethod).toBe("MOBILE_TRANSFER");
      expect(payment.customerName).toBe("Abdi Mohammed Grocery");

      // Verify credit balance was reduced from 940 to 440
      const updatedCustomer = await getCustomerUseCase.execute(customerId);
      expect(updatedCustomer.currentCreditBalance).toBe("440.00");
    });
  });

  describe("Sales and Payment Listing & Aggregations", () => {
    it("should retrieve a sale with full item details via GetSaleUseCase", async () => {
      const saleId = createdSaleIds[0]!;
      const sale = await getSaleUseCase.execute(saleId);

      expect(sale.id).toBe(saleId);
      expect(sale.items).toBeDefined();
      expect(sale.items?.length).toBeGreaterThan(0);
      expect(sale.customerName).toBe("Abdi Mohammed Grocery");
    });

    it("should list sales with channel filter via ListSalesUseCase", async () => {
      const list = await listSalesUseCase.execute({
        branchId,
        channel: "BRANCH_COUNTER",
      });

      expect(list.total).toBeGreaterThanOrEqual(1);
      expect(
        list.items.every(
          (s: { channel: string }) => s.channel === "BRANCH_COUNTER",
        ),
      ).toBe(true);
    });

    it("should list payment receipts via ListPaymentsUseCase", async () => {
      const list = await listPaymentsUseCase.execute({
        branchId,
        paymentMethod: PAYMENT_METHODS.MOBILE_TRANSFER,
      });

      expect(list.total).toBeGreaterThanOrEqual(1);
      expect(list.items[0]?.paymentMethod).toBe("MOBILE_TRANSFER");
    });
  });
});
