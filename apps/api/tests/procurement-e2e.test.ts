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
  inventoryMovementsTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
  financialAccountsTable,
  financialAccountTransactionsTable,
  purchaseOrdersTable,
  goodsReceiptsTable,
  purchaseInvoicesTable,
  supplierAdvanceApplicationsTable,
  customersTable,
  salesTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq, inArray } from "drizzle-orm";
import { Money } from "@occd/contracts";
import {
  PURCHASE_ORDER_STATUS,
  GOODS_RECEIPT_STATUS,
  PURCHASE_INVOICE_STATUS,
  SUPPLIER_ADVANCE_STATUS,
  STOCK_MOVEMENT_TYPES,
} from "@occd/config";
import { STANDARD_ACCOUNTS } from "../src/modules/finance/domain/standard-accounts.js";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { DrizzleFinancialAccountRepository } from "../src/modules/finance/infrastructure/drizzle-financial-account.repository.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import { FinanceAccountingService } from "../src/modules/finance/application/services/finance-accounting.service.js";
import { DrizzleSupplierRepository } from "../src/modules/procurement/infrastructure/drizzle-supplier.repository.js";
import { DrizzlePurchaseOrderRepository } from "../src/modules/procurement/infrastructure/drizzle-purchase-order.repository.js";
import { DrizzleGoodsReceiptRepository } from "../src/modules/procurement/infrastructure/drizzle-goods-receipt.repository.js";
import { DrizzlePurchaseInvoiceRepository } from "../src/modules/procurement/infrastructure/drizzle-purchase-invoice.repository.js";
import { DrizzleSupplierPaymentRepository } from "../src/modules/procurement/infrastructure/drizzle-supplier-payment.repository.js";
import { DrizzleSupplierAdvanceRepository } from "../src/modules/procurement/infrastructure/drizzle-supplier-advance.repository.js";
import { DrizzleInventoryValuationRepository } from "../src/modules/procurement/infrastructure/drizzle-inventory-valuation.repository.js";
import { DrizzleWarehouseBalanceRepository } from "../src/modules/inventory/infrastructure/drizzle-warehouse-balance.repository.js";
import { DrizzleInventoryMovementRepository } from "../src/modules/inventory/infrastructure/drizzle-inventory-movement.repository.js";
import { type BranchReadPort } from "../src/modules/inventory/application/ports/branch-read.port.js";
import { type ProductReadPort } from "../src/modules/products/application/ports/product-read.port.js";
import { CreateSupplierUseCase } from "../src/modules/procurement/application/use-cases/create-supplier.use-case.js";
import { CreatePurchaseOrderUseCase } from "../src/modules/procurement/application/use-cases/create-purchase-order.use-case.js";
import { ApprovePurchaseOrderUseCase } from "../src/modules/procurement/application/use-cases/approve-purchase-order.use-case.js";
import { ReceiveGoodsUseCase } from "../src/modules/procurement/application/use-cases/receive-goods.use-case.js";
import { PostPurchaseInvoiceUseCase } from "../src/modules/procurement/application/use-cases/post-purchase-invoice.use-case.js";
import { RecordSupplierPaymentUseCase } from "../src/modules/procurement/application/use-cases/record-supplier-payment.use-case.js";
import { RecordSupplierAdvanceUseCase } from "../src/modules/procurement/application/use-cases/record-supplier-advance.use-case.js";
import { ApplySupplierAdvanceUseCase } from "../src/modules/procurement/application/use-cases/apply-supplier-advance.use-case.js";
import { ProcessCounterSaleUseCase } from "../src/modules/sales/application/use-cases/process-counter-sale.use-case.js";

describe("Milestone 7 Slice 12: Multi-Branch End-to-End Procurement, Valuation & COGS Integration", () => {
  let isDbOnline = false;

  // Branch A: Bale Robe
  let branchAId: string;
  let branchACode: string;
  let userAId: string;
  let customerAId: string;
  let bankAccountAId: string;

  // Branch B: Ginir
  let branchBId: string;
  let branchBCode: string;
  let userBId: string;
  let customerBId: string;
  let bankAccountBId: string;

  // Shared Catalog
  let categoryId: string;
  let brandId: string;
  let productId: string;
  let variantId: string;

  // Shared Supplier
  let supplierId: string;
  let supplierCode: string;

  // Services & Use Cases
  let postJournalUseCase: PostJournalEntryUseCase;
  let financeService: FinanceAccountingService;
  let createSupplierUseCase: CreateSupplierUseCase;
  let createPoUseCase: CreatePurchaseOrderUseCase;
  let approvePoUseCase: ApprovePurchaseOrderUseCase;
  let receiveGoodsUseCase: ReceiveGoodsUseCase;
  let postPurchaseInvoiceUseCase: PostPurchaseInvoiceUseCase;
  let recordSupplierPaymentUseCase: RecordSupplierPaymentUseCase;
  let recordSupplierAdvanceUseCase: RecordSupplierAdvanceUseCase;
  let applySupplierAdvanceUseCase: ApplySupplierAdvanceUseCase;
  let counterSaleUseCase: ProcessCounterSaleUseCase;

  let branchReadPort: BranchReadPort;
  let productReadPort: ProductReadPort;
  let valuationRepo: DrizzleInventoryValuationRepository;
  let warehouseRepo: DrizzleWarehouseBalanceRepository;
  let movementRepo: DrizzleInventoryMovementRepository;
  let supplierRepo: DrizzleSupplierRepository;
  let poRepo: DrizzlePurchaseOrderRepository;
  let invoiceRepo: DrizzlePurchaseInvoiceRepository;
  let paymentRepo: DrizzleSupplierPaymentRepository;
  let advanceRepo: DrizzleSupplierAdvanceRepository;

  // Track created records for assertions and cleanup
  const createdSaleIds: string[] = [];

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
      console.warn(
        "Database offline. Skipping Milestone 7 E2E integration test.",
      );
      return;
    }

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    // 1. Seed Two Operational Branches
    branchACode = `ROBE_${suffix.slice(-4)}`;
    const [branchA] = await db
      .insert(branchesTable)
      .values({
        code: branchACode,
        name: `Bale Robe Branch ${suffix}`,
        region: "Oromia",
        zone: "Bale",
        address: "Robe Central Market",
        isActive: true,
      })
      .returning();
    branchAId = branchA!.id;

    branchBCode = `GINIR_${suffix.slice(-4)}`;
    const [branchB] = await db
      .insert(branchesTable)
      .values({
        code: branchBCode,
        name: `Ginir Outpost ${suffix}`,
        region: "Oromia",
        zone: "East Bale",
        address: "Ginir Commercial Hub",
        isActive: true,
      })
      .returning();
    branchBId = branchB!.id;

    // 2. Seed Users for each branch
    const [userA] = await db
      .insert(usersTable)
      .values({
        branchId: branchAId,
        username: `robe_admin_${suffix}`,
        passwordHash: "hash123",
        fullName: `Robe Branch Admin ${suffix}`,
        role: "BRANCH_ADMIN",
      })
      .returning();
    userAId = userA!.id;

    const [userB] = await db
      .insert(usersTable)
      .values({
        branchId: branchBId,
        username: `ginir_admin_${suffix}`,
        passwordHash: "hash123",
        fullName: `Ginir Branch Admin ${suffix}`,
        role: "BRANCH_ADMIN",
      })
      .returning();
    userBId = userB!.id;

    // 3. Seed Customers for each branch
    const [custA] = await db
      .insert(customersTable)
      .values({
        branchId: branchAId,
        name: "Abebe Robe",
        businessName: `Robe Grand Hotel ${suffix}`,
        phone: `+251911${suffix.slice(-6)}`,
        currentCreditBalance: "0.00",
      })
      .returning();
    customerAId = custA!.id;

    const [custB] = await db
      .insert(customersTable)
      .values({
        branchId: branchBId,
        name: "Fatuma Ginir",
        businessName: `Ginir Refreshments ${suffix}`,
        phone: `+251922${suffix.slice(-6)}`,
        currentCreditBalance: "0.00",
      })
      .returning();
    customerBId = custB!.id;

    // 4. Seed Product Catalog (Single variant traded across both branches)
    const [cat] = await db
      .insert(productCategoriesTable)
      .values({ code: `CAT_M7_${suffix}`, name: "Soft Drinks" })
      .returning();
    categoryId = cat!.id;

    const [brd] = await db
      .insert(brandsTable)
      .values({ code: `BRD_M7_${suffix}`, name: "Coca Cola Co" })
      .returning();
    brandId = brd!.id;

    const [prod] = await db
      .insert(productsTable)
      .values({
        code: `PRD_M7_${suffix}`,
        name: "Coca-Cola 500ml",
        categoryId,
        brandId,
      })
      .returning();
    productId = prod!.id;

    const [vrn] = await db
      .insert(productVariantsTable)
      .values({
        productId,
        sku: `SKU-COCA500-${suffix}`,
        name: "Coca-Cola 500ml Glass RGB",
        packagingType: "Glass Bottle",
        sizeVolume: "500ml",
        unitsPerCrate: 24,
        unitPrice: "50.00",
        isActive: true,
      })
      .returning();
    variantId = vrn!.id;

    // 5. Seed Fiscal Year & Period
    const now = new Date();
    const curYear = now.getFullYear();
    const [fiscalYear] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: "GREGORIAN",
        name: `FY-M7-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: "OPEN",
      })
      .returning();

    await db.insert(accountingPeriodsTable).values({
      fiscalYearId: fiscalYear!.id,
      periodNumber: now.getMonth() + 1,
      name: `M-M7-${suffix}`,
      startDate: new Date(now.getFullYear(), now.getMonth(), 1)
        .toISOString()
        .slice(0, 10),
      endDate: new Date(now.getFullYear(), now.getMonth() + 1, 0)
        .toISOString()
        .slice(0, 10),
      status: "OPEN",
    });

    // 6. Setup Finance Services & Financial Accounts for Bank Settlements
    const accountRepo = new DrizzleAccountRepository(db);
    const journalRepo = new DrizzleJournalRepository(db);
    const financialAccountRepo = new DrizzleFinancialAccountRepository(db);
    valuationRepo = new DrizzleInventoryValuationRepository(db);
    warehouseRepo = new DrizzleWarehouseBalanceRepository(db);
    movementRepo = new DrizzleInventoryMovementRepository(db);
    supplierRepo = new DrizzleSupplierRepository(db);
    poRepo = new DrizzlePurchaseOrderRepository(db);
    const grnRepo = new DrizzleGoodsReceiptRepository(db);
    invoiceRepo = new DrizzlePurchaseInvoiceRepository(db);
    paymentRepo = new DrizzleSupplierPaymentRepository(db);
    advanceRepo = new DrizzleSupplierAdvanceRepository(db);

    postJournalUseCase = new PostJournalEntryUseCase(
      db,
      journalRepo,
      accountRepo,
    );
    financeService = new FinanceAccountingService(
      postJournalUseCase,
      accountRepo,
      financialAccountRepo,
      valuationRepo,
    );
    await financeService.ensureStandardAccountsExist();

    const bankGl = await accountRepo.findByCode(
      STANDARD_ACCOUNTS.BANK_CBE.code,
    );

    const [bankA] = await db
      .insert(financialAccountsTable)
      .values({
        branchId: branchAId,
        name: `CBE Robe Branch Account ${suffix}`,
        institutionName: "Commercial Bank of Ethiopia",
        accountType: "BANK_ACCOUNT",
        glAccountId: bankGl!.id,
        accountIdentifier: `CBE-ROBE-${suffix.slice(-4)}`,
        currentBalance: "500000.00",
        isActive: true,
      })
      .returning();
    bankAccountAId = bankA!.id;

    const [bankB] = await db
      .insert(financialAccountsTable)
      .values({
        branchId: branchBId,
        name: `CBE Ginir Branch Account ${suffix}`,
        institutionName: "Commercial Bank of Ethiopia",
        accountType: "BANK_ACCOUNT",
        glAccountId: bankGl!.id,
        accountIdentifier: `CBE-GINIR-${suffix.slice(-4)}`,
        currentBalance: "500000.00",
        isActive: true,
      })
      .returning();
    bankAccountBId = bankB!.id;

    const cashGl = await accountRepo.findByCode(
      STANDARD_ACCOUNTS.CASH_ON_HAND.code,
    );
    await db.insert(financialAccountsTable).values([
      {
        branchId: branchAId,
        name: `Robe Cash Drawer ${suffix}`,
        accountType: "CASH_DRAWER",
        glAccountId: cashGl!.id,
        currentBalance: "100000.00",
        isActive: true,
      },
      {
        branchId: branchBId,
        name: `Ginir Cash Drawer ${suffix}`,
        accountType: "CASH_DRAWER",
        glAccountId: cashGl!.id,
        currentBalance: "100000.00",
        isActive: true,
      },
    ]);

    // 7. Read Ports
    branchReadPort = {
      getBranchById: async (id) => {
        if (id === branchAId)
          return {
            id: branchAId,
            code: branchACode,
            name: "Bale Robe",
            isActive: true,
          };
        if (id === branchBId)
          return {
            id: branchBId,
            code: branchBCode,
            name: "Ginir",
            isActive: true,
          };
        return null;
      },
      getBranchesByIds: async (ids) => {
        const res = [];
        if (ids.includes(branchAId))
          res.push({
            id: branchAId,
            code: branchACode,
            name: "Bale Robe",
            isActive: true,
          });
        if (ids.includes(branchBId))
          res.push({
            id: branchBId,
            code: branchBCode,
            name: "Ginir",
            isActive: true,
          });
        return res;
      },
      listBranches: async () => [
        { id: branchAId, code: branchACode, name: "Bale Robe", isActive: true },
        { id: branchBId, code: branchBCode, name: "Ginir", isActive: true },
      ],
    };

    const variantModel = {
      variantId,
      productId,
      productCode: `PRD_M7_${suffix}`,
      productName: "Coca-Cola 500ml",
      categoryId,
      categoryCode: `CAT_M7_${suffix}`,
      categoryName: "Soft Drinks",
      brandId,
      brandCode: `BRD_M7_${suffix}`,
      brandName: "Coca Cola Co",
      sku: `SKU-COCA500-${suffix}`,
      variantName: "Coca-Cola 500ml Glass RGB",
      packagingType: "Glass Bottle",
      sizeVolume: "500ml",
      unitsPerCrate: 24,
      unitPrice: "50.00",
      isActive: true,
    };

    productReadPort = {
      getVariantById: async (id) => (id === variantId ? variantModel : null),
      getVariantBySku: async (sku) =>
        sku === variantModel.sku ? variantModel : null,
      getVariantsByIds: async (ids) =>
        ids.includes(variantId) ? [variantModel] : [],
      getActiveCatalogVariants: async () => [variantModel],
    };

    // 8. Instantiate Domain Use Cases
    createSupplierUseCase = new CreateSupplierUseCase(supplierRepo);
    createPoUseCase = new CreatePurchaseOrderUseCase(
      poRepo,
      supplierRepo,
      branchReadPort,
      productReadPort,
    );
    approvePoUseCase = new ApprovePurchaseOrderUseCase(poRepo);
    receiveGoodsUseCase = new ReceiveGoodsUseCase(
      grnRepo,
      poRepo,
      warehouseRepo,
      movementRepo,
      branchReadPort,
    );
    postPurchaseInvoiceUseCase = new PostPurchaseInvoiceUseCase(
      db,
      invoiceRepo,
      supplierRepo,
      grnRepo,
      valuationRepo,
      branchReadPort,
      productReadPort,
      postJournalUseCase,
      accountRepo,
    );
    recordSupplierPaymentUseCase = new RecordSupplierPaymentUseCase(
      db,
      paymentRepo,
      supplierRepo,
      invoiceRepo,
      financialAccountRepo,
      branchReadPort,
      postJournalUseCase,
      accountRepo,
    );
    recordSupplierAdvanceUseCase = new RecordSupplierAdvanceUseCase(
      db,
      advanceRepo,
      paymentRepo,
      supplierRepo,
      financialAccountRepo,
      branchReadPort,
      postJournalUseCase,
      accountRepo,
    );
    applySupplierAdvanceUseCase = new ApplySupplierAdvanceUseCase(
      db,
      advanceRepo,
      invoiceRepo,
      supplierRepo,
      postJournalUseCase,
      accountRepo,
    );
    counterSaleUseCase = new ProcessCounterSaleUseCase(
      db,
      branchReadPort,
      productReadPort,
      financeService,
    );
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    // Cleanup sales records & financial logs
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
    }
  });

  it("1. Creates supplier and creates isolated purchase orders for Branch A and Branch B", async () => {
    if (!isDbOnline) return;

    // 1. Create Supplier
    const code = `SUP-EABSC-${Date.now().toString().slice(-4)}`;
    const supplier = await createSupplierUseCase.execute({
      code,
      name: "East Africa Bottling SC (EABSC)",
      contactPerson: "Haile Selassie",
      phone: "+251114401122",
      email: "orders@eabsc-coca.et",
      paymentTermsDays: 30,
      creditLimit: "5000000.00",
    });
    expect(supplier.id).toBeDefined();
    expect(supplier.code).toBe(code);
    supplierId = supplier.id;
    supplierCode = supplier.code;
    expect(supplierCode).toBe(code);
    expect(bankAccountBId).toBeDefined();

    // 2. Create and Approve PO for Branch A (200 units @ 40.00 ETB = 8,000.00 ETB)
    const poA = await createPoUseCase.execute(
      {
        supplierId,
        branchId: branchAId,
        orderDate: "2026-09-14",
        expectedDeliveryDate: "2026-09-16",
        items: [{ variantId, quantityOrdered: 200, unitCost: "40.00" }],
      },
      userAId,
    );
    expect(poA.status).toBe(PURCHASE_ORDER_STATUS.DRAFT);
    expect(poA.totalAmount).toBe("8000.00");

    const approvedPoA = await approvePoUseCase.execute(poA.id, userAId);
    expect(approvedPoA.status).toBe(PURCHASE_ORDER_STATUS.APPROVED);

    // 3. Create and Approve PO for Branch B (300 units @ 42.00 ETB = 12,600.00 ETB)
    const poB = await createPoUseCase.execute(
      {
        supplierId,
        branchId: branchBId,
        orderDate: "2026-09-14",
        expectedDeliveryDate: "2026-09-17",
        items: [{ variantId, quantityOrdered: 300, unitCost: "42.00" }],
      },
      userBId,
    );
    expect(poB.status).toBe(PURCHASE_ORDER_STATUS.DRAFT);
    expect(poB.totalAmount).toBe("12600.00");

    const approvedPoB = await approvePoUseCase.execute(poB.id, userBId);
    expect(approvedPoB.status).toBe(PURCHASE_ORDER_STATUS.APPROVED);

    // Critical Invariant: 0 GL entries posted upon PO creation/approval
    const poAJournals = await db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.sourceReference, poA.poNumber));
    expect(poAJournals).toHaveLength(0);

    const poBJournals = await db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.sourceReference, poB.poNumber));
    expect(poBJournals).toHaveLength(0);
  });

  it("2. Receives dock intake at both branches with 0 GL entries posted and updates physical warehouse balances", async () => {
    if (!isDbOnline) return;

    const [poA] = await db
      .select()
      .from(purchaseOrdersTable)
      .where(eq(purchaseOrdersTable.branchId, branchAId))
      .limit(1);
    const [poB] = await db
      .select()
      .from(purchaseOrdersTable)
      .where(eq(purchaseOrdersTable.branchId, branchBId))
      .limit(1);

    // Intake Branch A: 200 units
    const grnA = await receiveGoodsUseCase.execute(
      {
        purchaseOrderId: poA!.id,
        receivedDate: "2026-09-15",
        supplierDeliveryNote: "EABSC-DN-9901",
        items: [{ variantId, quantityAccepted: 200, unitCost: "40.00" }],
      },
      userAId,
    );
    expect(grnA.status).toBe(GOODS_RECEIPT_STATUS.RECEIVED);

    // Intake Branch B: 300 units
    const grnB = await receiveGoodsUseCase.execute(
      {
        purchaseOrderId: poB!.id,
        receivedDate: "2026-09-15",
        supplierDeliveryNote: "EABSC-DN-9902",
        items: [{ variantId, quantityAccepted: 300, unitCost: "42.00" }],
      },
      userBId,
    );
    expect(grnB.status).toBe(GOODS_RECEIPT_STATUS.RECEIVED);

    // Verify physical warehouse stock increased
    const balA = await warehouseRepo.findByBranchAndVariant(
      branchAId,
      variantId,
    );
    expect(balA?.quantityOnHand).toBe(200);

    const balB = await warehouseRepo.findByBranchAndVariant(
      branchBId,
      variantId,
    );
    expect(balB?.quantityOnHand).toBe(300);

    // Verify inventory movement records created
    const movementsA = await db
      .select()
      .from(inventoryMovementsTable)
      .where(eq(inventoryMovementsTable.referenceId, grnA.id));
    expect(movementsA).toHaveLength(1);
    expect(movementsA[0]!.movementType).toBe(
      STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
    );
    expect(movementsA[0]!.quantityDelta).toBe(200);

    // Critical Invariant: Exactly 0 GL entries posted upon dock intake
    const grnAJournals = await db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.sourceReference, grnA.grnNumber));
    expect(grnAJournals).toHaveLength(0);

    const grnBJournals = await db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.sourceReference, grnB.grnNumber));
    expect(grnBJournals).toHaveLength(0);
  });

  it("3. Posts purchase invoices, capitalizes inventory, and computes isolated AVCO per branch", async () => {
    if (!isDbOnline) return;

    const [grnA] = await db
      .select()
      .from(goodsReceiptsTable)
      .where(eq(goodsReceiptsTable.branchId, branchAId))
      .limit(1);
    const [grnB] = await db
      .select()
      .from(goodsReceiptsTable)
      .where(eq(goodsReceiptsTable.branchId, branchBId))
      .limit(1);

    // 1. Post Purchase Invoice for Branch A
    // 200 units @ 40.00 base + 1,000.00 freight = 9,000.00 total. Landed cost = (8000 + 1000) / 200 = 45.0000
    const invA = await postPurchaseInvoiceUseCase.execute(
      {
        supplierId,
        branchId: branchAId,
        goodsReceiptId: grnA!.id,
        supplierInvoiceNumber: "INV-EABSC-A-01",
        invoiceDate: "2026-09-15",
        dueDate: "2026-10-15",
        freightAmount: "1000.00",
        items: [{ variantId, quantity: 200, unitCost: "40.00" }],
        applyAdvance: false,
      },
      userAId,
    );

    expect(invA.subtotalAmount).toBe("8000.00");
    expect(invA.freightAmount).toBe("1000.00");
    expect(invA.totalAmount).toBe("9000.00");
    expect(invA.items[0]!.landedUnitCost).toBe("45.0000");

    // Verify GL capitalization: Debit 1040 (9,000.00) / Credit 2010 (9,000.00)
    const journalA = await getJournalBySourceReference(invA.invoiceNumber);
    expect(journalA).not.toBeNull();
    expect(journalA?.isBalanced).toBe(true);
    expect(journalA?.totalDebit.toFixed(2)).toBe("9000.00");
    expect(journalA?.totalCredit.toFixed(2)).toBe("9000.00");

    const invLineA = journalA?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
    );
    const apLineA = journalA?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
    );
    expect(invLineA?.debitAmount).toBe("9000.00");
    expect(apLineA?.creditAmount).toBe("9000.00");

    // 2. Post Purchase Invoice for Branch B
    // 300 units @ 42.00 base + 1,500.00 freight = 14,100.00 total. Landed cost = (12600 + 1500) / 300 = 47.0000
    const invB = await postPurchaseInvoiceUseCase.execute(
      {
        supplierId,
        branchId: branchBId,
        goodsReceiptId: grnB!.id,
        supplierInvoiceNumber: "INV-EABSC-B-01",
        invoiceDate: "2026-09-15",
        dueDate: "2026-10-15",
        freightAmount: "1500.00",
        items: [{ variantId, quantity: 300, unitCost: "42.00" }],
        applyAdvance: false,
      },
      userBId,
    );

    expect(invB.subtotalAmount).toBe("12600.00");
    expect(invB.freightAmount).toBe("1500.00");
    expect(invB.totalAmount).toBe("14100.00");
    expect(invB.items[0]!.landedUnitCost).toBe("47.0000");

    // Verify GL capitalization: Debit 1040 (14,100.00) / Credit 2010 (14,100.00)
    const journalB = await getJournalBySourceReference(invB.invoiceNumber);
    expect(journalB).not.toBeNull();
    expect(journalB?.isBalanced).toBe(true);
    expect(journalB?.totalDebit.toFixed(2)).toBe("14100.00");
    expect(journalB?.totalCredit.toFixed(2)).toBe("14100.00");

    // 3. Strict Multi-Branch Isolation Verification in Valuation Ledger
    const valA = await valuationRepo.findByBranchAndVariant(
      branchAId,
      variantId,
    );
    expect(valA).not.toBeNull();
    expect(valA?.quantityOnHand).toBe(200);
    expect(valA?.totalCostValue).toBe("9000.00");
    expect(valA?.averageUnitCost).toBe("45.0000");

    const valB = await valuationRepo.findByBranchAndVariant(
      branchBId,
      variantId,
    );
    expect(valB).not.toBeNull();
    expect(valB?.quantityOnHand).toBe(300);
    expect(valB?.totalCostValue).toBe("14100.00");
    expect(valB?.averageUnitCost).toBe("47.0000");

    // Supplier subledger check: total payable = 9,000 + 14,100 = 23,100.00 ETB
    const supplierFresh = await supplierRepo.findById(supplierId);
    expect(supplierFresh?.currentPayableBalance).toBe("23100.00");
  });

  it("4. Executes supplier settlement lifecycle (Advance -> Application -> Direct Payment) with strict GL parity", async () => {
    if (!isDbOnline) return;

    const [invA] = await db
      .select()
      .from(purchaseInvoicesTable)
      .where(eq(purchaseInvoicesTable.branchId, branchAId))
      .limit(1);

    // 1. Record 5,000.00 ETB Supplier Advance on Branch A from Bank Account
    const advance = await recordSupplierAdvanceUseCase.execute(
      {
        supplierId,
        branchId: branchAId,
        financialAccountId: bankAccountAId,
        amount: "5000.00",
        paymentMethod: "BANK_TRANSFER",
        transactionReference: "FT-CBE-ADV-001",
        paymentDate: "2026-09-16",
      },
      userAId,
    );
    expect(advance.initialAmount).toBe("5000.00");
    expect(advance.remainingAmount).toBe("5000.00");
    expect(advance.status).toBe(SUPPLIER_ADVANCE_STATUS.ACTIVE);

    // Verify GL: Debit 1050 (Supplier Advances) 5000 / Credit 1010 (Bank) 5000
    const advJournal = await getJournalBySourceReference(advance.advanceNumber);
    expect(advJournal).not.toBeNull();
    expect(advJournal?.isBalanced).toBe(true);
    expect(advJournal?.totalDebit.toFixed(2)).toBe("5000.00");
    const advLine = advJournal?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.SUPPLIER_ADVANCE.code,
    );
    expect(advLine?.debitAmount).toBe("5000.00");

    // 2. Apply 5,000.00 ETB Advance against Branch A's 9,000.00 ETB Invoice
    const applied = await applySupplierAdvanceUseCase.execute(
      {
        supplierId,
        invoiceId: invA!.id,
        advanceId: advance.id,
        amount: "5000.00",
      },
      userAId,
    );
    expect(applied.paidAmount).toBe("5000.00");
    expect(applied.outstandingAmount).toBe("4000.00");
    expect(applied.paymentStatus).toBe(PURCHASE_INVOICE_STATUS.PARTIAL);

    const freshAdvance = await advanceRepo.findById(advance.id);
    expect(freshAdvance?.remainingAmount).toBe("0.00");
    expect(freshAdvance?.status).toBe(SUPPLIER_ADVANCE_STATUS.FULLY_CONSUMED);

    // Verify application record and GL offset: Debit 2010 (Accounts Payable) 5000 / Credit 1050 (Supplier Advances) 5000
    const [appRecord] = await db
      .select()
      .from(supplierAdvanceApplicationsTable)
      .where(eq(supplierAdvanceApplicationsTable.advanceId, advance.id));
    expect(appRecord).toBeDefined();
    expect(appRecord!.appliedAmount).toBe("5000.00");

    const applyJournalLines = await db
      .select({
        accountId: journalLinesTable.accountId,
        accountCode: chartOfAccountsTable.code,
        debitAmount: journalLinesTable.debitAmount,
        creditAmount: journalLinesTable.creditAmount,
      })
      .from(journalLinesTable)
      .innerJoin(
        chartOfAccountsTable,
        eq(journalLinesTable.accountId, chartOfAccountsTable.id),
      )
      .where(eq(journalLinesTable.journalEntryId, appRecord!.journalEntryId!));

    const apLine = applyJournalLines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
    );
    const advCreditLine = applyJournalLines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.SUPPLIER_ADVANCE.code,
    );
    expect(apLine?.debitAmount).toBe("5000.00");
    expect(advCreditLine?.creditAmount).toBe("5000.00");

    // 3. Record Supplier Direct Payment for remaining 4,000.00 ETB
    const payment = await recordSupplierPaymentUseCase.execute(
      {
        supplierId,
        branchId: branchAId,
        financialAccountId: bankAccountAId,
        amount: "4000.00",
        paymentMethod: "BANK_TRANSFER",
        transactionReference: "FT-CBE-SETTLE-002",
        paymentDate: "2026-09-17",
        allocations: [{ invoiceId: invA!.id, amount: "4000.00" }],
      },
      userAId,
    );
    expect(payment.amount).toBe("4000.00");

    // Verify Invoice is now FULLY PAID
    const freshInvA = await invoiceRepo.findById(invA!.id);
    expect(freshInvA?.paymentStatus).toBe(PURCHASE_INVOICE_STATUS.PAID);
    expect(freshInvA?.paidAmount).toBe("9000.00");
    expect(freshInvA?.outstandingAmount).toBe("0.00");

    // Verify GL for Payment: Debit 2010 (Accounts Payable) 4000 / Credit 1010 (Bank) 4000
    const pmtJournal = await getJournalBySourceReference(payment.paymentNumber);
    expect(pmtJournal).not.toBeNull();
    expect(pmtJournal?.isBalanced).toBe(true);
    expect(pmtJournal?.totalDebit.toFixed(2)).toBe("4000.00");
  });

  it("5. Updates moving weighted average cost (AVCO) on subsequent purchase in Branch A without affecting Branch B", async () => {
    if (!isDbOnline) return;

    // Branch A currently has: 200 units @ 45.0000 ETB = 9,000.00 ETB
    // Now receive second delivery: 100 units @ 50.00 ETB + 400.00 ETB freight
    // New incoming: 100 units, landed total = (5000 + 400) = 5,400.00 ETB (unit cost 54.00)
    // New total qty = 200 + 100 = 300 units
    // New total value = 9,000.00 + 5,400.00 = 14,400.00 ETB
    // New AVCO = 14,400.00 / 300 = 48.0000 ETB

    const secondInv = await postPurchaseInvoiceUseCase.execute(
      {
        supplierId,
        branchId: branchAId,
        supplierInvoiceNumber: "INV-EABSC-A-02",
        invoiceDate: "2026-09-18",
        dueDate: "2026-10-18",
        freightAmount: "400.00",
        items: [{ variantId, quantity: 100, unitCost: "50.00" }],
        applyAdvance: false,
      },
      userAId,
    );
    expect(secondInv.totalAmount).toBe("5400.00");

    // Verify Branch A AVCO updated to 48.0000 ETB
    const valA = await valuationRepo.findByBranchAndVariant(
      branchAId,
      variantId,
    );
    expect(valA?.quantityOnHand).toBe(300);
    expect(valA?.totalCostValue).toBe("14400.00");
    expect(valA?.averageUnitCost).toBe("48.0000");

    // Verify Branch B AVCO remains completely untouched at 47.0000 ETB!
    const valB = await valuationRepo.findByBranchAndVariant(
      branchBId,
      variantId,
    );
    expect(valB?.quantityOnHand).toBe(300);
    expect(valB?.totalCostValue).toBe("14100.00");
    expect(valB?.averageUnitCost).toBe("47.0000");
  });

  it("6. Multi-branch Counter Sales consume stock and post branch-specific COGS (Debit 5010 / Credit 1040)", async () => {
    if (!isDbOnline) return;

    // Seed physical warehouse balance to match the acquired stock so sales check passes
    // Branch A currently has 300 units physically
    // Branch B currently has 300 units physically
    const balA = await warehouseRepo.findByBranchAndVariant(
      branchAId,
      variantId,
    );
    if (balA && balA.quantityOnHand < 300) {
      balA.applyDelta(300 - balA.quantityOnHand);
      await warehouseRepo.save(balA);
    }

    // 1. Branch A Counter Sale: 50 units @ 50.00 retail = 2,500.00 ETB
    // Branch A AVCO is 48.0000 ETB -> COGS = 50 * 48.0000 = 2,400.00 ETB
    const saleA = await counterSaleUseCase.execute(
      {
        branchId: branchAId,
        customerId: customerAId,
        paymentMethod: "CASH",
        paidAmount: "2500.00",
        items: [{ variantId, quantity: 50, unitPrice: "50.00" }],
      },
      userAId,
    );
    createdSaleIds.push(saleA.id);

    const journalSaleA = await getJournalBySourceReference(saleA.saleNumber);
    expect(journalSaleA).not.toBeNull();
    expect(journalSaleA?.isBalanced).toBe(true);

    const cogsLineA = journalSaleA?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.COGS.code,
    );
    const invCreditLineA = journalSaleA?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
    );
    expect(cogsLineA?.debitAmount).toBe("2400.00");
    expect(invCreditLineA?.creditAmount).toBe("2400.00");

    // Branch A Valuation balance after sale:
    // Remaining qty = 300 - 50 = 250 units
    // Remaining totalCostValue = 14,400.00 - 2,400.00 = 12,000.00 ETB
    // Unit AVCO remains 48.0000 ETB
    const freshValA = await valuationRepo.findByBranchAndVariant(
      branchAId,
      variantId,
    );
    expect(freshValA?.quantityOnHand).toBe(250);
    expect(freshValA?.totalCostValue).toBe("12000.00");
    expect(freshValA?.averageUnitCost).toBe("48.0000");

    // 2. Branch B Counter Sale: 100 units @ 50.00 retail = 5,000.00 ETB
    // Branch B AVCO is 47.0000 ETB -> COGS = 100 * 47.0000 = 4,700.00 ETB
    const saleB = await counterSaleUseCase.execute(
      {
        branchId: branchBId,
        customerId: customerBId,
        paymentMethod: "CASH",
        paidAmount: "5000.00",
        items: [{ variantId, quantity: 100, unitPrice: "50.00" }],
      },
      userBId,
    );
    createdSaleIds.push(saleB.id);

    const journalSaleB = await getJournalBySourceReference(saleB.saleNumber);
    expect(journalSaleB).not.toBeNull();
    expect(journalSaleB?.isBalanced).toBe(true);

    const cogsLineB = journalSaleB?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.COGS.code,
    );
    const invCreditLineB = journalSaleB?.lines.find(
      (l) => l.accountCode === STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
    );
    expect(cogsLineB?.debitAmount).toBe("4700.00");
    expect(invCreditLineB?.creditAmount).toBe("4700.00");

    // Branch B Valuation balance after sale:
    // Remaining qty = 300 - 100 = 200 units
    // Remaining totalCostValue = 14,100.00 - 4,700.00 = 9,400.00 ETB
    // Unit AVCO remains 47.0000 ETB
    const freshValB = await valuationRepo.findByBranchAndVariant(
      branchBId,
      variantId,
    );
    expect(freshValB?.quantityOnHand).toBe(200);
    expect(freshValB?.totalCostValue).toBe("9400.00");
    expect(freshValB?.averageUnitCost).toBe("47.0000");
  });

  it("7. Global Invariant: Every posted journal entry across the entire multi-branch procurement lifecycle is strictly balanced", async () => {
    if (!isDbOnline) return;

    // Check all journal entries in the database for Branch A and Branch B
    const allJournals = await db
      .select()
      .from(journalEntriesTable)
      .where(inArray(journalEntriesTable.branchId, [branchAId, branchBId]));

    expect(allJournals.length).toBeGreaterThan(0);

    for (const j of allJournals) {
      const lines = await db
        .select()
        .from(journalLinesTable)
        .where(eq(journalLinesTable.journalEntryId, j.id));

      const sumDebits = lines.reduce(
        (acc, l) => acc.add(Money.fromDecimal(l.debitAmount)),
        Money.zero(),
      );
      const sumCredits = lines.reduce(
        (acc, l) => acc.add(Money.fromDecimal(l.creditAmount)),
        Money.zero(),
      );

      expect(sumDebits.equals(sumCredits)).toBe(true);
      expect(lines.length).toBeGreaterThanOrEqual(2);
    }
  });
});
