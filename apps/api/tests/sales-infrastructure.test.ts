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
} from "../src/infrastructure/database/schema/index.js";
import {
  DrizzleCustomerRepository,
  DrizzleSaleRepository,
  DrizzlePaymentRepository,
  DrizzleCustomerReadAdapter,
  DrizzleSaleReadAdapter,
} from "../src/modules/sales/infrastructure/index.js";
import { Customer } from "../src/modules/sales/domain/customer.entity.js";
import { Sale } from "../src/modules/sales/domain/sale.entity.js";
import { Payment } from "../src/modules/sales/domain/payment.entity.js";
import { SYSTEM_ROLES, PAYMENT_METHODS } from "@occd/config";

describe("Milestone 5: Sales Infrastructure Repositories Integration", () => {
  const testRunId = randomUUID().slice(0, 8);
  const branchId = randomUUID();
  const userId = randomUUID();
  const categoryId = randomUUID();
  const brandId = randomUUID();
  const productId = randomUUID();
  const variantId = randomUUID();
  const vehicleId = randomUUID();
  const driverId = randomUUID();

  // Repositories under test
  let customerRepo: DrizzleCustomerRepository;
  let saleRepo: DrizzleSaleRepository;
  let paymentRepo: DrizzlePaymentRepository;
  let customerReadAdapter: DrizzleCustomerReadAdapter;
  let saleReadAdapter: DrizzleSaleReadAdapter;

  // Track created records for clean up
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
      code: `SBR_${testRunId}`,
      name: `Sales Test Branch ${testRunId}`,
      region: "Oromia",
      zone: "Bale",
      isActive: true,
    });

    // Seed test user
    await db.insert(usersTable).values({
      id: userId,
      branchId,
      fullName: `Sales Rep ${testRunId}`,
      username: `sales_rep_${testRunId}`,
      passwordHash: "test_hash",
      role: SYSTEM_ROLES.BRANCH_ADMIN,
      isActive: true,
    });

    // Seed product hierarchy
    await db.insert(productCategoriesTable).values({
      id: categoryId,
      code: `SCAT_${testRunId}`,
      name: "Carbonated Soft Drinks",
      isActive: true,
    });

    await db.insert(brandsTable).values({
      id: brandId,
      code: `SBRD_${testRunId}`,
      name: "Coca-Cola",
      isActive: true,
    });

    await db.insert(productsTable).values({
      id: productId,
      categoryId,
      brandId,
      code: `SPROD_${testRunId}`,
      name: "Coca-Cola Original",
      isActive: true,
    });

    await db.insert(productVariantsTable).values({
      id: variantId,
      productId,
      sku: `SSKU_${testRunId}`,
      name: "Coca-Cola 300ml RGB",
      sizeVolume: "300ml",
      packagingType: "Glass Bottle",
      unitsPerCrate: 24,
      unitPrice: "35.00",
      isActive: true,
    });

    // Seed test vehicle and driver for route sales
    await db.insert(vehiclesTable).values({
      id: vehicleId,
      branchId,
      code: `V_${testRunId}`,
      plateNumber: `ET-${testRunId}`,
      model: "Isuzu NPR",
      capacityCrates: 200,
      status: "ACTIVE",
      isActive: true,
    });

    await db.insert(driversTable).values({
      id: driverId,
      userId,
      branchId,
      assignedVehicleId: vehicleId,
      licenseNumber: `DL_${testRunId}`,
      isActive: true,
    });

    // Initialize repositories
    customerRepo = new DrizzleCustomerRepository(db);
    saleRepo = new DrizzleSaleRepository(db);
    paymentRepo = new DrizzlePaymentRepository(db);
    customerReadAdapter = new DrizzleCustomerReadAdapter(customerRepo);
    saleReadAdapter = new DrizzleSaleReadAdapter(saleRepo);
  });

  afterAll(async () => {
    // Teardown in reverse foreign key order
    if (createdPaymentIds.length > 0) {
      await db
        .delete(paymentsTable)
        .where(inArray(paymentsTable.id, createdPaymentIds));
    }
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
    await db.delete(usersTable).where(inArray(usersTable.id, [userId]));
    await db.delete(branchesTable).where(inArray(branchesTable.id, [branchId]));
  });

  describe("Customer Repository", () => {
    it("should persist a new customer and retrieve by ID and phone", async () => {
      const customer = Customer.create({
        branchId,
        name: "Hawi Cafe & Restaurant",
        phone: `+251911${testRunId.slice(0, 6)}`,
        businessName: "Hawi Cafe",
        address: "Bale Robe Stadium Road",
        creditLimit: "25000.00",
        isActive: true,
      });

      createdCustomerIds.push(customer.id);
      await customerRepo.save(customer);

      const found = await customerRepo.findById(customer.id);
      expect(found).not.toBeNull();
      expect(found?.name).toBe("Hawi Cafe & Restaurant");
      expect(found?.creditLimit).toBe("25000.00");
      expect(found?.currentCreditBalance).toBe("0.00");

      const byPhone = await customerRepo.findByPhone(customer.phone, branchId);
      expect(byPhone).not.toBeNull();
      expect(byPhone?.id).toBe(customer.id);
    });

    it("should acquire pessimistic row lock using findByIdForUpdate inside transaction", async () => {
      const customer = Customer.create({
        branchId,
        name: "Locked Customer",
        phone: `+251922${testRunId.slice(0, 6)}`,
        businessName: null,
        address: null,
        creditLimit: "15000.00",
        isActive: true,
      });

      createdCustomerIds.push(customer.id);
      await customerRepo.save(customer);

      await db.transaction(async (tx) => {
        const locked = await customerRepo.findByIdForUpdate(customer.id, tx);
        expect(locked).not.toBeNull();
        expect(locked?.id).toBe(customer.id);

        locked?.increaseCredit(4500);
        await customerRepo.save(locked!, tx);
      });

      const updated = await customerRepo.findById(customer.id);
      expect(updated?.currentCreditBalance).toBe("4500.00");
    });

    it("should list customers with search, active and credit balance filters", async () => {
      const result = await customerRepo.list({
        branchId,
        hasCreditBalance: true,
      });

      expect(result.total).toBeGreaterThanOrEqual(1);
      expect(
        result.customers.some((c) => parseFloat(c.currentCreditBalance) > 0),
      ).toBe(true);
    });
  });

  describe("Sale Repository", () => {
    it("should generate a sequential sale number", async () => {
      const saleNum = await saleRepo.generateNextSaleNumber("BALE");
      expect(saleNum).toMatch(/^SAL-BALE-\d{4}$/);
    });

    it("should atomically persist a sale header with multiple line items", async () => {
      const customerId = createdCustomerIds[0]!;
      const saleNumber = await saleRepo.generateNextSaleNumber("BALE");

      const sale = Sale.create({
        saleNumber: `${saleNumber}_${testRunId}`,
        branchId,
        channel: "BRANCH_COUNTER",
        vehicleId: null,
        driverId: null,
        soldByUserId: userId,
        customerId,
        discountAmount: "50.00",
        paidAmount: "500.00",
        notes: "Direct depot cash sale with credit remainder",
        items: [
          {
            variantId,
            quantity: 48, // 48 bottles * 35 ETB = 1680 ETB
            unitPrice: "35.00",
          },
        ],
      });

      createdSaleIds.push(sale.id);
      await saleRepo.save(sale);

      const retrieved = await saleRepo.findById(sale.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.saleNumber).toBe(sale.saleNumber);
      expect(retrieved?.totalAmount).toBe("1680.00");
      expect(retrieved?.discountAmount).toBe("50.00");
      expect(retrieved?.netAmount).toBe("1630.00");
      expect(retrieved?.paidAmount).toBe("500.00");
      expect(retrieved?.outstandingAmount).toBe("1130.00");
      expect(retrieved?.paymentStatus).toBe("PARTIAL");
      expect(retrieved?.lineItems).toHaveLength(1);
      expect(retrieved?.lineItems[0]!.quantity).toBe(48);
    });

    it("should list sales with channel and customer filter", async () => {
      const customerId = createdCustomerIds[0]!;
      const result = await saleRepo.list({
        branchId,
        customerId,
        channel: "BRANCH_COUNTER",
      });

      expect(result.total).toBeGreaterThanOrEqual(1);
      expect(result.sales[0]?.customerId).toBe(customerId);
    });
  });

  describe("Payment Repository", () => {
    it("should generate a sequential payment number", async () => {
      const payNum = await paymentRepo.generateNextPaymentNumber("BALE");
      expect(payNum).toMatch(/^PAY-BALE-\d{4}$/);
    });

    it("should persist and retrieve a payment receipt", async () => {
      const customerId = createdCustomerIds[0]!;
      const saleId = createdSaleIds[0]!;
      const paymentNumber = await paymentRepo.generateNextPaymentNumber("BALE");

      const payment = Payment.create({
        paymentNumber: `${paymentNumber}_${testRunId}`,
        saleId,
        customerId,
        branchId,
        receivedByUserId: userId,
        amount: "500.00",
        paymentMethod: PAYMENT_METHODS.CASH,
        transactionReference: null,
        notes: "Initial deposit for sale",
      });

      createdPaymentIds.push(payment.id);
      await paymentRepo.save(payment);

      const retrieved = await paymentRepo.findById(payment.id);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.amount).toBe("500.00");
      expect(retrieved?.paymentMethod).toBe("CASH");
      expect(retrieved?.saleId).toBe(saleId);
    });
  });

  describe("Customer & Sale Read Adapters", () => {
    it("should return credit summary via CustomerReadAdapter", async () => {
      const customerId = createdCustomerIds[1]!; // The one with 4500 credit balance
      const summary =
        await customerReadAdapter.getCustomerCreditSummary(customerId);
      expect(summary).not.toBeNull();
      expect(summary?.creditLimit).toBe(15000);
      expect(summary?.currentBalance).toBe(4500);
      expect(summary?.availableCredit).toBe(10500);
    });

    it("should return sales aggregate summary via SaleReadAdapter", async () => {
      const customerId = createdCustomerIds[0]!;
      const summary =
        await saleReadAdapter.getSalesSummaryByCustomer(customerId);
      expect(summary.totalSalesCount).toBeGreaterThanOrEqual(1);
      expect(summary.totalSalesValue).toBeGreaterThan(0);
      expect(summary.totalOutstanding).toBeGreaterThan(0);
    });
  });
});
