import { describe, it, expect } from "vitest";
import { Money } from "@occd/contracts";
import { PURCHASE_INVOICE_STATUS } from "@occd/config";
import { PurchaseInvoice } from "../src/modules/procurement/domain/purchase-invoice.entity.js";

describe("Milestone 7 - Slice 8: Purchase Invoice Domain Entity", () => {
  const branchId = "11111111-1111-4111-8111-111111111111";
  const supplierId = "22222222-2222-4222-8222-222222222222";
  const variantId1 = "33333333-3333-4333-8333-333333333333";
  const variantId2 = "44444444-4444-4444-8444-444444444444";

  const buildSampleInvoice = () => {
    return PurchaseInvoice.create({
      invoiceNumber: "PINV-ADDIS-00001",
      supplierInvoiceNumber: "INV-BGI-9988",
      supplierId,
      supplierName: "BGI Ethiopia",
      branchId,
      branchName: "Addis Ababa Main",
      invoiceDate: "2026-09-13",
      dueDate: "2026-10-13",
      subtotalAmount: "7000.00",
      freightAmount: "500.00",
      totalAmount: "7500.00",
      items: [
        {
          id: "item-1",
          purchaseInvoiceId: "",
          variantId: variantId1,
          variantSku: "COCA-330-RGB",
          quantity: 100,
          unitCost: "40.00",
          allocatedFreight: "285.71",
          landedUnitCost: "42.8571",
          lineTotal: "4285.71",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: "item-2",
          purchaseInvoiceId: "",
          variantId: variantId2,
          variantSku: "SPRITE-330-RGB",
          quantity: 100,
          unitCost: "30.00",
          allocatedFreight: "214.29",
          landedUnitCost: "32.1429",
          lineTotal: "3214.29",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });
  };

  it("should successfully instantiate and validate a valid Purchase Invoice", () => {
    const invoice = buildSampleInvoice();

    expect(invoice.id).toBeDefined();
    expect(invoice.invoiceNumber).toBe("PINV-ADDIS-00001");
    expect(invoice.paymentStatus).toBe(PURCHASE_INVOICE_STATUS.UNPAID);
    expect(invoice.subtotalAmount).toBe("7000.00");
    expect(invoice.freightAmount).toBe("500.00");
    expect(invoice.totalAmount).toBe("7500.00");
    expect(invoice.paidAmount).toBe("0.00");
    expect(invoice.outstandingAmount).toBe("7500.00");
    expect(invoice.items).toHaveLength(2);
  });

  it("should track partial payments and update payment status to PARTIALLY_PAID", () => {
    const invoice = buildSampleInvoice();

    invoice.recordPayment(Money.fromDecimal("2500.00"));

    expect(invoice.paidAmount).toBe("2500.00");
    expect(invoice.outstandingAmount).toBe("5000.00");
    expect(invoice.paymentStatus).toBe(PURCHASE_INVOICE_STATUS.PARTIAL);
  });

  it("should transition payment status to PAID upon full settlement", () => {
    const invoice = buildSampleInvoice();

    invoice.recordPayment(Money.fromDecimal("7500.00"));

    expect(invoice.paidAmount).toBe("7500.00");
    expect(invoice.outstandingAmount).toBe("0.00");
    expect(invoice.paymentStatus).toBe(PURCHASE_INVOICE_STATUS.PAID);
  });

  it("should reject payment exceeding outstanding balance", () => {
    const invoice = buildSampleInvoice();

    expect(() => invoice.recordPayment(Money.fromDecimal("7500.01"))).toThrow(
      "Payment amount (7500.01) exceeds outstanding invoice balance (7500.00)",
    );
  });

  it("should reject invoice with subtotal mismatch", () => {
    expect(() =>
      PurchaseInvoice.create({
        invoiceNumber: "PINV-ADDIS-00001",
        supplierInvoiceNumber: "INV-BGI-9988",
        supplierId,
        branchId,
        invoiceDate: "2026-09-13",
        dueDate: "2026-10-13",
        subtotalAmount: "8000.00", // Mismatch: actual is 7000.00
        freightAmount: "500.00",
        totalAmount: "8500.00",
        items: [
          {
            id: "item-1",
            purchaseInvoiceId: "",
            variantId: variantId1,
            quantity: 100,
            unitCost: "40.00",
            allocatedFreight: "285.71",
            landedUnitCost: "42.8571",
            lineTotal: "4285.71",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          {
            id: "item-2",
            purchaseInvoiceId: "",
            variantId: variantId2,
            quantity: 100,
            unitCost: "30.00",
            allocatedFreight: "214.29",
            landedUnitCost: "32.1429",
            lineTotal: "3214.29",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      }),
    ).toThrow("Subtotal mismatch");
  });

  it("should reject invoice with freight allocation mismatch", () => {
    expect(() =>
      PurchaseInvoice.create({
        invoiceNumber: "PINV-ADDIS-00001",
        supplierInvoiceNumber: "INV-BGI-9988",
        supplierId,
        branchId,
        invoiceDate: "2026-09-13",
        dueDate: "2026-10-13",
        subtotalAmount: "7000.00",
        freightAmount: "600.00", // Mismatch: sum of allocatedFreight is 500.00
        totalAmount: "7600.00",
        items: [
          {
            id: "item-1",
            purchaseInvoiceId: "",
            variantId: variantId1,
            quantity: 100,
            unitCost: "40.00",
            allocatedFreight: "285.71",
            landedUnitCost: "42.8571",
            lineTotal: "4285.71",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          {
            id: "item-2",
            purchaseInvoiceId: "",
            variantId: variantId2,
            quantity: 100,
            unitCost: "30.00",
            allocatedFreight: "214.29",
            landedUnitCost: "32.1429",
            lineTotal: "3214.29",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      }),
    ).toThrow("Freight allocation mismatch");
  });

  it("should associate journal entry ID when GL posting completes", () => {
    const invoice = buildSampleInvoice();
    const journalId = "55555555-5555-4555-8555-555555555555";

    invoice.setJournalEntryId(journalId);
    expect(invoice.journalEntryId).toBe(journalId);
  });
});
