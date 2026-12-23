import { describe, it, expect, beforeAll } from "vitest";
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
  fiscalYearsTable,
  accountingPeriodsTable,
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
  customerAdvancesTable,
  customerAdvanceApplicationsTable,
  salesTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq } from "drizzle-orm";
import {
  PAYMENT_METHODS,
  SYSTEM_ROLES,
  PERIOD_STATUS,
  FISCAL_CALENDAR_TYPES,
  FINANCIAL_ACCOUNT_TYPES,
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
import { ApplyCustomerAdvanceUseCase } from "../src/modules/sales/application/use-cases/apply-customer-advance.use-case.js";
import { FinancialAccount } from "../src/modules/finance/domain/financial-account.entity.js";
import { BranchReadPort } from "../src/modules/inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../src/modules/products/application/ports/product-read.port.js";

describe("Remediation 2 & 3: Customer Advance Lifecycle & Double-Entry Integrity", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testUserId: string;
  let testCustomerId: string;
  let testVariantId: string;
  let testVehicleId: string;
  let testDriverId: string;
  let testDriverUserId: string;

  let financeService: FinanceAccountingService;
  let counterSaleUseCase: ProcessCounterSaleUseCase;
  let routeSaleUseCase: ProcessRouteSaleUseCase;
  let recordPaymentUseCase: RecordPaymentUseCase;
  let applyAdvanceUseCase: ApplyCustomerAdvanceUseCase;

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
      calculatedDebit: totalDebit,
      calculatedCredit: totalCredit,
      isBalanced: totalDebit.equals(totalCredit),
    };
  }

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn("PostgreSQL offline. Skipping customer advance tests.");
      return;
    }

    const suffix = `${Date.now().toString().slice(-5)}${Math.floor(100 + Math.random() * 900)}`;

    // 1. Branch
    const [b] = await db
      .insert(branchesTable)
      .values({
        code: `ADV_${suffix}`,
        name: `Advance Test Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Advance Test Way",
      })
      .returning();
    testBranchId = b!.id;

    // 2. User & Driver User
    const [u] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `adv_admin_${suffix}`,
        passwordHash: "hash123",
        fullName: "Advance Admin",
        role: SYSTEM_ROLES.BRANCH_ADMIN,
      })
      .returning();
    testUserId = u!.id;

    const [du] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `adv_driver_${suffix}`,
        passwordHash: "hash123",
        fullName: "Advance Route Driver",
        role: SYSTEM_ROLES.DRIVER,
      })
      .returning();
    testDriverUserId = du!.id;

    // 3. Customer with 100,000 credit limit
    const [cust] = await db
      .insert(customersTable)
      .values({
        branchId: testBranchId,
        name: `Advance Customer ${suffix}`,
        phone: `+251912${suffix}`,
        creditLimit: "100000.00",
        currentCreditBalance: "0.00",
        advanceBalance: "0.00",
      })
      .returning();
    testCustomerId = cust!.id;

    // 4. Products & Variants
    const [cat] = await db
      .insert(productCategoriesTable)
      .values({
        code: `ADVCAT_${suffix}`,
        name: "Beverages",
      })
      .returning();

    const [brd] = await db
      .insert(brandsTable)
      .values({
        code: `ADVBRD_${suffix}`,
        name: "Coca-Cola",
      })
      .returning();

    const [prod] = await db
      .insert(productsTable)
      .values({
        categoryId: cat!.id,
        brandId: brd!.id,
        code: `ADVPROD_${suffix}`,
        name: `Soda ${suffix}`,
      })
      .returning();

    const [v] = await db
      .insert(productVariantsTable)
      .values({
        productId: prod!.id,
        sku: `ADV-SKU-${suffix}`,
        name: "Fanta 500ml",
        sizeVolume: "500ml",
        packagingType: "Glass",
        unitPrice: "50.00",
        unitsPerCrate: 24,
      })
      .returning();
    testVariantId = v!.id;

    // 5. Vehicle & Driver
    const [veh] = await db
      .insert(vehiclesTable)
      .values({
        branchId: testBranchId,
        code: `TRK-ADV-${suffix.slice(-4)}`,
        plateNumber: `ADV-${suffix.slice(-4)}`,
        model: "Isuzu FSR",
        capacityCrates: 200,
      })
      .returning();
    testVehicleId = veh!.id;

    const [drv] = await db
      .insert(driversTable)
      .values({
        branchId: testBranchId,
        userId: testDriverUserId,
        licenseNumber: `DL-ADV-${suffix}`,
        assignedVehicleId: testVehicleId,
      })
      .returning();
    testDriverId = drv!.id;

    // 6. Stock balances (warehouse & vehicle)
    await db.insert(inventoryWarehouseBalancesTable).values({
      branchId: testBranchId,
      variantId: testVariantId,
      quantityOnHand: 1000,
      quantityReserved: 0,
    });

    await db.insert(inventoryVehicleBalancesTable).values({
      vehicleId: testVehicleId,
      variantId: testVariantId,
      quantityOnHand: 500,
    });

    // 7. Fiscal Year & Period
    const curYear = new Date().getFullYear();
    const [fy] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        name: `FY-ADV-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();

    await db.insert(accountingPeriodsTable).values({
      fiscalYearId: fy!.id,
      periodNumber: 1,
      name: `ADV-P01-${suffix}`,
      startDate: `${curYear}-01-01`,
      endDate: `${curYear}-12-31`,
      status: PERIOD_STATUS.OPEN,
    });

    // 8. Ensure Standard Chart of Accounts & Financial Infrastructure
    const accountRepo = new DrizzleAccountRepository(db);
    const journalRepo = new DrizzleJournalRepository(db);
    const financialAccountRepo = new DrizzleFinancialAccountRepository(db);
    const allocationRepo = new DrizzlePaymentAllocationRepository(db);

    const postJournalEntryUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );
    financeService = new FinanceAccountingService(
      postJournalEntryUseCase,
      accountRepo,
      financialAccountRepo,
    );

    await financeService.ensureStandardAccountsExist();

    // Seed cash financial account
    const cashGl = await accountRepo.findByCode("1010");
    const finAcc = FinancialAccount.create({
      branchId: testBranchId,
      name: `Advance Cash Drawer ${suffix}`,
      accountType: FINANCIAL_ACCOUNT_TYPES.CASH_DRAWER,
      glAccountId: cashGl!.id,
      currentBalance: "100000.00",
    });
    await financialAccountRepo.save(finAcc);

    // 9. Ports and Use Cases
    const branchReadPort: BranchReadPort = {
      getBranchById: async (id) =>
        id === testBranchId
          ? {
              id: testBranchId,
              code: `ADV_${suffix}`,
              name: `Advance Test Branch ${suffix}`,
              isActive: true,
            }
          : null,
      getBranchesByIds: async (ids) =>
        ids.includes(testBranchId)
          ? [
              {
                id: testBranchId,
                code: `ADV_${suffix}`,
                name: `Advance Test Branch ${suffix}`,
                isActive: true,
              },
            ]
          : [],
      listBranches: async () => [],
    };

    const productReadPort: ProductReadPort = {
      getVariantById: async () => null,
      getVariantBySku: async () => null,
      getVariantsByIds: async (ids) =>
        ids.includes(testVariantId)
          ? [
              {
                variantId: testVariantId,
                productId: prod!.id,
                productCode: `ADVPROD_${suffix}`,
                productName: `Soda ${suffix}`,
                categoryId: cat!.id,
                categoryCode: `ADVCAT_${suffix}`,
                categoryName: "Beverages",
                brandId: brd!.id,
                brandCode: `ADVBRD_${suffix}`,
                brandName: "Coca-Cola",
                sku: `ADV-SKU-${suffix}`,
                variantName: "Fanta 500ml",
                packagingType: "Glass",
                sizeVolume: "500ml",
                unitsPerCrate: 24,
                unitPrice: "50.00",
                isActive: true,
              },
            ]
          : [],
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

    recordPaymentUseCase = new RecordPaymentUseCase(
      db,
      branchReadPort,
      financeService,
      allocationRepo,
    );
    applyAdvanceUseCase = new ApplyCustomerAdvanceUseCase(
      db,
      postJournalEntryUseCase,
      accountRepo,
    );
  });

  describe("1. Customer Overpayment & Advance Creation", () => {
    it("should process overpayment by reducing AR to 0 and storing excess in advanceBalance and customer_advances", async () => {
      // Set customer initial debt to 2,000 ETB
      await db
        .update(customersTable)
        .set({ currentCreditBalance: "2000.00", advanceBalance: "0.00" })
        .where(eq(customersTable.id, testCustomerId));

      // Customer makes a payment of 5,000 ETB (2,000 settles debt, 3,000 becomes customer advance)
      const payment = await recordPaymentUseCase.execute(
        {
          customerId: testCustomerId,
          amount: "5000.00",
          paymentMethod: PAYMENT_METHODS.CASH,
          paymentDate: new Date().toISOString().slice(0, 10),
          transactionReference: "PAY-OVER-3000",
        },
        testUserId,
      );

      expect(payment).toBeDefined();
      expect(payment.amount).toBe("5000.00");

      // Verify customer state
      const [updatedCustomer] = await db
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, testCustomerId))
        .limit(1);

      expect(parseFloat(updatedCustomer!.currentCreditBalance)).toBe(0);
      expect(parseFloat(updatedCustomer!.advanceBalance)).toBe(3000);

      // Verify customer_advances table record
      const advances = await db
        .select()
        .from(customerAdvancesTable)
        .where(eq(customerAdvancesTable.customerId, testCustomerId));

      expect(advances.length).toBeGreaterThan(0);
      const activeAdvance = advances.find((a) => a.paymentId === payment.id);
      expect(activeAdvance).toBeDefined();
      expect(parseFloat(activeAdvance!.initialAmount)).toBe(3000);
      expect(parseFloat(activeAdvance!.remainingAmount)).toBe(3000);
      expect(activeAdvance!.status).toBe("ACTIVE");

      // Verify Journal Entry for payment:
      // Debit Cash 1010: 5000
      // Credit AR 1030: 2000
      // Credit Customer Advances 2020: 3000
      const journal = await getJournalBySourceReference(payment.paymentNumber);
      expect(journal).not.toBeNull();
      expect(journal!.isBalanced).toBe(true);
      expect(journal!.calculatedDebit.toFixed(2)).toBe("5000.00");
      expect(journal!.calculatedCredit.toFixed(2)).toBe("5000.00");

      const arLine = journal!.lines.find((l) => l.accountCode === "1030");
      const advLine = journal!.lines.find((l) => l.accountCode === "2020");
      const cashLine = journal!.lines.find((l) => l.accountCode === "1010");

      expect(cashLine).toBeDefined();
      expect(parseFloat(cashLine!.debitAmount)).toBe(5000);

      expect(arLine).toBeDefined();
      expect(parseFloat(arLine!.creditAmount)).toBe(2000);

      expect(advLine).toBeDefined();
      expect(parseFloat(advLine!.creditAmount)).toBe(3000);
    });
  });

  describe("2. Counter Sale Drawdown with Partial Customer Advance", () => {
    it("should consume the 3,000 ETB advance against a 5,000 ETB sale, posting balanced journal with 2,000 net AR", async () => {
      // Sale: 100 units * 50.00 = 5,000.00 ETB. Credit sale (amountPaid: 0)
      // Customer has 3,000 advance.
      // Advance applied: 3,000. Net credit increase: 2,000. Customer debt: 2,000. Customer advance: 0.
      const sale = await counterSaleUseCase.execute(
        {
          branchId: testBranchId,
          customerId: testCustomerId,
          items: [
            { variantId: testVariantId, quantity: 100, unitPrice: "50.00" },
          ],
          paidAmount: "0.00",
          paymentMethod: PAYMENT_METHODS.CREDIT,
          applyAdvance: true,
        },
        testUserId,
      );

      expect(sale).toBeDefined();
      expect(sale.totalAmount).toBe("5000.00");
      expect(sale.advanceAppliedAmount).toBe("3000.00");

      // Verify customer state
      const [cust] = await db
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, testCustomerId))
        .limit(1);

      expect(parseFloat(cust!.advanceBalance)).toBe(0);
      expect(parseFloat(cust!.currentCreditBalance)).toBe(2000);

      // Verify customer_advance_applications record
      const applications = await db
        .select()
        .from(customerAdvanceApplicationsTable)
        .where(eq(customerAdvanceApplicationsTable.saleId, sale.id));

      expect(applications.length).toBe(1);
      expect(parseFloat(applications[0]!.appliedAmount)).toBe(3000);

      // Verify customer_advances status
      const [adv] = await db
        .select()
        .from(customerAdvancesTable)
        .where(eq(customerAdvancesTable.id, applications[0]!.advanceId));

      expect(parseFloat(adv!.remainingAmount)).toBe(0);
      expect(adv!.status).toBe("FULLY_CONSUMED");

      // Verify Journal Entry:
      // Debit 2020 Customer Advances: 3000
      // Debit 1030 Accounts Receivable: 2000
      // Credit 4010 Beverage Sales Revenue: 5000
      // Debits = Credits = 5000. Balanced!
      const journal = await getJournalBySourceReference(sale.saleNumber);
      expect(journal).not.toBeNull();
      expect(journal!.isBalanced).toBe(true);

      const advDebit = journal!.lines.find((l) => l.accountCode === "2020");
      const arDebit = journal!.lines.find((l) => l.accountCode === "1030");
      const revCredit = journal!.lines.find((l) => l.accountCode === "4010");

      expect(advDebit).toBeDefined();
      expect(parseFloat(advDebit!.debitAmount)).toBe(3000);

      expect(arDebit).toBeDefined();
      expect(parseFloat(arDebit!.debitAmount)).toBe(2000);

      expect(revCredit).toBeDefined();
      expect(parseFloat(revCredit!.creditAmount)).toBe(5000);
    });
  });

  describe("3. Route Sale Drawdown with Full Customer Advance", () => {
    it("should draw down 2,500 ETB from an advance of 4,000 ETB, leaving 1,500 advance and 0 net AR", async () => {
      // First, create a fresh advance of 4,000 ETB for the customer
      // Customer currently has 2,000 debt from previous sale.
      // Let customer pay 6,000 ETB: 2,000 settles existing debt, 4,000 becomes new advance!
      await recordPaymentUseCase.execute(
        {
          customerId: testCustomerId,
          amount: "6000.00",
          paymentMethod: PAYMENT_METHODS.CASH,
          paymentDate: new Date().toISOString().slice(0, 10),
          transactionReference: "PAY-FRESH-ADV-4000",
        },
        testUserId,
      );

      const [custBefore] = await db
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, testCustomerId))
        .limit(1);

      expect(parseFloat(custBefore!.currentCreditBalance)).toBe(0);
      expect(parseFloat(custBefore!.advanceBalance)).toBe(4000);

      // Now perform Route Sale: 50 units * 50.00 = 2,500.00 ETB. Credit purchase.
      const sale = await routeSaleUseCase.execute(
        {
          driverId: testDriverId,
          customerId: testCustomerId,
          items: [
            { variantId: testVariantId, quantity: 50, unitPrice: "50.00" },
          ],
          paidAmount: "0.00",
          paymentMethod: PAYMENT_METHODS.CREDIT,
          applyAdvance: true,
        },
        testDriverUserId,
      );

      expect(sale).toBeDefined();
      expect(sale.totalAmount).toBe("2500.00");
      expect(sale.advanceAppliedAmount).toBe("2500.00");

      // Verify customer state: debt remains 0, advance becomes 1,500
      const [custAfter] = await db
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, testCustomerId))
        .limit(1);

      expect(parseFloat(custAfter!.currentCreditBalance)).toBe(0);
      expect(parseFloat(custAfter!.advanceBalance)).toBe(1500);

      // Verify Journal Entry:
      // Debit 2020 Customer Advances: 2500
      // Credit 4010 Revenue: 2500
      // 0 AR posted! Debits = Credits = 2500. Balanced!
      const journal = await getJournalBySourceReference(sale.saleNumber);
      expect(journal).not.toBeNull();
      expect(journal!.isBalanced).toBe(true);

      const advDebit = journal!.lines.find((l) => l.accountCode === "2020");
      const arDebit = journal!.lines.find((l) => l.accountCode === "1030");
      const revCredit = journal!.lines.find((l) => l.accountCode === "4010");

      expect(advDebit).toBeDefined();
      expect(parseFloat(advDebit!.debitAmount)).toBe(2500);

      expect(arDebit).toBeUndefined(); // Zero AR!
      expect(revCredit).toBeDefined();
      expect(parseFloat(revCredit!.creditAmount)).toBe(2500);
    });
  });

  describe("4. Apply Customer Advance to Existing Credit Sale", () => {
    it("should allow applying customer advance to an existing unpaid credit sale", async () => {
      // Create a credit sale with applyAdvance: false so it has outstanding balance
      const sale = await counterSaleUseCase.execute(
        {
          branchId: testBranchId,
          customerId: testCustomerId,
          items: [
            { variantId: testVariantId, quantity: 20, unitPrice: "50.00" },
          ],
          paidAmount: "0.00",
          paymentMethod: PAYMENT_METHODS.CREDIT,
          applyAdvance: false,
        },
        testUserId,
      );

      expect(sale.totalAmount).toBe("1000.00");
      expect(sale.advanceAppliedAmount).toBe("0.00");

      // Customer currently has 1,500 advance and 1,000 debt.
      // Apply 1,000 advance to this sale via ApplyCustomerAdvanceUseCase
      const result = await applyAdvanceUseCase.execute(
        {
          saleId: sale.id,
          amount: "1000.00",
        },
        testUserId,
      );

      expect(result.appliedAmount).toBe("1000.00");
      expect(result.remainingOutstanding).toBe("0.00");

      // Check updated sale
      const [updatedSale] = await db
        .select()
        .from(salesTable)
        .where(eq(salesTable.id, sale.id))
        .limit(1);

      expect(parseFloat(updatedSale!.paidAmount)).toBe(1000);
      expect(updatedSale!.paymentStatus).toBe("PAID");

      // Check updated customer
      const [updatedCustomer] = await db
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, testCustomerId))
        .limit(1);

      expect(parseFloat(updatedCustomer!.advanceBalance)).toBe(500);
      expect(parseFloat(updatedCustomer!.currentCreditBalance)).toBe(0);

      // Check Journal Entry:
      // Debit 2020 Customer Advances: 1000
      // Credit 1030 Accounts Receivable: 1000
      // Balanced!
      const journal = await getJournalBySourceReference(
        `ADV-APP-${sale.saleNumber}`,
      );
      expect(journal).not.toBeNull();
      expect(journal!.isBalanced).toBe(true);

      const advDebit = journal!.lines.find((l) => l.accountCode === "2020");
      const arCredit = journal!.lines.find((l) => l.accountCode === "1030");

      expect(advDebit).toBeDefined();
      expect(parseFloat(advDebit!.debitAmount)).toBe(1000);

      expect(arCredit).toBeDefined();
      expect(parseFloat(arCredit!.creditAmount)).toBe(1000);
    });
  });
});
