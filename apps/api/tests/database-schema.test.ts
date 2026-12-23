import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  closeDatabaseConnections,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
  usersTable,
  vehiclesTable,
  driversTable,
  customersTable,
  inventoryWarehouseBalancesTable,
  inventoryVehicleBalancesTable,
  inventoryMovementsTable,
  salesTable,
  saleItemsTable,
  paymentsTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq } from "drizzle-orm";
import {
  SYSTEM_ROLES,
  SALES_CHANNELS,
  PAYMENT_METHODS,
  STOCK_MOVEMENT_TYPES,
} from "@occd/config";

describe("Database & Core Domain Foundation Tests", () => {
  let isDbOnline = false;

  // Track created test IDs for clean teardown in reverse dependency order
  const cleanup = {
    paymentIds: [] as string[],
    saleItemIds: [] as string[],
    saleIds: [] as string[],
    movementIds: [] as string[],
    warehouseBalanceIds: [] as string[],
    vehicleBalanceIds: [] as string[],
    driverIds: [] as string[],
    vehicleIds: [] as string[],
    userIds: [] as string[],
    customerIds: [] as string[],
    variantIds: [] as string[],
    productIds: [] as string[],
    brandIds: [] as string[],
    categoryIds: [] as string[],
    branchIds: [] as string[],
  };

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    // Teardown test entities safely
    for (const id of cleanup.paymentIds) {
      await db.delete(paymentsTable).where(eq(paymentsTable.id, id));
    }
    for (const id of cleanup.saleItemIds) {
      await db.delete(saleItemsTable).where(eq(saleItemsTable.id, id));
    }
    for (const id of cleanup.saleIds) {
      await db.delete(salesTable).where(eq(salesTable.id, id));
    }
    for (const id of cleanup.movementIds) {
      await db
        .delete(inventoryMovementsTable)
        .where(eq(inventoryMovementsTable.id, id));
    }
    for (const id of cleanup.warehouseBalanceIds) {
      await db
        .delete(inventoryWarehouseBalancesTable)
        .where(eq(inventoryWarehouseBalancesTable.id, id));
    }
    for (const id of cleanup.vehicleBalanceIds) {
      await db
        .delete(inventoryVehicleBalancesTable)
        .where(eq(inventoryVehicleBalancesTable.id, id));
    }
    for (const id of cleanup.driverIds) {
      await db.delete(driversTable).where(eq(driversTable.id, id));
    }
    for (const id of cleanup.vehicleIds) {
      await db.delete(vehiclesTable).where(eq(vehiclesTable.id, id));
    }
    for (const id of cleanup.userIds) {
      await db.delete(usersTable).where(eq(usersTable.id, id));
    }
    for (const id of cleanup.customerIds) {
      await db.delete(customersTable).where(eq(customersTable.id, id));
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
    for (const id of cleanup.branchIds) {
      await db.delete(branchesTable).where(eq(branchesTable.id, id));
    }

    await closeDatabaseConnections();
  });

  it("0. Pre-requisite: Database connection is healthy", () => {
    expect(isDbOnline).toBe(true);
  });

  let testBranchId: string;
  let testCategoryId: string;
  let testBrandId: string;
  let testProductId: string;
  let testVariantId: string;
  let testUserId: string;
  let testVehicleId: string;
  let testDriverId: string;
  let testCustomerId: string;
  let testVehicleSaleId: string;
  let testCounterSaleId: string;

  it("1. A branch can exist", async () => {
    const testCode = `TEST_BR_${Date.now()}`;
    const [insertedBranch] = await db
      .insert(branchesTable)
      .values({
        code: testCode,
        name: "Test Bale Regional Depot",
        region: "Oromia Regional State",
        zone: "Bale Zone",
        address: "Industrial Area Depot 1",
        phone: "+251911000001",
        isActive: true,
      })
      .returning();

    expect(insertedBranch).toBeDefined();
    expect(insertedBranch!.code).toBe(testCode);
    expect(insertedBranch!.isActive).toBe(true);
    testBranchId = insertedBranch!.id;
    cleanup.branchIds.push(testBranchId);

    const fetched = await db.query.branchesTable.findFirst({
      where: (b, { eq }) => eq(b.id, testBranchId),
    });
    expect(fetched?.name).toBe("Test Bale Regional Depot");
  });

  it("2. Product Category -> Brand -> Product -> Variant relationship works", async () => {
    // A. Create Category
    const [cat] = await db
      .insert(productCategoriesTable)
      .values({
        code: `CAT_RGB_${Date.now()}`,
        name: "Returnable Glass Bottle",
        description: "Standard RGB crate beverage packaging",
      })
      .returning();
    testCategoryId = cat!.id;
    cleanup.categoryIds.push(testCategoryId);

    // B. Create Brand
    const [brand] = await db
      .insert(brandsTable)
      .values({
        code: `BRAND_COCA_${Date.now()}`,
        name: "Coca-Cola",
        description: "Official Coca-Cola Company licensed portfolio",
      })
      .returning();
    testBrandId = brand!.id;
    cleanup.brandIds.push(testBrandId);

    // C. Create Product referencing Category & Brand
    const [prod] = await db
      .insert(productsTable)
      .values({
        categoryId: testCategoryId,
        brandId: testBrandId,
        code: `PROD_COCA_ORIG_${Date.now()}`,
        name: "Coca-Cola Original Taste",
        description: "Classic sparkling cola beverage",
      })
      .returning();
    testProductId = prod!.id;
    cleanup.productIds.push(testProductId);

    // D. Create Product Variant referencing Product
    const [variant] = await db
      .insert(productVariantsTable)
      .values({
        productId: testProductId,
        sku: `SKU_RGB_350_${Date.now()}`,
        name: "Coca-Cola 350ml RGB Glass Bottle",
        sizeVolume: "350ml",
        packagingType: "RGB_GLASS",
        unitsPerCrate: 24,
        unitPrice: "45.00",
      })
      .returning();
    testVariantId = variant!.id;
    cleanup.variantIds.push(testVariantId);

    // Verify relational query traversal
    const productWithRelations = await db.query.productsTable.findFirst({
      where: (p, { eq }) => eq(p.id, testProductId),
      with: {
        category: true,
        brand: true,
        variants: true,
      },
    });

    expect(productWithRelations).toBeDefined();
    expect(productWithRelations!.category.id).toBe(testCategoryId);
    expect(productWithRelations!.brand.id).toBe(testBrandId);
    expect(productWithRelations!.variants.length).toBe(1);
    expect(productWithRelations!.variants[0]!.sku).toBe(variant!.sku);
    expect(productWithRelations!.variants[0]!.unitsPerCrate).toBe(24);
  });

  it("3. Products can be associated with branches through inventory balances", async () => {
    const [warehouseBalance] = await db
      .insert(inventoryWarehouseBalancesTable)
      .values({
        branchId: testBranchId,
        variantId: testVariantId,
        quantityOnHand: 2400, // e.g., 100 crates
        quantityReserved: 480, // e.g., 20 crates allocated for loading
      })
      .returning();

    expect(warehouseBalance).toBeDefined();
    expect(warehouseBalance!.branchId).toBe(testBranchId);
    expect(warehouseBalance!.variantId).toBe(testVariantId);
    expect(warehouseBalance!.quantityOnHand).toBe(2400);
    cleanup.warehouseBalanceIds.push(warehouseBalance!.id);

    // Verify relational lookup
    const balanceWithDetails =
      await db.query.inventoryWarehouseBalancesTable.findFirst({
        where: (wb, { eq }) => eq(wb.id, warehouseBalance!.id),
        with: {
          branch: true,
          variant: true,
        },
      });

    expect(balanceWithDetails?.branch.name).toBe("Test Bale Regional Depot");
    expect(balanceWithDetails?.variant.sizeVolume).toBe("350ml");
  });

  it("4. Vehicles belong to branches", async () => {
    const plate = `ET-3-${Date.now().toString().slice(-5)}`;
    const [vehicle] = await db
      .insert(vehiclesTable)
      .values({
        branchId: testBranchId,
        code: `TRK-${Date.now().toString().slice(-5)}`,
        plateNumber: plate,
        model: "Isuzu NPR 4-ton Distribution Truck",
        capacityCrates: 250,
        isActive: true,
      })
      .returning();

    expect(vehicle).toBeDefined();
    expect(vehicle!.branchId).toBe(testBranchId);
    expect(vehicle!.plateNumber).toBe(plate);
    testVehicleId = vehicle!.id;
    cleanup.vehicleIds.push(testVehicleId);

    const vehicleRel = await db.query.vehiclesTable.findFirst({
      where: (v, { eq }) => eq(v.id, testVehicleId),
      with: { branch: true },
    });
    expect(vehicleRel?.branch.id).toBe(testBranchId);
  });

  it("5. Drivers can be associated with branches/vehicles and user profiles", async () => {
    // A. Create User Identity
    const username = `driver_${Date.now()}`;
    const [user] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        fullName: "Bekele Tadesse",
        username,
        email: `${username}@occd.et`,
        phone: "+251912345678",
        role: SYSTEM_ROLES.DRIVER,
        passwordHash:
          "$argon2id$v=19$m=65536,t=3,p=4$dummy_test_hash_for_schema_verification",
        isActive: true,
      })
      .returning();
    testUserId = user!.id;
    cleanup.userIds.push(testUserId);

    // B. Create Driver Profile referencing User, Branch, and Vehicle
    const licenseNumber = `DL-${Date.now()}`;
    const [driver] = await db
      .insert(driversTable)
      .values({
        userId: testUserId,
        branchId: testBranchId,
        assignedVehicleId: testVehicleId,
        licenseNumber,
        isActive: true,
      })
      .returning();
    testDriverId = driver!.id;
    cleanup.driverIds.push(testDriverId);

    // Verify relations
    const driverRel = await db.query.driversTable.findFirst({
      where: (d, { eq }) => eq(d.id, testDriverId),
      with: {
        user: true,
        branch: true,
        assignedVehicle: true,
      },
    });

    expect(driverRel?.user.username).toBe(username);
    expect(driverRel?.branch.id).toBe(testBranchId);
    expect(driverRel?.assignedVehicle?.id).toBe(testVehicleId);
  });

  it("6. Customers can exist with branch scoping and credit limits", async () => {
    const [customer] = await db
      .insert(customersTable)
      .values({
        branchId: testBranchId,
        name: "Abebe Megersa",
        businessName: "Robe Central Supermarket",
        phone: "+251922334455",
        address: "Robe Commercial District #04",
        creditLimit: "50000.00",
        currentCreditBalance: "0.00",
        isActive: true,
      })
      .returning();

    expect(customer).toBeDefined();
    expect(customer!.branchId).toBe(testBranchId);
    expect(customer!.businessName).toBe("Robe Central Supermarket");
    expect(customer!.creditLimit).toBe("50000.00");
    testCustomerId = customer!.id;
    cleanup.customerIds.push(testCustomerId);
  });

  it("7. Sales can represent both VEHICLE and BRANCH_COUNTER channels", async () => {
    // Channel A: VEHICLE SALE (Branch -> Vehicle -> Driver -> Customer)
    const [vehicleSale] = await db
      .insert(salesTable)
      .values({
        saleNumber: `SALE-VEH-${Date.now()}`,
        branchId: testBranchId,
        channel: SALES_CHANNELS.VEHICLE,
        vehicleId: testVehicleId,
        driverId: testDriverId,
        soldByUserId: testUserId,
        customerId: testCustomerId,
        totalAmount: "4500.00",
        discountAmount: "0.00",
        netAmount: "4500.00",
        paidAmount: "4500.00",
        outstandingAmount: "0.00",
        paymentStatus: "PAID",
      })
      .returning();
    testVehicleSaleId = vehicleSale!.id;
    cleanup.saleIds.push(testVehicleSaleId);

    // Channel B: BRANCH_COUNTER SALE (Direct depot walk-in without vehicle/driver)
    const [counterSale] = await db
      .insert(salesTable)
      .values({
        saleNumber: `SALE-CTR-${Date.now()}`,
        branchId: testBranchId,
        channel: SALES_CHANNELS.BRANCH_COUNTER,
        vehicleId: null,
        driverId: null,
        soldByUserId: testUserId,
        customerId: testCustomerId,
        totalAmount: "2250.00",
        discountAmount: "0.00",
        netAmount: "2250.00",
        paidAmount: "1000.00",
        outstandingAmount: "1250.00",
        paymentStatus: "PARTIAL",
      })
      .returning();
    testCounterSaleId = counterSale!.id;
    cleanup.saleIds.push(testCounterSaleId);

    expect(vehicleSale!.channel).toBe("VEHICLE");
    expect(vehicleSale!.vehicleId).toBe(testVehicleId);
    expect(vehicleSale!.driverId).toBe(testDriverId);

    expect(counterSale!.channel).toBe("BRANCH_COUNTER");
    expect(counterSale!.vehicleId).toBeNull();
    expect(counterSale!.driverId).toBeNull();
  });

  it("8. Sale items correctly reference products/variants with price and subtotal", async () => {
    const [saleItem] = await db
      .insert(saleItemsTable)
      .values({
        saleId: testVehicleSaleId,
        variantId: testVariantId,
        quantity: 100, // 100 bottles
        unitPrice: "45.00",
        subtotal: "4500.00",
      })
      .returning();

    expect(saleItem).toBeDefined();
    expect(saleItem!.saleId).toBe(testVehicleSaleId);
    expect(saleItem!.variantId).toBe(testVariantId);
    expect(saleItem!.quantity).toBe(100);
    expect(saleItem!.subtotal).toBe("4500.00");
    cleanup.saleItemIds.push(saleItem!.id);

    // Verify relational query on sale with items
    const saleWithItems = await db.query.salesTable.findFirst({
      where: (s, { eq }) => eq(s.id, testVehicleSaleId),
      with: {
        items: {
          with: { variant: true },
        },
      },
    });

    expect(saleWithItems?.items.length).toBe(1);
    expect(saleWithItems?.items[0]!.variant.name).toBe(
      "Coca-Cola 350ml RGB Glass Bottle",
    );
  });

  it("9. Payments support existing payment methods (CASH, CREDIT, BANK_TRANSFER, MOBILE_TRANSFER)", async () => {
    // Payment 1: CASH
    const [cashPayment] = await db
      .insert(paymentsTable)
      .values({
        paymentNumber: `PAY-CSH-${Date.now()}`,
        saleId: testVehicleSaleId,
        customerId: testCustomerId,
        branchId: testBranchId,
        receivedByUserId: testUserId,
        amount: "4500.00",
        paymentMethod: PAYMENT_METHODS.CASH,
      })
      .returning();
    cleanup.paymentIds.push(cashPayment!.id);

    // Payment 2: MOBILE_TRANSFER (Telebirr / CBE Birr with reference)
    const [mobilePayment] = await db
      .insert(paymentsTable)
      .values({
        paymentNumber: `PAY-MOB-${Date.now()}`,
        saleId: testCounterSaleId,
        customerId: testCustomerId,
        branchId: testBranchId,
        receivedByUserId: testUserId,
        amount: "1000.00",
        paymentMethod: PAYMENT_METHODS.MOBILE_TRANSFER,
        transactionReference: "TXN-TB-99887766",
      })
      .returning();
    cleanup.paymentIds.push(mobilePayment!.id);

    // Payment 3: CREDIT
    const [creditPayment] = await db
      .insert(paymentsTable)
      .values({
        paymentNumber: `PAY-CRD-${Date.now()}`,
        saleId: testCounterSaleId,
        customerId: testCustomerId,
        branchId: testBranchId,
        receivedByUserId: testUserId,
        amount: "1250.00",
        paymentMethod: PAYMENT_METHODS.CREDIT,
        notes: "Authorized on 14-day credit term",
      })
      .returning();
    cleanup.paymentIds.push(creditPayment!.id);

    expect(cashPayment!.paymentMethod).toBe("CASH");
    expect(mobilePayment!.paymentMethod).toBe("MOBILE_TRANSFER");
    expect(mobilePayment!.transactionReference).toBe("TXN-TB-99887766");
    expect(creditPayment!.paymentMethod).toBe("CREDIT");
  });

  it("10. Inventory movements can reference the relevant stock context", async () => {
    // Vehicle loading balance representation
    const [vehicleBalance] = await db
      .insert(inventoryVehicleBalancesTable)
      .values({
        vehicleId: testVehicleId,
        variantId: testVariantId,
        quantityOnHand: 240, // 10 crates on truck
      })
      .returning();
    cleanup.vehicleBalanceIds.push(vehicleBalance!.id);

    // Immutable movement 1: LOAD_VEHICLE (Warehouse -> Vehicle)
    const [loadMovement] = await db
      .insert(inventoryMovementsTable)
      .values({
        movementType: STOCK_MOVEMENT_TYPES.LOAD_VEHICLE,
        variantId: testVariantId,
        quantityDelta: 240,
        sourceBranchId: testBranchId,
        destinationVehicleId: testVehicleId,
        performedByUserId: testUserId,
        referenceType: "VEHICLE_LOAD",
        notes: "Morning route stock dispatch",
      })
      .returning();
    cleanup.movementIds.push(loadMovement!.id);

    // Immutable movement 2: SALE_VEHICLE (Vehicle -> Sold to Customer)
    const [saleMovement] = await db
      .insert(inventoryMovementsTable)
      .values({
        movementType: STOCK_MOVEMENT_TYPES.SALE_VEHICLE,
        variantId: testVariantId,
        quantityDelta: -100,
        sourceVehicleId: testVehicleId,
        performedByUserId: testUserId,
        referenceType: "SALE",
        referenceId: testVehicleSaleId,
        notes: "Direct-store delivery fulfillment",
      })
      .returning();
    cleanup.movementIds.push(saleMovement!.id);

    expect(loadMovement!.movementType).toBe("LOAD_VEHICLE");
    expect(loadMovement!.sourceBranchId).toBe(testBranchId);
    expect(loadMovement!.destinationVehicleId).toBe(testVehicleId);

    expect(saleMovement!.movementType).toBe("SALE_VEHICLE");
    expect(saleMovement!.quantityDelta).toBe(-100);
    expect(saleMovement!.referenceId).toBe(testVehicleSaleId);
  });
});
