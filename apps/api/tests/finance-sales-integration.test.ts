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
  paymentAllocationsTable,
  customerAdvancesTable,
  customerAdvanceApplicationsTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
  financialAccountsTable,
  financialAccountTransactionsTable,
  inventoryMovementsTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq, inArray, or } from "drizzle-orm";
import {
  SALES_CHANNELS,
  PAYMENT_METHODS,
  SYSTEM_ROLES,
  PERIOD_STATUS,
} from "@occd/config";
import { Money } from "@occd/contracts";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { DrizzleFinancialAccountRepository } from "../src/modules/finance/infrastructure/drizzle-financial-account.repository.js";
import { DrizzlePaymentAllocationRepository } from "../src/modules/finance/infrastructure/drizzle-payment-allocation.repository.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import { FinanceAccountingService } from "../src/modules/finance/application/services/finance-accounting.service.js";
import { ProcessCounterSaleUseCase } from "../src/modules/sales/application/use-cases/process-counter-sale.use-case.js";
import { ProcessRouteSaleUseCase } from "../src/modules/sales/application/use-cases/process-route-sale.use-case.js";
import { RecordPaymentUseCase } from "../src/modules/sales/application/use-cases/record-payment.use-case.js";
import { BranchReadPort } from "../src/modules/inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../src/modules/products/application/ports/product-read.port.js";
import { STANDARD_ACCOUNTS } from "../src/modules/finance/domain/standard-accounts.js";

describe("Milestone 6 Slice 7: Sales & Payments Financial Accounting Integration", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testBranchCode: string;
  let testUserId: string;
  let testCustomerId: string;
  let testCategoryId: string;
  let testBrandId: string;
  let testProductId: string;
  let testVariantId: string;
  let testVehicleId: string;
  let testDriverId: string;
  let testDriverUserId: string;
  let testPeriodId: string;
  let testFiscalYearId: string;

  let financeService: FinanceAccountingService;
  let counterSaleUseCase: ProcessCounterSaleUseCase;
  let routeSaleUseCase: ProcessRouteSaleUseCase;
  let recordPaymentUseCase: RecordPaymentUseCase;
  let financialAccountRepo: DrizzleFinancialAccountRepository;
  let allocationRepo: DrizzlePaymentAllocationRepository;

  const createdSaleIds: string[] = [];
  const createdPaymentIds: string[] = [];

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
        customerId: journalLinesTable.customerId,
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
      console.warn("PostgreSQL offline. Skipping financial integration tests.");
      return;
    }

    const suffix = Date.now().toString().slice(-6);
    testBranchCode = `FS${suffix.slice(-2)}`;

    // 1. Create Test Branch
    const [b] = await db
      .insert(branchesTable)
      .values({
        code: testBranchCode,
        name: `FinSale Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Robee Central Market",
      })
      .returning();
    testBranchId = b!.id;

    // 2. Create Test Users (Admin & Driver)
    const [u] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `fs_admin_${suffix}`,
        passwordHash: "hash123",
        fullName: "Finance Sale Admin",
        role: SYSTEM_ROLES.BRANCH_ADMIN,
      })
      .returning();
    testUserId = u!.id;

    const [du] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `fs_driver_${suffix}`,
        passwordHash: "hash123",
        fullName: "Finance Route Driver",
        role: SYSTEM_ROLES.DRIVER,
      })
      .returning();
    testDriverUserId = du!.id;

    // 3. Create Test Customer with 50,000 credit limit
    const [cust] = await db
      .insert(customersTable)
      .values({
        branchId: testBranchId,
        name: `FinSale Customer ${suffix}`,
        phone: `+251911${suffix}`,
        creditLimit: "50000.00",
        currentCreditBalance: "0.00",
      })
      .returning();
    testCustomerId = cust!.id;

    // 4. Create Category, Brand, Product & Variant
    const [cat] = await db
      .insert(productCategoriesTable)
      .values({
        code: `FSCAT_${suffix}`,
        name: "Soft Drinks",
      })
      .returning();
    testCategoryId = cat!.id;

    const [brd] = await db
      .insert(brandsTable)
      .values({
        code: `FSBRD_${suffix}`,
        name: "Coca-Cola",
      })
      .returning();
    testBrandId = brd!.id;

    const [prod] = await db
      .insert(productsTable)
      .values({
        categoryId: testCategoryId,
        brandId: testBrandId,
        code: `FSPROD_${suffix}`,
        name: `Fin Beverage ${suffix}`,
      })
      .returning();
    testProductId = prod!.id;

    const [v] = await db
      .insert(productVariantsTable)
      .values({
        productId: testProductId,
        sku: `FS-COCA-${suffix}`,
        name: "Coca 500ml",
        sizeVolume: "500ml",
        packagingType: "Glass Bottle",
        unitPrice: "50.00",
        unitsPerCrate: 24,
      })
      .returning();
    testVariantId = v!.id;

    // Seed Warehouse Stock
    await db.insert(inventoryWarehouseBalancesTable).values({
      branchId: testBranchId,
      variantId: testVariantId,
      quantityOnHand: 1000,
      quantityReserved: 0,
    });

    // 5. Create Vehicle & Driver
    const [veh] = await db
      .insert(vehiclesTable)
      .values({
        branchId: testBranchId,
        code: `TRK-${suffix.slice(-3)}`,
        plateNumber: `ET-${suffix.slice(-4)}`,
        model: "Isuzu NPR",
        capacityCrates: 200,
      })
      .returning();
    testVehicleId = veh!.id;

    const [drv] = await db
      .insert(driversTable)
      .values({
        userId: testDriverUserId,
        branchId: testBranchId,
        assignedVehicleId: testVehicleId,
        licenseNumber: `DL-${suffix}`,
        isActive: true,
      })
      .returning();
    testDriverId = drv!.id;

    // Seed Vehicle Mobile Inventory
    await db.insert(inventoryVehicleBalancesTable).values({
      vehicleId: testVehicleId,
      variantId: testVariantId,
      quantityOnHand: 500,
    });

    // 6. Seed Fiscal Year and an OPEN Accounting Period covering current date
    const today = new Date();
    const curYear = today.getFullYear();
    const startDate = `${curYear}-01-01`;
    const endDate = `${curYear}-12-31`;

    const [fy] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: "GREGORIAN",
        name: `FY-${curYear}-${suffix}`,
        startDate,
        endDate,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();
    testFiscalYearId = fy!.id;

    const [per] = await db
      .insert(accountingPeriodsTable)
      .values({
        fiscalYearId: testFiscalYearId,
        periodNumber: 1,
        name: `P01-${curYear}-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();
    testPeriodId = per!.id;

    // 7. Wire Up Finance Infrastructure & Services
    const accountRepo = new DrizzleAccountRepository(db);
    const journalRepo = new DrizzleJournalRepository(db);
    financialAccountRepo = new DrizzleFinancialAccountRepository(db);
    allocationRepo = new DrizzlePaymentAllocationRepository(db);

    const postJournalUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );
    financeService = new FinanceAccountingService(
      postJournalUseCase,
      accountRepo,
      financialAccountRepo,
    );

    // Ensure standard GL accounts exist
    await financeService.ensureStandardAccountsExist();

    // Mock ports for Sales use cases
    const branchReadPort: BranchReadPort = {
      getBranchById: async (id) => {
        if (id === testBranchId) {
          return {
            id: testBranchId,
            code: testBranchCode,
            name: `FinSale Branch ${suffix}`,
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
              name: `FinSale Branch ${suffix}`,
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
          name: `FinSale Branch ${suffix}`,
          isActive: true,
        },
      ],
    };

    const productReadPort: ProductReadPort = {
      getVariantById: async () => null,
      getVariantBySku: async () => null,
      getVariantsByIds: async (ids) => {
        if (ids.includes(testVariantId)) {
          return [
            {
              variantId: testVariantId,
              productId: testProductId,
              productCode: `FSPROD_${suffix}`,
              productName: `Fin Beverage ${suffix}`,
              categoryId: testCategoryId,
              categoryCode: `FSCAT_${suffix}`,
              categoryName: "Soft Drinks",
              brandId: testBrandId,
              brandCode: `FSBRD_${suffix}`,
              brandName: "Coca-Cola",
              sku: `FS-COCA-${suffix}`,
              variantName: "Coca 500ml",
              packagingType: "Glass Bottle",
              sizeVolume: "500ml",
              unitsPerCrate: 24,
              unitPrice: "50.00",
              isActive: true,
            },
          ];
        }
        return [];
      },
      getActiveCatalogVariants: async () => [],
    };

    // Instantiate Use Cases with Finance Integration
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

    recordPaymentUseCase = new RecordPaymentUseCase(
      db,
      branchReadPort,
      financeService,
      allocationRepo,
    );
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    try {
      const branchPayments = await db
        .select({ id: paymentsTable.id })
        .from(paymentsTable)
        .where(eq(paymentsTable.branchId, testBranchId));
      const payIds = branchPayments.map((p) => p.id);
      const branchSales = await db
        .select({ id: salesTable.id })
        .from(salesTable)
        .where(eq(salesTable.branchId, testBranchId));
      const saleIds = branchSales.map((s) => s.id);

      // Customer advances/applications reference payments, sales, customers
      // and users with ON DELETE restrict — remove them before their parents.
      const advanceRows = await db
        .select({ id: customerAdvancesTable.id })
        .from(customerAdvancesTable)
        .where(
          or(
            payIds.length > 0
              ? inArray(customerAdvancesTable.paymentId, payIds)
              : undefined,
            eq(customerAdvancesTable.customerId, testCustomerId),
          ),
        );
      const advanceIds = advanceRows.map((a) => a.id);
      const appConditions = [
        advanceIds.length > 0
          ? inArray(customerAdvanceApplicationsTable.advanceId, advanceIds)
          : undefined,
        saleIds.length > 0
          ? inArray(customerAdvanceApplicationsTable.saleId, saleIds)
          : undefined,
      ].filter((c): c is NonNullable<typeof c> => c !== undefined);
      if (appConditions.length > 0) {
        await db
          .delete(customerAdvanceApplicationsTable)
          .where(or(...appConditions));
      }
      if (advanceIds.length > 0) {
        await db
          .delete(customerAdvancesTable)
          .where(inArray(customerAdvancesTable.id, advanceIds));
      }

      if (payIds.length > 0) {
        await db
          .delete(paymentAllocationsTable)
          .where(inArray(paymentAllocationsTable.paymentId, payIds));
        await db.delete(paymentsTable).where(inArray(paymentsTable.id, payIds));
      }

      if (saleIds.length > 0) {
        await db
          .delete(paymentAllocationsTable)
          .where(inArray(paymentAllocationsTable.saleId, saleIds));
        await db
          .delete(saleItemsTable)
          .where(inArray(saleItemsTable.saleId, saleIds));
        await db.delete(salesTable).where(inArray(salesTable.id, saleIds));
      }

      // Clean up financial accounts and journals for this branch
      const journals = await db
        .select({ id: journalEntriesTable.id })
        .from(journalEntriesTable)
        .where(eq(journalEntriesTable.branchId, testBranchId));
      const journalIds = journals.map((j) => j.id);
      if (journalIds.length > 0) {
        await db
          .delete(financialAccountTransactionsTable)
          .where(
            inArray(
              financialAccountTransactionsTable.journalEntryId,
              journalIds,
            ),
          );
        await db
          .delete(journalLinesTable)
          .where(inArray(journalLinesTable.journalEntryId, journalIds));
        await db
          .delete(journalEntriesTable)
          .where(inArray(journalEntriesTable.id, journalIds));
      }

      await db
        .delete(financialAccountsTable)
        .where(eq(financialAccountsTable.branchId, testBranchId));
      await db
        .delete(accountingPeriodsTable)
        .where(eq(accountingPeriodsTable.id, testPeriodId));
      await db
        .delete(fiscalYearsTable)
        .where(eq(fiscalYearsTable.id, testFiscalYearId));

      // Clean up customer & inventory
      await db
        .delete(inventoryMovementsTable)
        .where(inArray(inventoryMovementsTable.variantId, [testVariantId]));
      await db
        .delete(inventoryWarehouseBalancesTable)
        .where(eq(inventoryWarehouseBalancesTable.branchId, testBranchId));
      await db
        .delete(inventoryVehicleBalancesTable)
        .where(eq(inventoryVehicleBalancesTable.vehicleId, testVehicleId));
      await db
        .delete(customersTable)
        .where(eq(customersTable.id, testCustomerId));

      // Clean up fleet
      await db.delete(driversTable).where(eq(driversTable.id, testDriverId));
      await db.delete(vehiclesTable).where(eq(vehiclesTable.id, testVehicleId));

      // Clean up catalog & users
      if (testVariantId)
        await db
          .delete(productVariantsTable)
          .where(eq(productVariantsTable.id, testVariantId));
      if (testProductId)
        await db
          .delete(productsTable)
          .where(eq(productsTable.id, testProductId));
      if (testBrandId)
        await db.delete(brandsTable).where(eq(brandsTable.id, testBrandId));
      if (testCategoryId)
        await db
          .delete(productCategoriesTable)
          .where(eq(productCategoriesTable.id, testCategoryId));
      if (testUserId && testDriverUserId)
        await db
          .delete(usersTable)
          .where(inArray(usersTable.id, [testUserId, testDriverUserId]));
      if (testBranchId)
        await db
          .delete(branchesTable)
          .where(eq(branchesTable.id, testBranchId));
    } catch (err) {
      console.error("Cleanup error in Finance Sales Integration tests:", err);
    }
  });

  describe("Counter Sales Financial Posting", () => {
    it("should process a 100% cash counter sale, debit Cash Drawer 1010, credit Revenue 4010, and update financial account balance", async () => {
      if (!isDbOnline) return;

      // Sell 10 units at 50.00 = 500.00 ETB (all paid cash)
      const sale = await counterSaleUseCase.execute(
        {
          branchId: testBranchId,
          customerId: testCustomerId,
          items: [{ variantId: testVariantId, quantity: 10 }],
          paidAmount: "500.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        },
        testUserId,
      );

      createdSaleIds.push(sale.id);
      expect(sale.paymentStatus).toBe("PAID");
      expect(sale.netAmount).toBe("500.00");
      expect(sale.paidAmount).toBe("500.00");
      expect(sale.outstandingAmount).toBe("0.00");

      // Verify General Ledger Journal Entry
      const journal = await getJournalBySourceReference(sale.saleNumber);
      expect(journal).not.toBeNull();
      expect(journal!.sourceModule).toBe("SALES");
      expect(journal!.status).toBe("POSTED");
      expect(journal!.isBalanced).toBe(true);
      expect(journal!.totalDebit.toFixed(2)).toBe("500.00");
      expect(journal!.totalCredit.toFixed(2)).toBe("500.00");

      const lines = journal!.lines;
      expect(lines).toHaveLength(2);

      // Line 1: Debit Cash on Hand (1010)
      const cashLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.CASH_ON_HAND.code,
      );
      expect(cashLine).toBeDefined();
      expect(cashLine!.debitAmount).toBe("500.00");
      expect(cashLine!.creditAmount).toBe("0.00");

      // Line 2: Credit Beverage Revenue (4010)
      const revLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.BEVERAGE_REVENUE.code,
      );
      expect(revLine).toBeDefined();
      expect(revLine!.debitAmount).toBe("0.00");
      expect(revLine!.creditAmount).toBe("500.00");

      // Verify Financial Account (Branch Cash Drawer)
      const cashDrawer =
        await financialAccountRepo.findBranchCashDrawer(testBranchId);
      expect(cashDrawer).toBeDefined();
      expect(cashDrawer!.currentBalance).toBe("500.00");

      // Verify Financial Account Transaction Ledger
      const txRes = await financialAccountRepo.listTransactions(
        cashDrawer!.id,
        {},
      );
      expect(txRes.total).toBeGreaterThanOrEqual(1);
      const lastTx = txRes.transactions[0]!;
      expect(lastTx.transactionType).toBe("DEPOSIT");
      expect(parseFloat(lastTx.amount).toFixed(2)).toBe("500.00");
      expect(parseFloat(lastTx.runningBalance).toFixed(2)).toBe("500.00");
      expect(lastTx.sourceReference).toBe(sale.saleNumber);
    });

    it("should process a 100% credit counter sale, debit AR 1030 (tagged to customer), credit Revenue 4010, leaving Cash unchanged", async () => {
      if (!isDbOnline) return;

      const initialDrawer =
        await financialAccountRepo.findBranchCashDrawer(testBranchId);
      const initialCashBal = initialDrawer?.currentBalance ?? "0.00";

      // Sell 16 units at 50.00 = 800.00 ETB (0 paid, 800 outstanding)
      const sale = await counterSaleUseCase.execute(
        {
          branchId: testBranchId,
          customerId: testCustomerId,
          items: [{ variantId: testVariantId, quantity: 16 }],
          paidAmount: "0.00",
        },
        testUserId,
      );

      createdSaleIds.push(sale.id);
      expect(sale.paymentStatus).toBe("PENDING");
      expect(sale.netAmount).toBe("800.00");
      expect(sale.outstandingAmount).toBe("800.00");

      // Verify General Ledger Journal Entry
      const journal = await getJournalBySourceReference(sale.saleNumber);
      expect(journal).not.toBeNull();
      expect(journal!.isBalanced).toBe(true);
      expect(journal!.totalDebit.toFixed(2)).toBe("800.00");
      expect(journal!.totalCredit.toFixed(2)).toBe("800.00");

      const lines = journal!.lines;
      expect(lines).toHaveLength(2);

      // Line 1: Debit Accounts Receivable (1030), tagged with customerId
      const arLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
      );
      expect(arLine).toBeDefined();
      expect(arLine!.debitAmount).toBe("800.00");
      expect(arLine!.creditAmount).toBe("0.00");
      expect(arLine!.customerId).toBe(testCustomerId);

      // Line 2: Credit Beverage Revenue (4010)
      const revLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.BEVERAGE_REVENUE.code,
      );
      expect(revLine).toBeDefined();
      expect(revLine!.creditAmount).toBe("800.00");

      // Cash Drawer balance should NOT have changed
      const updatedDrawer =
        await financialAccountRepo.findBranchCashDrawer(testBranchId);
      expect(updatedDrawer!.currentBalance).toBe(initialCashBal);
    });

    it("should process a split cash + credit counter sale with 3-line balanced compound journal entry", async () => {
      if (!isDbOnline) return;

      // Sell 20 units at 50.00 = 1000.00 ETB (400 paid cash, 600 on credit)
      const sale = await counterSaleUseCase.execute(
        {
          branchId: testBranchId,
          customerId: testCustomerId,
          items: [{ variantId: testVariantId, quantity: 20 }],
          paidAmount: "400.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        },
        testUserId,
      );

      createdSaleIds.push(sale.id);
      expect(sale.paymentStatus).toBe("PARTIAL");
      expect(sale.netAmount).toBe("1000.00");
      expect(sale.paidAmount).toBe("400.00");
      expect(sale.outstandingAmount).toBe("600.00");

      // Verify Compound 3-line Journal Entry
      const journal = await getJournalBySourceReference(sale.saleNumber);
      expect(journal).not.toBeNull();
      expect(journal!.isBalanced).toBe(true);
      expect(journal!.totalDebit.toFixed(2)).toBe("1000.00");
      expect(journal!.totalCredit.toFixed(2)).toBe("1000.00");

      const lines = journal!.lines;
      expect(lines).toHaveLength(3);

      // Debit Cash (1010): 400.00
      const cashLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.CASH_ON_HAND.code,
      );
      expect(cashLine!.debitAmount).toBe("400.00");

      // Debit AR (1030): 600.00
      const arLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
      );
      expect(arLine!.debitAmount).toBe("600.00");
      expect(arLine!.customerId).toBe(testCustomerId);

      // Credit Revenue (4010): 1000.00
      const revLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.BEVERAGE_REVENUE.code,
      );
      expect(revLine!.creditAmount).toBe("1000.00");
    });
  });

  describe("Route Sales Financial Posting", () => {
    it("should process route sale from vehicle stock with atomic GL posting", async () => {
      if (!isDbOnline) return;

      // Driver sells 6 units from vehicle at 50.00 = 300.00 ETB (paid cash)
      const sale = await routeSaleUseCase.execute(
        {
          customerId: testCustomerId,
          items: [{ variantId: testVariantId, quantity: 6 }],
          paidAmount: "300.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        },
        testDriverUserId,
        SYSTEM_ROLES.DRIVER,
        testBranchId,
      );

      createdSaleIds.push(sale.id);
      expect(sale.channel).toBe(SALES_CHANNELS.VEHICLE);
      expect(sale.netAmount).toBe("300.00");
      expect(sale.paidAmount).toBe("300.00");

      // Verify GL Journal Entry
      const journal = await getJournalBySourceReference(sale.saleNumber);
      expect(journal).not.toBeNull();
      expect(journal!.sourceModule).toBe("SALES");
      expect(journal!.isBalanced).toBe(true);
      expect(journal!.totalDebit.toFixed(2)).toBe("300.00");
      expect(journal!.totalCredit.toFixed(2)).toBe("300.00");
    });
  });

  describe("Multi-Invoice FIFO Debt Repayment & Advance Liability Integration", () => {
    it("should settle outstanding invoices via FIFO and allocate excess payment to Customer Advance (Account 2020)", async () => {
      if (!isDbOnline) return;

      // We have two outstanding sales from earlier:
      // 1. Credit sale: 800.00 outstanding
      // 2. Split sale: 600.00 outstanding
      // Total customer debt = 1400.00 ETB

      // Customer makes a lump sum payment of 1800.00 ETB (1400 debt settlement + 400 excess advance)
      const payment = await recordPaymentUseCase.execute(
        {
          customerId: testCustomerId,
          amount: "1800.00",
          paymentMethod: PAYMENT_METHODS.CASH,
          notes: "Lump sum payment clearing all invoices plus advance deposit",
        },
        testUserId,
        testBranchId,
      );

      createdPaymentIds.push(payment.id);
      expect(payment.amount).toBe("1800.00");

      // Verify Subledger Allocations
      const allocations = await allocationRepo.findByPaymentId(payment.id);
      expect(allocations).toHaveLength(2);

      const totalAllocated = allocations.reduce(
        (sum, a) => sum + parseFloat(a.allocatedAmount),
        0,
      );
      expect(totalAllocated).toBe(1400);

      // Verify Customer Credit Balance is cleared to 0.00
      const [custRow] = await db
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, testCustomerId));
      expect(parseFloat(custRow!.currentCreditBalance)).toBe(0);

      // Verify General Ledger Journal Entry
      const journal = await getJournalBySourceReference(payment.paymentNumber);
      expect(journal).not.toBeNull();
      expect(journal!.sourceModule).toBe("PAYMENTS");
      expect(journal!.isBalanced).toBe(true);
      expect(journal!.totalDebit.toFixed(2)).toBe("1800.00");
      expect(journal!.totalCredit.toFixed(2)).toBe("1800.00");

      const lines = journal!.lines;
      expect(lines).toHaveLength(3);

      // Line 1: Debit Cash on Hand (1010): 1800.00
      const cashLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.CASH_ON_HAND.code,
      );
      expect(cashLine).toBeDefined();
      expect(cashLine!.debitAmount).toBe("1800.00");

      // Line 2: Credit Accounts Receivable (1030): 1400.00 (debt settled)
      const arLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
      );
      expect(arLine).toBeDefined();
      expect(arLine!.creditAmount).toBe("1400.00");
      expect(arLine!.customerId).toBe(testCustomerId);

      // Line 3: Credit Customer Advance Liability (2020): 400.00 (prepayment excess)
      const advLine = lines.find(
        (l) => l.accountCode === STANDARD_ACCOUNTS.CUSTOMER_ADVANCE.code,
      );
      expect(advLine).toBeDefined();
      expect(advLine!.creditAmount).toBe("400.00");
      expect(advLine!.customerId).toBe(testCustomerId);
    });
  });
});
