import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  customersTable,
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
  inventoryWarehouseBalancesTable,
  inventoryVehicleBalancesTable,
  vehiclesTable,
  driversTable,
  salesTable,
  saleItemsTable,
  paymentsTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
  financialAccountsTable,
  financialAccountTransactionsTable,
  inventoryValuationsTable,
  inventoryMovementsTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq, inArray } from "drizzle-orm";
import { Money } from "@occd/contracts";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { DrizzleFinancialAccountRepository } from "../src/modules/finance/infrastructure/drizzle-financial-account.repository.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import { FinanceAccountingService } from "../src/modules/finance/application/services/finance-accounting.service.js";
import { DrizzleInventoryValuationRepository } from "../src/modules/procurement/infrastructure/drizzle-inventory-valuation.repository.js";
import { InventoryValuation } from "../src/modules/procurement/domain/inventory-valuation.entity.js";
import { ProcessCounterSaleUseCase } from "../src/modules/sales/application/use-cases/process-counter-sale.use-case.js";
import { ProcessRouteSaleUseCase } from "../src/modules/sales/application/use-cases/process-route-sale.use-case.js";
import { BranchReadPort } from "../src/modules/inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../src/modules/products/application/ports/product-read.port.js";
import { RecordVehicleLoadingUseCase } from "../src/modules/fleet/application/use-cases/record-vehicle-loading.use-case.js";
import {
  vehicleLoadingDocumentsTable,
  vehicleLoadingLinesTable,
} from "../src/infrastructure/database/schema/fleet.schema.js";
import { STANDARD_ACCOUNTS } from "../src/modules/finance/domain/standard-accounts.js";

describe("Milestone 7 Slice 10: Sales-to-COGS Accounting & Vehicle Cost Flow Integration", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testBranchCode: string;
  let testUserId: string;
  let testCustomerId: string;
  let testCategoryId: string;
  let testBrandId: string;
  let testProductId: string;
  let testVariantIdValued: string;
  let testVariantIdUnvalued: string;
  let testVehicleId: string;
  let testDriverId: string;
  let testFiscalYearId: string;
  let testPeriodId: string;

  let financeService: FinanceAccountingService;
  let inventoryValuationRepo: DrizzleInventoryValuationRepository;
  let counterSaleUseCase: ProcessCounterSaleUseCase;
  let routeSaleUseCase: ProcessRouteSaleUseCase;

  let branchReadPort: BranchReadPort;
  let productReadPort: ProductReadPort;

  const createdSaleIds: string[] = [];
  const createdLoadingDocIds: string[] = [];

  async function getJournalBySourceReference(ref: string) {
    const [entry] = await db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.sourceReference, ref))
      .limit(1);
    if (!entry) return null;

    const lines = await db
      .select({
        id: journalLinesTable.id,
        accountId: journalLinesTable.accountId,
        accountCode: chartOfAccountsTable.code,
        accountName: chartOfAccountsTable.name,
        lineNumber: journalLinesTable.lineNumber,
        debitAmount: journalLinesTable.debitAmount,
        creditAmount: journalLinesTable.creditAmount,
        branchId: journalLinesTable.branchId,
        memo: journalLinesTable.memo,
      })
      .from(journalLinesTable)
      .innerJoin(
        chartOfAccountsTable,
        eq(journalLinesTable.accountId, chartOfAccountsTable.id),
      )
      .where(eq(journalLinesTable.journalEntryId, entry.id));

    const totalDebit = lines.reduce(
      (acc, l) => acc.add(Money.fromDecimal(l.debitAmount)),
      Money.zero(),
    );
    const totalCredit = lines.reduce(
      (acc, l) => acc.add(Money.fromDecimal(l.creditAmount)),
      Money.zero(),
    );

    return {
      ...entry,
      lines,
      totalDebit,
      totalCredit,
      isBalanced: totalDebit.equals(totalCredit),
    };
  }

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn("Database offline. Skipping integration tests.");
      return;
    }

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    // 1. Seed Branch
    testBranchCode = `COGS_${suffix.slice(-4)}`;
    const [branch] = await db
      .insert(branchesTable)
      .values({
        code: testBranchCode,
        name: `COGS Test Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Robee Central Market",
        isActive: true,
      })
      .returning();
    testBranchId = branch!.id;

    // 2. Seed User
    const [user] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `cogs_cashier_${suffix}`,
        passwordHash: "hash123",
        fullName: `COGS Cashier ${suffix}`,
        role: "BRANCH_ADMIN",
      })
      .returning();
    testUserId = user!.id;

    // 3. Seed Driver & Vehicle
    const [driverUser] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `cogs_driver_${suffix}`,
        passwordHash: "hash123",
        fullName: `COGS Driver ${suffix}`,
        role: "DRIVER",
      })
      .returning();

    const [vehicle] = await db
      .insert(vehiclesTable)
      .values({
        branchId: testBranchId,
        code: `TRK-${suffix.slice(-4)}`,
        plateNumber: `ETH-COGS-${suffix.slice(-4)}`,
        model: "Isuzu NPR",
        capacityCrates: 200,
        status: "ACTIVE",
      })
      .returning();
    testVehicleId = vehicle!.id;

    const [driver] = await db
      .insert(driversTable)
      .values({
        userId: driverUser!.id,
        branchId: testBranchId,
        licenseNumber: `DL-COGS-${suffix}`,
        isActive: true,
        assignedVehicleId: testVehicleId,
      })
      .returning();
    testDriverId = driver!.id;

    // 4. Seed Customer
    const [customer] = await db
      .insert(customersTable)
      .values({
        branchId: testBranchId,
        name: `COGS Customer ${suffix}`,
        phone: `+251912${suffix.slice(-6)}`,
        creditLimit: "50000.00",
        currentCreditBalance: "0.00",
      })
      .returning();
    testCustomerId = customer!.id;

    // 5. Seed Catalog (Valued variant & Unvalued variant)
    const [category] = await db
      .insert(productCategoriesTable)
      .values({
        code: `CAT_COGS_${suffix}`,
        name: "Beverages",
      })
      .returning();
    testCategoryId = category!.id;

    const [brand] = await db
      .insert(brandsTable)
      .values({
        code: `BRD_COGS_${suffix}`,
        name: "Coca Cola",
      })
      .returning();
    testBrandId = brand!.id;

    const [product] = await db
      .insert(productsTable)
      .values({
        code: `PRD_COGS_${suffix}`,
        name: "Coke 500ml",
        categoryId: testCategoryId,
        brandId: testBrandId,
      })
      .returning();
    testProductId = product!.id;

    const [vValued] = await db
      .insert(productVariantsTable)
      .values({
        productId: testProductId,
        sku: `SKU-VALUED-${suffix}`,
        name: "Coke 500ml Valued",
        packagingType: "Glass Bottle",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "50.00",
        isActive: true,
      })
      .returning();
    testVariantIdValued = vValued!.id;

    const [vUnvalued] = await db
      .insert(productVariantsTable)
      .values({
        productId: testProductId,
        sku: `SKU-UNVALUED-${suffix}`,
        name: "Coke 500ml Unvalued",
        packagingType: "Glass Bottle",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "50.00",
        isActive: true,
      })
      .returning();
    testVariantIdUnvalued = vUnvalued!.id;

    // 6. Seed Warehouse & Vehicle Balances
    await db.insert(inventoryWarehouseBalancesTable).values([
      {
        branchId: testBranchId,
        variantId: testVariantIdValued,
        quantityOnHand: 100,
        quantityReserved: 0,
      },
      {
        branchId: testBranchId,
        variantId: testVariantIdUnvalued,
        quantityOnHand: 100,
        quantityReserved: 0,
      },
    ]);

    await db.insert(inventoryVehicleBalancesTable).values([
      {
        vehicleId: testVehicleId,
        variantId: testVariantIdValued,
        quantityOnHand: 50,
      },
    ]);

    // 7. Seed Fiscal Year & Open Accounting Period
    const now = new Date();
    const curYear = now.getFullYear();
    const [fiscalYear] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: "GREGORIAN",
        name: `FY-COGS-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: "OPEN",
      })
      .returning();
    testFiscalYearId = fiscalYear!.id;

    const [period] = await db
      .insert(accountingPeriodsTable)
      .values({
        fiscalYearId: testFiscalYearId,
        periodNumber: now.getMonth() + 1,
        name: `M-COGS-${suffix}`,
        startDate: new Date(now.getFullYear(), now.getMonth(), 1)
          .toISOString()
          .slice(0, 10),
        endDate: new Date(now.getFullYear(), now.getMonth() + 1, 0)
          .toISOString()
          .slice(0, 10),
        status: "OPEN",
      })
      .returning();
    testPeriodId = period!.id;

    // 8. Setup Repositories & Finance Services
    const accountRepo = new DrizzleAccountRepository(db);
    const journalRepo = new DrizzleJournalRepository(db);
    const financialAccountRepo = new DrizzleFinancialAccountRepository(db);
    inventoryValuationRepo = new DrizzleInventoryValuationRepository(db);

    const postJournalUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );
    financeService = new FinanceAccountingService(
      postJournalUseCase,
      accountRepo,
      financialAccountRepo,
      inventoryValuationRepo,
    );

    await financeService.ensureStandardAccountsExist();

    // 9. Seed Inventory Valuation for Valued variant (100 units @ 30.00 ETB = 3000.00 ETB)
    const valuation = InventoryValuation.create({
      branchId: testBranchId,
      variantId: testVariantIdValued,
      quantityOnHand: 100,
      totalCostValue: "3000.00",
      averageUnitCost: "30.00",
    });
    await inventoryValuationRepo.save(valuation);

    // 10. Mock Read Ports for Sales Use Cases
    branchReadPort = {
      getBranchById: async (id) => {
        if (id === testBranchId) {
          return {
            id: testBranchId,
            code: testBranchCode,
            name: `COGS Test Branch ${suffix}`,
            isActive: true,
          };
        }
        return null;
      },
      getBranchesByIds: async (ids) => {
        if (ids.includes(testBranchId)) {
          return [
            {
              id: testBranchId,
              code: testBranchCode,
              name: "COGS Branch",
              isActive: true,
            },
          ];
        }
        return [];
      },
      listBranches: async () => [
        {
          id: testBranchId,
          code: testBranchCode,
          name: "COGS Branch",
          isActive: true,
        },
      ],
    };

    productReadPort = {
      getVariantById: async () => null,
      getVariantBySku: async () => null,
      getVariantsByIds: async (ids) => {
        const variants = [];
        if (ids.includes(testVariantIdValued)) {
          variants.push({
            variantId: testVariantIdValued,
            productId: testProductId,
            productCode: `PRD_COGS_${suffix}`,
            productName: "Coke 500ml",
            categoryId: testCategoryId,
            categoryCode: `CAT_COGS_${suffix}`,
            categoryName: "Beverages",
            brandId: testBrandId,
            brandCode: `BRD_COGS_${suffix}`,
            brandName: "Coca Cola",
            sku: `SKU-VALUED-${suffix}`,
            variantName: "Coke 500ml Valued",
            packagingType: "Glass Bottle",
            sizeVolume: "500ml",
            unitsPerCrate: 24,
            unitPrice: "50.00",
            isActive: true,
          });
        }
        if (ids.includes(testVariantIdUnvalued)) {
          variants.push({
            variantId: testVariantIdUnvalued,
            productId: testProductId,
            productCode: `PRD_COGS_${suffix}`,
            productName: "Coke 500ml",
            categoryId: testCategoryId,
            categoryCode: `CAT_COGS_${suffix}`,
            categoryName: "Beverages",
            brandId: testBrandId,
            brandCode: `BRD_COGS_${suffix}`,
            brandName: "Coca Cola",
            sku: `SKU-UNVALUED-${suffix}`,
            variantName: "Coke 500ml Unvalued",
            packagingType: "Glass Bottle",
            sizeVolume: "500ml",
            unitsPerCrate: 24,
            unitPrice: "50.00",
            isActive: true,
          });
        }
        return variants;
      },
      getActiveCatalogVariants: async () => [],
    };

    counterSaleUseCase = new ProcessCounterSaleUseCase(
      db,
      branchReadPort,
      productReadPort,
      financeService,
    );

    routeSaleUseCase = new ProcessRouteSaleUseCase(
      db,
      branchReadPort,
      productReadPort,
      financeService,
    );
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    for (const saleId of createdSaleIds) {
      const [sale] = await db
        .select()
        .from(salesTable)
        .where(eq(salesTable.id, saleId))
        .limit(1);
      if (sale) {
        const [journal] = await db
          .select()
          .from(journalEntriesTable)
          .where(eq(journalEntriesTable.sourceReference, sale.saleNumber))
          .limit(1);
        if (journal) {
          await db
            .delete(financialAccountTransactionsTable)
            .where(
              eq(financialAccountTransactionsTable.journalEntryId, journal.id),
            );
          await db
            .delete(journalLinesTable)
            .where(eq(journalLinesTable.journalEntryId, journal.id));
          await db
            .delete(journalEntriesTable)
            .where(eq(journalEntriesTable.id, journal.id));
        }
      }
      await db.delete(paymentsTable).where(eq(paymentsTable.saleId, saleId));
      await db.delete(saleItemsTable).where(eq(saleItemsTable.saleId, saleId));
      await db.delete(salesTable).where(eq(salesTable.id, saleId));
    }

    for (const docId of createdLoadingDocIds) {
      await db
        .delete(vehicleLoadingLinesTable)
        .where(eq(vehicleLoadingLinesTable.loadingDocumentId, docId));
      await db
        .delete(vehicleLoadingDocumentsTable)
        .where(eq(vehicleLoadingDocumentsTable.id, docId));
    }

    if (testBranchId)
      await db
        .delete(inventoryValuationsTable)
        .where(eq(inventoryValuationsTable.branchId, testBranchId));
    if (testBranchId)
      await db
        .delete(inventoryWarehouseBalancesTable)
        .where(eq(inventoryWarehouseBalancesTable.branchId, testBranchId));
    if (testVehicleId)
      await db
        .delete(inventoryVehicleBalancesTable)
        .where(eq(inventoryVehicleBalancesTable.vehicleId, testVehicleId));
    const variantIds = [testVariantIdValued, testVariantIdUnvalued].filter(
      Boolean,
    );
    if (variantIds.length > 0) {
      await db
        .delete(inventoryMovementsTable)
        .where(inArray(inventoryMovementsTable.variantId, variantIds));
    }
    if (testVehicleId)
      await db.delete(vehiclesTable).where(eq(vehiclesTable.id, testVehicleId));
    if (testDriverId)
      await db.delete(driversTable).where(eq(driversTable.id, testDriverId));
    if (testProductId)
      await db
        .delete(productVariantsTable)
        .where(eq(productVariantsTable.productId, testProductId));
    if (testProductId)
      await db.delete(productsTable).where(eq(productsTable.id, testProductId));
    if (testBrandId)
      await db.delete(brandsTable).where(eq(brandsTable.id, testBrandId));
    if (testCategoryId)
      await db
        .delete(productCategoriesTable)
        .where(eq(productCategoriesTable.id, testCategoryId));
    if (testCustomerId)
      await db
        .delete(customersTable)
        .where(eq(customersTable.id, testCustomerId));
    if (testPeriodId)
      await db
        .delete(accountingPeriodsTable)
        .where(eq(accountingPeriodsTable.id, testPeriodId));
    if (testFiscalYearId)
      await db
        .delete(fiscalYearsTable)
        .where(eq(fiscalYearsTable.id, testFiscalYearId));
    if (testBranchId)
      await db.delete(usersTable).where(eq(usersTable.branchId, testBranchId));
    if (testBranchId)
      await db
        .delete(financialAccountsTable)
        .where(eq(financialAccountsTable.branchId, testBranchId));
    if (testBranchId)
      await db.delete(branchesTable).where(eq(branchesTable.id, testBranchId));
  });

  it("posts balanced GL journal with 5010 COGS and 1040 Inventory depletion upon Counter Sale of valued stock", async () => {
    if (!isDbOnline) return;

    // 10 units @ 50.00 ETB = 500.00 ETB. Valued at AVCO 30.00 ETB -> COGS = 300.00 ETB
    const sale = await counterSaleUseCase.execute(
      {
        branchId: testBranchId,
        customerId: testCustomerId,
        paymentMethod: "CASH",
        paidAmount: "500.00",
        items: [
          { variantId: testVariantIdValued, quantity: 10, unitPrice: "50.00" },
        ],
      },
      testUserId,
    );

    createdSaleIds.push(sale.id);

    const journal = await getJournalBySourceReference(sale.saleNumber);
    expect(journal).not.toBeNull();
    expect(journal?.isBalanced).toBe(true);

    // Verify lines
    const cashLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.CASH_ON_HAND.code,
    );
    const revLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.BEVERAGE_REVENUE.code,
    );
    const cogsLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.COGS.code,
    );
    const invLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
    );

    expect(cashLine).toBeDefined();
    expect(cashLine?.debitAmount).toBe("500.00");
    expect(cashLine?.creditAmount).toBe("0.00");

    expect(revLine).toBeDefined();
    expect(revLine?.debitAmount).toBe("0.00");
    expect(revLine?.creditAmount).toBe("500.00");

    expect(cogsLine).toBeDefined();
    expect(cogsLine?.debitAmount).toBe("300.00");
    expect(cogsLine?.creditAmount).toBe("0.00");

    expect(invLine).toBeDefined();
    expect(invLine?.debitAmount).toBe("0.00");
    expect(invLine?.creditAmount).toBe("300.00");

    // Total debits = 500 + 300 = 800; Total credits = 500 + 300 = 800
    const totalDebits = journal?.lines.reduce(
      (s, l) => s + parseFloat(l.debitAmount),
      0,
    );
    const totalCredits = journal?.lines.reduce(
      (s, l) => s + parseFloat(l.creditAmount),
      0,
    );
    expect(totalDebits).toBeCloseTo(800.0, 2);
    expect(totalCredits).toBeCloseTo(800.0, 2);

    // Verify InventoryValuation state in database
    const updatedValuation =
      await inventoryValuationRepo.findByBranchAndVariant(
        testBranchId,
        testVariantIdValued,
      );
    expect(updatedValuation).not.toBeNull();
    expect(updatedValuation?.quantityOnHand).toBe(90);
    expect(updatedValuation?.totalCostValue).toBe("2700.00");
    expect(parseFloat(updatedValuation?.averageUnitCost!)).toBeCloseTo(30.0, 2);
  });

  it("posts balanced GL journal with 5010 COGS and 1040 Inventory depletion upon Route Sale from vehicle", async () => {
    if (!isDbOnline) return;

    // 5 units from vehicle @ 50.00 ETB = 250.00 ETB. Valued at AVCO 30.00 ETB -> COGS = 150.00 ETB
    const sale = await routeSaleUseCase.execute(
      {
        vehicleId: testVehicleId,
        driverId: testDriverId,
        customerId: testCustomerId,
        paymentMethod: "CASH",
        paidAmount: "250.00",
        items: [
          { variantId: testVariantIdValued, quantity: 5, unitPrice: "50.00" },
        ],
      },
      testUserId,
    );

    createdSaleIds.push(sale.id);

    const journal = await getJournalBySourceReference(sale.saleNumber);
    expect(journal).not.toBeNull();
    expect(journal?.isBalanced).toBe(true);

    const cogsLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.COGS.code,
    );
    const invLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
    );

    expect(cogsLine).toBeDefined();
    expect(cogsLine?.debitAmount).toBe("150.00");

    expect(invLine).toBeDefined();
    expect(invLine?.creditAmount).toBe("150.00");

    // InventoryValuation depleted by 5 more units
    const updatedValuation =
      await inventoryValuationRepo.findByBranchAndVariant(
        testBranchId,
        testVariantIdValued,
      );
    expect(updatedValuation?.quantityOnHand).toBe(85);
    expect(updatedValuation?.totalCostValue).toBe("2550.00");
    expect(parseFloat(updatedValuation?.averageUnitCost!)).toBeCloseTo(30.0, 2);
  });

  it("enforces zero fabricated historical costs: unvalued inventory posts revenue-only journal with 0 COGS lines", async () => {
    if (!isDbOnline) return;

    // 5 units of unvalued variant @ 50.00 ETB = 250.00 ETB
    const sale = await counterSaleUseCase.execute(
      {
        branchId: testBranchId,
        customerId: testCustomerId,
        paymentMethod: "CASH",
        paidAmount: "250.00",
        items: [
          { variantId: testVariantIdUnvalued, quantity: 5, unitPrice: "50.00" },
        ],
      },
      testUserId,
    );

    createdSaleIds.push(sale.id);

    const journal = await getJournalBySourceReference(sale.saleNumber);
    expect(journal).not.toBeNull();
    expect(journal?.isBalanced).toBe(true);

    // Revenue and Cash lines exist
    const cashLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.CASH_ON_HAND.code,
    );
    const revLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.BEVERAGE_REVENUE.code,
    );
    expect(cashLine).toBeDefined();
    expect(revLine).toBeDefined();

    // STRICT INVARIANT: ZERO fabricated COGS lines
    const cogsLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.COGS.code,
    );
    const invLine = journal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
    );
    expect(cogsLine).toBeUndefined();
    expect(invLine).toBeUndefined();

    // Journal remains perfectly balanced with only cash and revenue
    expect(journal?.totalDebit.toFixed(2)).toBe("250.00");
    expect(journal?.totalCredit.toFixed(2)).toBe("250.00");
  });

  it("enforces vehicle movement invariant: vehicle loading does not post to the General Ledger (0 GL entries)", async () => {
    if (!isDbOnline) return;

    const loadingUseCase = new RecordVehicleLoadingUseCase(
      db,
      branchReadPort,
      productReadPort,
    );
    const loadDoc = await loadingUseCase.execute(
      {
        branchId: testBranchId,
        vehicleId: testVehicleId,
        driverId: testDriverId,
        items: [{ variantId: testVariantIdValued, crates: 1, looseUnits: 0 }],
      },
      testUserId,
    );
    createdLoadingDocIds.push(loadDoc.id);

    const journal = await getJournalBySourceReference(loadDoc.documentNumber);
    expect(journal).toBeNull();
  });
});
