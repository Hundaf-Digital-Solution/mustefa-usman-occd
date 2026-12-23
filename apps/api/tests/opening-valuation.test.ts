import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
  inventoryValuationsTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq, inArray } from "drizzle-orm";
import { Money } from "@occd/contracts";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import { DrizzleInventoryValuationRepository } from "../src/modules/procurement/infrastructure/drizzle-inventory-valuation.repository.js";
import { InitializeOpeningValuationUseCase } from "../src/modules/procurement/application/use-cases/initialize-opening-valuation.use-case.js";
import { GetInventoryValuationUseCase } from "../src/modules/procurement/application/use-cases/get-inventory-valuation.use-case.js";
import { ListInventoryValuationsUseCase } from "../src/modules/procurement/application/use-cases/list-inventory-valuations.use-case.js";
import { BranchReadPort } from "../src/modules/inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../src/modules/products/application/ports/product-read.port.js";
import { STANDARD_ACCOUNTS } from "../src/modules/finance/domain/standard-accounts.js";
import { BusinessRuleError } from "../src/shared/errors/app-error.js";

describe("Milestone 7 Slice 11: Opening Valuation & Cutover Ledger", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testBranchCode: string;
  let testBranchName: string;
  let testUserId: string;
  let testCategoryId: string;
  let testBrandId: string;
  let testProductId: string;
  let testVariantIdA: string;
  let testVariantIdB: string;
  let testFiscalYearId: string;
  let testPeriodId: string;

  let initializeUseCase: InitializeOpeningValuationUseCase;
  let getValuationUseCase: GetInventoryValuationUseCase;
  let listValuationsUseCase: ListInventoryValuationsUseCase;
  let valuationRepo: DrizzleInventoryValuationRepository;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn("Database offline. Skipping integration tests.");
      return;
    }

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    // 1. Seed Branch
    testBranchCode = `OPEN_${suffix.slice(-4)}`;
    testBranchName = `Opening Val Branch ${suffix}`;
    const [branch] = await db
      .insert(branchesTable)
      .values({
        code: testBranchCode,
        name: testBranchName,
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
        username: `open_admin_${suffix}`,
        passwordHash: "hash123",
        fullName: `Opening Admin ${suffix}`,
        role: "BRANCH_ADMIN",
      })
      .returning();
    testUserId = user!.id;

    // 3. Seed Catalog
    const [category] = await db
      .insert(productCategoriesTable)
      .values({
        code: `CAT_OP_${suffix}`,
        name: "Beverages",
      })
      .returning();
    testCategoryId = category!.id;

    const [brand] = await db
      .insert(brandsTable)
      .values({
        code: `BRD_OP_${suffix}`,
        name: "Coca Cola",
      })
      .returning();
    testBrandId = brand!.id;

    const [product] = await db
      .insert(productsTable)
      .values({
        code: `PRD_OP_${suffix}`,
        name: "Coke 500ml",
        categoryId: testCategoryId,
        brandId: testBrandId,
      })
      .returning();
    testProductId = product!.id;

    const [vA] = await db
      .insert(productVariantsTable)
      .values({
        productId: testProductId,
        sku: `SKU-OP-A-${suffix}`,
        name: "Coke 500ml Glass",
        packagingType: "Glass Bottle",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "40.00",
        isActive: true,
      })
      .returning();
    testVariantIdA = vA!.id;

    const [vB] = await db
      .insert(productVariantsTable)
      .values({
        productId: testProductId,
        sku: `SKU-OP-B-${suffix}`,
        name: "Coke 330ml Can",
        packagingType: "Can",
        sizeVolume: "330ml",
        unitsPerCrate: 24,
        unitPrice: "45.00",
        isActive: true,
      })
      .returning();
    testVariantIdB = vB!.id;

    // 4. Seed Fiscal Year & Period
    const now = new Date();
    const curYear = now.getFullYear();
    const [fiscalYear] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: "GREGORIAN",
        name: `FY-OP-${suffix}`,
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
        name: `M-OP-${suffix}`,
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

    // 5. Repositories & Services
    const accountRepo = new DrizzleAccountRepository(db);
    const journalRepo = new DrizzleJournalRepository(db);
    valuationRepo = new DrizzleInventoryValuationRepository(db);
    const postJournalUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );

    // Mock ports
    const branchReadPort: BranchReadPort = {
      getBranchById: async (id) => {
        if (id === testBranchId) {
          return {
            id: testBranchId,
            code: testBranchCode,
            name: testBranchName,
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
              name: testBranchName,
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
          name: testBranchName,
          isActive: true,
        },
      ],
    };

    const productReadPort: ProductReadPort = {
      getVariantById: async (id) => {
        if (id === testVariantIdA) {
          return {
            variantId: testVariantIdA,
            productId: testProductId,
            productCode: `PRD_OP_${suffix}`,
            productName: "Coke 500ml",
            categoryId: testCategoryId,
            categoryCode: `CAT_OP_${suffix}`,
            categoryName: "Beverages",
            brandId: testBrandId,
            brandCode: `BRD_OP_${suffix}`,
            brandName: "Coca Cola",
            sku: `SKU-OP-A-${suffix}`,
            variantName: "Coke 500ml Glass",
            packagingType: "Glass Bottle",
            sizeVolume: "500ml",
            unitsPerCrate: 24,
            unitPrice: "40.00",
            isActive: true,
          };
        }
        if (id === testVariantIdB) {
          return {
            variantId: testVariantIdB,
            productId: testProductId,
            productCode: `PRD_OP_${suffix}`,
            productName: "Coke 500ml",
            categoryId: testCategoryId,
            categoryCode: `CAT_OP_${suffix}`,
            categoryName: "Beverages",
            brandId: testBrandId,
            brandCode: `BRD_OP_${suffix}`,
            brandName: "Coca Cola",
            sku: `SKU-OP-B-${suffix}`,
            variantName: "Coke 330ml Can",
            packagingType: "Can",
            sizeVolume: "330ml",
            unitsPerCrate: 24,
            unitPrice: "45.00",
            isActive: true,
          };
        }
        return null;
      },
      getVariantBySku: async () => null,
      getVariantsByIds: async (ids) => {
        const variants = [];
        if (ids.includes(testVariantIdA)) {
          const v = await productReadPort.getVariantById(testVariantIdA);
          if (v) variants.push(v);
        }
        if (ids.includes(testVariantIdB)) {
          const v = await productReadPort.getVariantById(testVariantIdB);
          if (v) variants.push(v);
        }
        return variants;
      },
      getActiveCatalogVariants: async () => [],
    };

    initializeUseCase = new InitializeOpeningValuationUseCase(
      db,
      valuationRepo,
      branchReadPort,
      productReadPort,
      postJournalUseCase,
      accountRepo,
    );

    getValuationUseCase = new GetInventoryValuationUseCase(
      valuationRepo,
      branchReadPort,
      productReadPort,
    );

    listValuationsUseCase = new ListInventoryValuationsUseCase(
      valuationRepo,
      branchReadPort,
      productReadPort,
    );
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    // Teardown GL journals
    const journals = await db
      .select({ id: journalEntriesTable.id })
      .from(journalEntriesTable)
      .where(
        eq(
          journalEntriesTable.sourceReference,
          `OPENING-VAL-${testBranchCode}`,
        ),
      );
    const jIds = journals.map((j) => j.id);
    if (jIds.length > 0) {
      await db
        .delete(journalLinesTable)
        .where(inArray(journalLinesTable.journalEntryId, jIds));
      await db
        .delete(journalEntriesTable)
        .where(inArray(journalEntriesTable.id, jIds));
    }

    if (testBranchId)
      await db
        .delete(inventoryValuationsTable)
        .where(eq(inventoryValuationsTable.branchId, testBranchId));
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
      await db.delete(branchesTable).where(eq(branchesTable.id, testBranchId));
  });

  it("successfully initializes opening valuation cutover and posts balanced GL Journal Entry (Debit 1040 / Credit 3010)", async () => {
    if (!isDbOnline) return;

    // Variant A: 100 units @ 20.00 ETB = 2,000.00 ETB
    // Variant B: 50 units @ 35.00 ETB = 1,750.00 ETB
    // Total opening valuation = 3,750.00 ETB
    const result = await initializeUseCase.execute(
      {
        branchId: testBranchId,
        items: [
          {
            variantId: testVariantIdA,
            quantityOnHand: 100,
            averageUnitCost: "20.00",
          },
          {
            variantId: testVariantIdB,
            quantityOnHand: 50,
            averageUnitCost: "35.00",
          },
        ],
      },
      testUserId,
    );

    expect(result).toHaveLength(2);

    const valA = result.find((r) => r.variantId === testVariantIdA);
    expect(valA).toBeDefined();
    expect(valA?.quantityOnHand).toBe(100);
    expect(valA?.totalCostValue).toBe("2000.00");
    expect(parseFloat(valA?.averageUnitCost!)).toBeCloseTo(20.0, 2);

    const valB = result.find((r) => r.variantId === testVariantIdB);
    expect(valB).toBeDefined();
    expect(valB?.quantityOnHand).toBe(50);
    expect(valB?.totalCostValue).toBe("1750.00");
    expect(parseFloat(valB?.averageUnitCost!)).toBeCloseTo(35.0, 2);

    // Verify DB state for valuation table
    const dbValA = await valuationRepo.findByBranchAndVariant(
      testBranchId,
      testVariantIdA,
    );
    expect(dbValA).not.toBeNull();
    expect(dbValA?.quantityOnHand).toBe(100);
    expect(dbValA?.totalCostValue).toBe("2000.00");

    // Verify General Ledger Journal Entry
    const [journal] = await db
      .select()
      .from(journalEntriesTable)
      .where(
        eq(
          journalEntriesTable.sourceReference,
          `OPENING-VAL-${testBranchCode}`,
        ),
      )
      .limit(1);

    expect(journal).toBeDefined();

    const lines = await db
      .select({
        accountId: journalLinesTable.accountId,
        code: chartOfAccountsTable.code,
        debitAmount: journalLinesTable.debitAmount,
        creditAmount: journalLinesTable.creditAmount,
      })
      .from(journalLinesTable)
      .innerJoin(
        chartOfAccountsTable,
        eq(journalLinesTable.accountId, chartOfAccountsTable.id),
      )
      .where(eq(journalLinesTable.journalEntryId, journal!.id));

    expect(lines).toHaveLength(2);

    const invLine = lines.find(
      (l) => l.code === STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
    );
    const equityLine = lines.find(
      (l) => l.code === STANDARD_ACCOUNTS.OPENING_BALANCE_EQUITY.code,
    );

    expect(invLine).toBeDefined();
    expect(invLine?.debitAmount).toBe("3750.00");
    expect(invLine?.creditAmount).toBe("0.00");

    expect(equityLine).toBeDefined();
    expect(equityLine?.debitAmount).toBe("0.00");
    expect(equityLine?.creditAmount).toBe("3750.00");

    // Balanced debits = credits
    const totalDebits = lines.reduce(
      (acc, l) => acc.add(Money.fromDecimal(l.debitAmount)),
      Money.zero(),
    );
    const totalCredits = lines.reduce(
      (acc, l) => acc.add(Money.fromDecimal(l.creditAmount)),
      Money.zero(),
    );
    expect(totalDebits.equals(totalCredits)).toBe(true);
  });

  it("strictly prohibits re-initialization of already established inventory valuation", async () => {
    if (!isDbOnline) return;

    // Attempting to re-initialize opening valuation for Variant A should throw BusinessRuleError
    await expect(
      initializeUseCase.execute(
        {
          branchId: testBranchId,
          items: [
            {
              variantId: testVariantIdA,
              quantityOnHand: 200,
              averageUnitCost: "25.00",
            },
          ],
        },
        testUserId,
      ),
    ).rejects.toThrow(BusinessRuleError);
  });

  it("rejects manifest with duplicate variants", async () => {
    if (!isDbOnline) return;

    await expect(
      initializeUseCase.execute(
        {
          branchId: testBranchId,
          items: [
            {
              variantId: testVariantIdA,
              quantityOnHand: 10,
              averageUnitCost: "20.00",
            },
            {
              variantId: testVariantIdA,
              quantityOnHand: 20,
              averageUnitCost: "20.00",
            },
          ],
        },
        testUserId,
      ),
    ).rejects.toThrow(BusinessRuleError);
  });

  it("fetches and lists inventory valuations using query use cases", async () => {
    if (!isDbOnline) return;

    // Query single
    const single = await getValuationUseCase.execute(
      testBranchId,
      testVariantIdA,
    );
    expect(single).not.toBeNull();
    expect(single?.variantSku).toContain("SKU-OP-A-");
    expect(single?.quantityOnHand).toBe(100);

    // List all
    const all = await listValuationsUseCase.execute(testBranchId);
    expect(all.length).toBeGreaterThanOrEqual(2);
    expect(all.some((v) => v.variantId === testVariantIdA)).toBe(true);
    expect(all.some((v) => v.variantId === testVariantIdB)).toBe(true);
  });
});
