import { describe, it, expect } from "vitest";
import {
  PURCHASE_ORDER_STATUS,
  GOODS_RECEIPT_STATUS,
  PURCHASE_INVOICE_STATUS,
  SUPPLIER_ADVANCE_STATUS,
  JOURNAL_SOURCE_MODULES,
  CreateSupplierInputSchema,
  UpdateSupplierInputSchema,
  ListSuppliersQuerySchema,
  CreatePurchaseOrderInputSchema,
  ApprovePurchaseOrderInputSchema,
  CreateGoodsReceiptInputSchema,
  CreatePurchaseInvoiceInputSchema,
  CreateSupplierPaymentInputSchema,
  ApplySupplierAdvanceInputSchema,
  InventoryValuationDtoSchema,
  InitializeOpeningValuationInputSchema,
} from "@occd/contracts";

describe("Milestone 7: Procurement & Inventory Contracts & Schemas", () => {
  describe("1. Constants & Status Enums", () => {
    it("should export correct Purchase Order statuses", () => {
      expect(PURCHASE_ORDER_STATUS.DRAFT).toBe("DRAFT");
      expect(PURCHASE_ORDER_STATUS.APPROVED).toBe("APPROVED");
      expect(PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED).toBe(
        "PARTIALLY_RECEIVED",
      );
      expect(PURCHASE_ORDER_STATUS.FULLY_RECEIVED).toBe("FULLY_RECEIVED");
      expect(PURCHASE_ORDER_STATUS.CANCELLED).toBe("CANCELLED");
    });

    it("should export correct Goods Receipt statuses", () => {
      expect(GOODS_RECEIPT_STATUS.RECEIVED).toBe("RECEIVED");
      expect(GOODS_RECEIPT_STATUS.CANCELLED).toBe("CANCELLED");
    });

    it("should export correct Purchase Invoice statuses", () => {
      expect(PURCHASE_INVOICE_STATUS.UNPAID).toBe("UNPAID");
      expect(PURCHASE_INVOICE_STATUS.PARTIAL).toBe("PARTIAL");
      expect(PURCHASE_INVOICE_STATUS.PAID).toBe("PAID");
      expect(PURCHASE_INVOICE_STATUS.CANCELLED).toBe("CANCELLED");
    });

    it("should export correct Supplier Advance statuses", () => {
      expect(SUPPLIER_ADVANCE_STATUS.ACTIVE).toBe("ACTIVE");
      expect(SUPPLIER_ADVANCE_STATUS.PARTIALLY_CONSUMED).toBe(
        "PARTIALLY_CONSUMED",
      );
      expect(SUPPLIER_ADVANCE_STATUS.FULLY_CONSUMED).toBe("FULLY_CONSUMED");
      expect(SUPPLIER_ADVANCE_STATUS.CANCELLED).toBe("CANCELLED");
    });

    it("should include PROCUREMENT and INVENTORY in JOURNAL_SOURCE_MODULES", () => {
      expect(JOURNAL_SOURCE_MODULES.PROCUREMENT).toBe("PROCUREMENT");
      expect(JOURNAL_SOURCE_MODULES.INVENTORY).toBe("INVENTORY");
    });
  });

  describe("2. Supplier Master Data Schemas", () => {
    it("should validate a valid create supplier payload", () => {
      const valid = {
        code: "SUP-BGI-001",
        name: "BGI Ethiopia Breweries",
        tradeName: "BGI Ethiopia",
        tin: "0012345678",
        contactPerson: "Abebe Kebede",
        phone: "+251911223344",
        email: "sales@bgiethiopia.com",
        address: "Addis Ababa, Mexico Square",
        paymentTermsDays: 30,
        creditLimit: "500000.00",
      };
      const parsed = CreateSupplierInputSchema.parse(valid);
      expect(parsed.code).toBe("SUP-BGI-001");
      expect(parsed.name).toBe("BGI Ethiopia Breweries");
      expect(parsed.paymentTermsDays).toBe(30);
      expect(parsed.creditLimit).toBe("500000.00");
    });

    it("should fail validation on invalid supplier payload", () => {
      expect(() =>
        CreateSupplierInputSchema.parse({
          code: "S", // Too short (< 2)
          name: "",
          phone: "123", // Too short
        }),
      ).toThrow();
    });

    it("should validate update supplier with partial fields", () => {
      const parsed = UpdateSupplierInputSchema.parse({
        name: "BGI Updated Name",
        creditLimit: "750000.50",
      });
      expect(parsed.name).toBe("BGI Updated Name");
      expect(parsed.creditLimit).toBe("750000.50");
    });

    it("should validate and transform list suppliers query", () => {
      const parsed = ListSuppliersQuerySchema.parse({
        page: 2,
        limit: 20,
        search: "BGI",
        isActive: "true",
      });
      expect(parsed.page).toBe(2);
      expect(parsed.limit).toBe(20);
      expect(parsed.search).toBe("BGI");
      expect(parsed.isActive).toBe(true);
    });
  });

  describe("3. Purchase Order Schemas", () => {
    const validUuid = "a0000000-0000-0000-0000-000000000001";
    const variantUuid = "b0000000-0000-0000-0000-000000000002";

    it("should validate create purchase order payload", () => {
      const payload = {
        branchId: validUuid,
        supplierId: validUuid,
        orderDate: "2026-09-13",
        expectedDeliveryDate: "2026-10-01",
        notes: "Quarterly stock replenishment",
        items: [
          {
            variantId: variantUuid,
            quantityOrdered: 500,
            unitCost: "45.50",
          },
        ],
      };
      const parsed = CreatePurchaseOrderInputSchema.parse(payload);
      expect(parsed.branchId).toBe(validUuid);
      expect(parsed.orderDate).toBe("2026-09-13");
      expect(parsed.items).toHaveLength(1);
      expect(parsed.items[0]!.quantityOrdered).toBe(500);
      expect(parsed.items[0]!.unitCost).toBe("45.50");
    });

    it("should reject purchase order with empty items", () => {
      expect(() =>
        CreatePurchaseOrderInputSchema.parse({
          branchId: validUuid,
          supplierId: validUuid,
          items: [],
        }),
      ).toThrow();
    });

    it("should validate approve purchase order payload", () => {
      const parsed = ApprovePurchaseOrderInputSchema.parse({
        notes: "Approved by branch manager",
      });
      expect(parsed.notes).toBe("Approved by branch manager");
    });
  });

  describe("4. Goods Receipt Schemas", () => {
    const poUuid = "c0000000-0000-0000-0000-000000000003";
    const variantUuid = "b0000000-0000-0000-0000-000000000002";

    it("should validate goods receipt payload with accepted & rejected quantities", () => {
      const payload = {
        purchaseOrderId: poUuid,
        supplierDeliveryNote: "DN-99881",
        receivedDate: "2026-09-15",
        items: [
          {
            variantId: variantUuid,
            quantityAccepted: 498,
            quantityRejected: 2,
            unitCost: "45.00",
            batchNumber: "BGI-2026-B1",
          },
        ],
      };
      const parsed = CreateGoodsReceiptInputSchema.parse(payload);
      expect(parsed.purchaseOrderId).toBe(poUuid);
      expect(parsed.items[0]!.quantityAccepted).toBe(498);
      expect(parsed.items[0]!.quantityRejected).toBe(2);
      expect(parsed.items[0]!.unitCost).toBe("45.00");
    });

    it("should reject negative accepted quantity in goods receipt", () => {
      expect(() =>
        CreateGoodsReceiptInputSchema.parse({
          purchaseOrderId: poUuid,
          receivedDate: "2026-09-15",
          items: [
            {
              variantId: variantUuid,
              quantityAccepted: -5,
              unitCost: "45.00",
            },
          ],
        }),
      ).toThrow();
    });
  });

  describe("5. Purchase Invoice Schemas", () => {
    const validUuid = "a0000000-0000-0000-0000-000000000001";
    const grnUuid = "d0000000-0000-0000-0000-000000000004";
    const variantUuid = "b0000000-0000-0000-0000-000000000002";

    it("should validate purchase invoice with items and freight", () => {
      const payload = {
        branchId: validUuid,
        supplierId: validUuid,
        goodsReceiptId: grnUuid,
        supplierInvoiceNumber: "INV-2026-0045",
        invoiceDate: "2026-09-15",
        dueDate: "2026-10-15",
        freightAmount: "1500.00",
        items: [
          {
            variantId: variantUuid,
            quantity: 498,
            unitCost: "45.00",
          },
        ],
        applyAdvance: true,
      };

      const parsed = CreatePurchaseInvoiceInputSchema.parse(payload);
      expect(parsed.supplierInvoiceNumber).toBe("INV-2026-0045");
      expect(parsed.freightAmount).toBe("1500.00");
      expect(parsed.items[0]!.quantity).toBe(498);
      expect(parsed.items[0]!.unitCost).toBe("45.00");
      expect(parsed.applyAdvance).toBe(true);
    });

    it("should reject purchase invoice with 0 items", () => {
      expect(() =>
        CreatePurchaseInvoiceInputSchema.parse({
          branchId: validUuid,
          supplierId: validUuid,
          supplierInvoiceNumber: "INV-FAIL",
          invoiceDate: "2026-09-15",
          dueDate: "2026-10-15",
          items: [],
        }),
      ).toThrow();
    });
  });

  describe("6. Supplier Payment & Advance Schemas", () => {
    const validUuid = "a0000000-0000-0000-0000-000000000001";
    const invUuid = "e0000000-0000-0000-0000-000000000005";
    const advUuid = "f0000000-0000-0000-0000-000000000006";

    it("should validate supplier payment with allocation to invoices", () => {
      const payload = {
        branchId: validUuid,
        supplierId: validUuid,
        financialAccountId: validUuid,
        paymentDate: "2026-09-20",
        amount: "25000.00",
        paymentMethod: "BANK_TRANSFER" as const,
        transactionReference: "TXN-8822019",
        allocations: [
          {
            invoiceId: invUuid,
            amount: "25000.00",
          },
        ],
      };

      const parsed = CreateSupplierPaymentInputSchema.parse(payload);
      expect(parsed.amount).toBe("25000.00");
      expect(parsed.allocations).toHaveLength(1);
      expect(parsed.allocations![0]!.amount).toBe("25000.00");
    });

    it("should validate applying supplier advance to purchase invoice", () => {
      const payload = {
        supplierId: validUuid,
        invoiceId: invUuid,
        advanceId: advUuid,
        amount: "15000.00",
      };

      const parsed = ApplySupplierAdvanceInputSchema.parse(payload);
      expect(parsed.invoiceId).toBe(invUuid);
      expect(parsed.advanceId).toBe(advUuid);
      expect(parsed.amount).toBe("15000.00");
    });
  });

  describe("7. Inventory Valuation Schemas", () => {
    const validUuid = "a0000000-0000-0000-0000-000000000001";
    const variantUuid = "b0000000-0000-0000-0000-000000000002";

    it("should validate recording opening inventory valuation", () => {
      const payload = {
        branchId: validUuid,
        items: [
          {
            variantId: variantUuid,
            quantityOnHand: 1200,
            averageUnitCost: "38.50",
          },
        ],
      };

      const parsed = InitializeOpeningValuationInputSchema.parse(payload);
      expect(parsed.items).toHaveLength(1);
      expect(parsed.items[0]!.quantityOnHand).toBe(1200);
      expect(parsed.items[0]!.averageUnitCost).toBe("38.50");
    });

    it("should validate inventory valuation DTO schema", () => {
      const dto = {
        id: validUuid,
        branchId: validUuid,
        branchName: "Addis Ababa Main",
        variantId: variantUuid,
        variantSku: "COCA-330-RGB",
        variantName: "Coca Cola 330ml Glass Bottle",
        quantityOnHand: 1200,
        totalCostValue: "46200.00",
        averageUnitCost: "38.50",
        updatedAt: new Date(),
      };

      const parsed = InventoryValuationDtoSchema.parse(dto);
      expect(parsed.quantityOnHand).toBe(1200);
      expect(parsed.averageUnitCost).toBe("38.50");
      expect(parsed.totalCostValue).toBe("46200.00");
    });
  });
});
