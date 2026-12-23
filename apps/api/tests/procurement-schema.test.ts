import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  closeDatabaseConnections,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
  suppliersTable,
  purchaseOrdersTable,
  purchaseOrderLinesTable,
  goodsReceiptsTable,
  goodsReceiptLinesTable,
  purchaseInvoicesTable,
  purchaseInvoiceLinesTable,
  supplierPaymentsTable,
  supplierPaymentAllocationsTable,
  supplierAdvancesTable,
  supplierAdvanceApplicationsTable,
  inventoryValuationsTable,
  financialAccountsTable,
  chartOfAccountsTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq } from "drizzle-orm";
import {
  PURCHASE_ORDER_STATUS,
  GOODS_RECEIPT_STATUS,
  PURCHASE_INVOICE_STATUS,
  SUPPLIER_ADVANCE_STATUS,
} from "@occd/config";

describe("Milestone 7: Procurement & Inventory Valuation Schema Integration Tests", () => {
  let isDbOnline = false;

  let testBranchId: string;
  let testUserId: string;
  let testCategoryId: string;
  let testBrandId: string;
  let testProductId: string;
  let testVariantId: string;
  let testFinancialAccountId: string;
  let testGlAccountId: string;

  // M7 tracking IDs
  let testSupplierId: string;
  let testPurchaseOrderId: string;
  let testGoodsReceiptId: string;
  let testInvoiceId: string;
  let testPaymentId: string;
  let testAdvanceId: string;
  let testValuationId: string;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn(
        "Database offline. Skipping procurement schema integration tests.",
      );
      return;
    }

    // 1. Setup prerequisite branch
    const [branch] = await db
      .insert(branchesTable)
      .values({
        name: "M7 Test Branch",
        code: `M7-BR-${Date.now()}`,
        region: "Oromia",
        address: "Industrial Zone",
        phone: "+251900112233",
      })
      .returning();
    testBranchId = branch!.id;

    // 2. Prerequisite user
    const [user] = await db
      .insert(usersTable)
      .values({
        branchId: testBranchId,
        username: `m7user_${Date.now()}`,
        passwordHash: "dummyhash",
        fullName: "Procurement Officer",
        role: "BRANCH_ADMIN",
      })
      .returning();
    testUserId = user!.id;

    // 3. Prerequisite category, brand, product & variant
    const [category] = await db
      .insert(productCategoriesTable)
      .values({
        code: `CAT-M7-${Date.now()}`,
        name: "M7 Glass Bottles",
      })
      .returning();
    testCategoryId = category!.id;

    const [brand] = await db
      .insert(brandsTable)
      .values({
        code: `BRD-M7-${Date.now()}`,
        name: "M7 Brewery Brand",
      })
      .returning();
    testBrandId = brand!.id;

    const [product] = await db
      .insert(productsTable)
      .values({
        categoryId: testCategoryId,
        brandId: testBrandId,
        code: `PRD-M7-${Date.now()}`,
        name: "M7 Test Beverage",
      })
      .returning();
    testProductId = product!.id;

    const [variant] = await db
      .insert(productVariantsTable)
      .values({
        productId: testProductId,
        sku: `M7-SKU-${Date.now()}`,
        name: "M7 330ml Glass",
        sizeVolume: "330ml",
        packagingType: "RGB",
        unitsPerCrate: 24,
        unitPrice: "50.00",
      })
      .returning();
    testVariantId = variant!.id;

    // 4. Prerequisite GL Account & Financial Account
    const [glAcc] = await db
      .insert(chartOfAccountsTable)
      .values({
        code: `1010${Date.now().toString().slice(-6)}`,
        name: "Test Bank GL",
        category: "ASSET",
        normalBalance: "DEBIT",
      })
      .returning();
    testGlAccountId = glAcc!.id;

    const [finAcc] = await db
      .insert(financialAccountsTable)
      .values({
        branchId: testBranchId,
        name: "Procurement Clearing Account",
        accountType: "BANK_ACCOUNT",
        glAccountId: testGlAccountId,
        accountIdentifier: "CBE-998877",
      })
      .returning();
    testFinancialAccountId = finAcc!.id;
  });

  afterAll(async () => {
    if (!isDbOnline) return;

    // Cleanup M7 records in reverse dependency order
    if (testValuationId) {
      await db
        .delete(inventoryValuationsTable)
        .where(eq(inventoryValuationsTable.id, testValuationId));
    }
    if (testAdvanceId) {
      await db
        .delete(supplierAdvanceApplicationsTable)
        .where(eq(supplierAdvanceApplicationsTable.advanceId, testAdvanceId));
      await db
        .delete(supplierAdvancesTable)
        .where(eq(supplierAdvancesTable.id, testAdvanceId));
    }
    if (testPaymentId) {
      await db
        .delete(supplierPaymentAllocationsTable)
        .where(eq(supplierPaymentAllocationsTable.paymentId, testPaymentId));
      await db
        .delete(supplierPaymentsTable)
        .where(eq(supplierPaymentsTable.id, testPaymentId));
    }
    if (testInvoiceId) {
      await db
        .delete(purchaseInvoiceLinesTable)
        .where(eq(purchaseInvoiceLinesTable.purchaseInvoiceId, testInvoiceId));
      await db
        .delete(purchaseInvoicesTable)
        .where(eq(purchaseInvoicesTable.id, testInvoiceId));
    }
    if (testGoodsReceiptId) {
      await db
        .delete(goodsReceiptLinesTable)
        .where(eq(goodsReceiptLinesTable.goodsReceiptId, testGoodsReceiptId));
      await db
        .delete(goodsReceiptsTable)
        .where(eq(goodsReceiptsTable.id, testGoodsReceiptId));
    }
    if (testPurchaseOrderId) {
      await db
        .delete(purchaseOrderLinesTable)
        .where(
          eq(purchaseOrderLinesTable.purchaseOrderId, testPurchaseOrderId),
        );
      await db
        .delete(purchaseOrdersTable)
        .where(eq(purchaseOrdersTable.id, testPurchaseOrderId));
    }
    if (testSupplierId) {
      await db
        .delete(suppliersTable)
        .where(eq(suppliersTable.id, testSupplierId));
    }

    // Cleanup prerequisites
    if (testFinancialAccountId) {
      await db
        .delete(financialAccountsTable)
        .where(eq(financialAccountsTable.id, testFinancialAccountId));
    }
    if (testGlAccountId) {
      await db
        .delete(chartOfAccountsTable)
        .where(eq(chartOfAccountsTable.id, testGlAccountId));
    }
    if (testVariantId) {
      await db
        .delete(productVariantsTable)
        .where(eq(productVariantsTable.id, testVariantId));
    }
    if (testProductId) {
      await db.delete(productsTable).where(eq(productsTable.id, testProductId));
    }
    if (testBrandId) {
      await db.delete(brandsTable).where(eq(brandsTable.id, testBrandId));
    }
    if (testCategoryId) {
      await db
        .delete(productCategoriesTable)
        .where(eq(productCategoriesTable.id, testCategoryId));
    }
    if (testUserId) {
      await db.delete(usersTable).where(eq(usersTable.id, testUserId));
    }
    if (testBranchId) {
      await db.delete(branchesTable).where(eq(branchesTable.id, testBranchId));
    }

    await closeDatabaseConnections();
  });

  describe("1. Suppliers Table", () => {
    it("should insert a global supplier master record with zero balances", async () => {
      const code = `SUP-TST-${Date.now()}`;
      const [supplier] = await db
        .insert(suppliersTable)
        .values({
          code,
          name: "BGI Ethiopia Hawassa",
          tradeName: "BGI",
          tin: "1234567890",
          contactPerson: "Dawit Alemu",
          phone: "+251911000001",
          email: "dawit@bgi.com",
          paymentTermsDays: 15,
          creditLimit: "1000000.00",
        })
        .returning();

      expect(supplier).toBeDefined();
      expect(supplier!.code).toBe(code);
      expect(supplier!.currentPayableBalance).toBe("0.00");
      expect(supplier!.advanceBalance).toBe("0.00");
      expect(supplier!.isActive).toBe(true);

      testSupplierId = supplier!.id;
    });

    it("should prevent duplicate supplier codes", async () => {
      const [existing] = await db
        .select()
        .from(suppliersTable)
        .where(eq(suppliersTable.id, testSupplierId));

      await expect(
        db.insert(suppliersTable).values({
          code: existing!.code,
          name: "Duplicate Supplier",
          phone: "+251911999999",
        }),
      ).rejects.toThrow();
    });
  });

  describe("2. Purchase Orders & Lines Table", () => {
    it("should insert a purchase order with lines", async () => {
      const poNumber = `PO-TEST-${Date.now()}`;
      const [po] = await db
        .insert(purchaseOrdersTable)
        .values({
          poNumber,
          supplierId: testSupplierId,
          branchId: testBranchId,
          status: PURCHASE_ORDER_STATUS.DRAFT,
          orderDate: "2026-09-13",
          totalQuantity: 240,
          totalAmount: "9600.00",
          createdByUserId: testUserId,
        })
        .returning();

      expect(po).toBeDefined();
      expect(po!.poNumber).toBe(poNumber);
      expect(po!.status).toBe("DRAFT");
      testPurchaseOrderId = po!.id;

      const [line] = await db
        .insert(purchaseOrderLinesTable)
        .values({
          purchaseOrderId: testPurchaseOrderId,
          variantId: testVariantId,
          quantityOrdered: 240,
          crates: 10,
          looseUnits: 0,
          unitCost: "40.00",
          subtotal: "9600.00",
        })
        .returning();

      expect(line).toBeDefined();
      expect(line!.quantityOrdered).toBe(240);
      expect(line!.unitCost).toBe("40.00");
      expect(line!.subtotal).toBe("9600.00");
    });
  });

  describe("3. Goods Receipts & Lines Table", () => {
    it("should insert a goods receipt verifying dock intake", async () => {
      const grnNumber = `GRN-TEST-${Date.now()}`;
      const [grn] = await db
        .insert(goodsReceiptsTable)
        .values({
          grnNumber,
          purchaseOrderId: testPurchaseOrderId,
          supplierId: testSupplierId,
          branchId: testBranchId,
          supplierDeliveryNote: "DN-44332",
          receivedDate: "2026-09-14",
          receivedByUserId: testUserId,
          status: GOODS_RECEIPT_STATUS.RECEIVED,
        })
        .returning();

      expect(grn).toBeDefined();
      expect(grn!.status).toBe("RECEIVED");
      testGoodsReceiptId = grn!.id;

      const [line] = await db
        .insert(goodsReceiptLinesTable)
        .values({
          goodsReceiptId: testGoodsReceiptId,
          variantId: testVariantId,
          quantityAccepted: 238,
          quantityRejected: 2,
          unitCost: "40.00",
          batchNumber: "BATCH-2026-09-A",
        })
        .returning();

      expect(line).toBeDefined();
      expect(line!.quantityAccepted).toBe(238);
      expect(line!.quantityRejected).toBe(2);
    });
  });

  describe("4. Purchase Invoices & Lines Table", () => {
    it("should insert a purchase invoice with landed costs", async () => {
      const invoiceNumber = `PINV-TEST-${Date.now()}`;
      const [inv] = await db
        .insert(purchaseInvoicesTable)
        .values({
          invoiceNumber,
          supplierInvoiceNumber: "SUP-INV-0011",
          supplierId: testSupplierId,
          branchId: testBranchId,
          goodsReceiptId: testGoodsReceiptId,
          invoiceDate: "2026-09-15",
          dueDate: "2026-10-15",
          subtotalAmount: "9520.00",
          freightAmount: "480.00",
          totalAmount: "10000.00",
          paidAmount: "0.00",
          outstandingAmount: "10000.00",
          paymentStatus: PURCHASE_INVOICE_STATUS.UNPAID,
        })
        .returning();

      expect(inv).toBeDefined();
      expect(inv!.totalAmount).toBe("10000.00");
      expect(inv!.paymentStatus).toBe("UNPAID");
      testInvoiceId = inv!.id;

      // 238 bottles, subtotal 9520 (40.00 base), freight 480 (2.0168 landed addition => 42.0168 landed unit cost)
      const [line] = await db
        .insert(purchaseInvoiceLinesTable)
        .values({
          purchaseInvoiceId: testInvoiceId,
          variantId: testVariantId,
          quantity: 238,
          unitCost: "40.00",
          allocatedFreight: "480.00",
          landedUnitCost: "42.0168",
          lineTotal: "10000.00",
        })
        .returning();

      expect(line).toBeDefined();
      expect(line!.landedUnitCost).toBe("42.0168");
      expect(line!.lineTotal).toBe("10000.00");
    });
  });

  describe("5. Supplier Payments & Allocations Table", () => {
    it("should insert a supplier payment and allocate against invoice", async () => {
      const paymentNumber = `SPAY-TEST-${Date.now()}`;
      const [payment] = await db
        .insert(supplierPaymentsTable)
        .values({
          paymentNumber,
          supplierId: testSupplierId,
          branchId: testBranchId,
          financialAccountId: testFinancialAccountId,
          amount: "5000.00",
          paymentMethod: "BANK_TRANSFER",
          transactionReference: "CBE-TXN-112233",
          paymentDate: "2026-09-16",
        })
        .returning();

      expect(payment).toBeDefined();
      expect(payment!.amount).toBe("5000.00");
      testPaymentId = payment!.id;

      const [alloc] = await db
        .insert(supplierPaymentAllocationsTable)
        .values({
          paymentId: testPaymentId,
          invoiceId: testInvoiceId,
          allocatedAmount: "5000.00",
        })
        .returning();

      expect(alloc).toBeDefined();
      expect(alloc!.allocatedAmount).toBe("5000.00");
    });
  });

  describe("6. Supplier Advances & Applications Table", () => {
    it("should insert a supplier advance and record application against invoice", async () => {
      const advanceNumber = `SADV-TEST-${Date.now()}`;
      const [advance] = await db
        .insert(supplierAdvancesTable)
        .values({
          advanceNumber,
          supplierId: testSupplierId,
          branchId: testBranchId,
          paymentId: testPaymentId,
          initialAmount: "5000.00",
          consumedAmount: "2500.00",
          remainingAmount: "2500.00",
          status: SUPPLIER_ADVANCE_STATUS.PARTIALLY_CONSUMED,
        })
        .returning();

      expect(advance).toBeDefined();
      expect(advance!.remainingAmount).toBe("2500.00");
      testAdvanceId = advance!.id;

      const [app] = await db
        .insert(supplierAdvanceApplicationsTable)
        .values({
          advanceId: testAdvanceId,
          invoiceId: testInvoiceId,
          appliedAmount: "2500.00",
        })
        .returning();

      expect(app).toBeDefined();
      expect(app!.appliedAmount).toBe("2500.00");
    });
  });

  describe("7. Inventory Valuations Table", () => {
    it("should insert and maintain AVCO inventory valuation per branch + variant", async () => {
      const [val] = await db
        .insert(inventoryValuationsTable)
        .values({
          branchId: testBranchId,
          variantId: testVariantId,
          quantityOnHand: 238,
          totalCostValue: "10000.00",
          averageUnitCost: "42.0168",
        })
        .returning();

      expect(val).toBeDefined();
      expect(val!.quantityOnHand).toBe(238);
      expect(val!.averageUnitCost).toBe("42.0168");
      testValuationId = val!.id;
    });

    it("should enforce unique constraint on (branchId, variantId)", async () => {
      await expect(
        db.insert(inventoryValuationsTable).values({
          branchId: testBranchId,
          variantId: testVariantId,
          quantityOnHand: 50,
          totalCostValue: "2000.00",
          averageUnitCost: "40.0000",
        }),
      ).rejects.toThrow();
    });
  });
});
