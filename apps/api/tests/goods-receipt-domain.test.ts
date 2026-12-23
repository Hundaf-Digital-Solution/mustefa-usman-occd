import { describe, it, expect } from "vitest";
import { GoodsReceipt } from "../src/modules/procurement/domain/goods-receipt.entity.js";
import { GOODS_RECEIPT_STATUS } from "@occd/config";

describe("Milestone 7: Goods Receipt Domain Entity & Validation", () => {
  const branchId = "11111111-1111-1111-1111-111111111111";
  const supplierId = "22222222-2222-2222-2222-222222222222";
  const poId = "33333333-3333-3333-3333-333333333333";
  const variantId = "44444444-4444-4444-4444-444444444444";

  it("should instantiate a valid goods receipt entity", () => {
    const grn = GoodsReceipt.create({
      grnNumber: "GRN-ADDIS-00001",
      purchaseOrderId: poId,
      supplierId,
      branchId,
      supplierDeliveryNote: "DN-8877",
      receivedDate: "2026-09-14",
      items: [
        {
          id: "grn-item-1",
          goodsReceiptId: "",
          variantId,
          quantityAccepted: 498,
          quantityRejected: 2,
          unitCost: "40.00",
          batchNumber: "BGI-2026-B1",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    expect(grn.id).toBeDefined();
    expect(grn.grnNumber).toBe("GRN-ADDIS-00001");
    expect(grn.status).toBe(GOODS_RECEIPT_STATUS.RECEIVED);
    expect(grn.items).toHaveLength(1);
    expect(grn.items[0]!.quantityAccepted).toBe(498);
    expect(grn.items[0]!.quantityRejected).toBe(2);
  });

  it("should reject receipt if all items have 0 accepted quantity", () => {
    expect(() =>
      GoodsReceipt.create({
        grnNumber: "GRN-FAIL-01",
        purchaseOrderId: poId,
        supplierId,
        branchId,
        receivedDate: "2026-09-14",
        items: [
          {
            id: "grn-item-0",
            goodsReceiptId: "",
            variantId,
            quantityAccepted: 0,
            quantityRejected: 5,
            unitCost: "40.00",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      }),
    ).toThrow("Goods receipt must have at least one accepted item");
  });

  it("should reject items with negative quantities", () => {
    expect(() =>
      GoodsReceipt.create({
        grnNumber: "GRN-FAIL-02",
        purchaseOrderId: poId,
        supplierId,
        branchId,
        receivedDate: "2026-09-14",
        items: [
          {
            id: "grn-item-neg",
            goodsReceiptId: "",
            variantId,
            quantityAccepted: -10,
            quantityRejected: 0,
            unitCost: "40.00",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      }),
    ).toThrow("Accepted quantity cannot be negative");
  });

  it("should allow cancelling a received GRN", () => {
    const grn = GoodsReceipt.create({
      grnNumber: "GRN-ADDIS-00002",
      purchaseOrderId: poId,
      supplierId,
      branchId,
      receivedDate: "2026-09-14",
      items: [
        {
          id: "grn-item-1",
          goodsReceiptId: "",
          variantId,
          quantityAccepted: 100,
          quantityRejected: 0,
          unitCost: "40.00",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    expect(grn.status).toBe(GOODS_RECEIPT_STATUS.RECEIVED);
    grn.cancel("Duplicate receipt entered in error");
    expect(grn.status).toBe(GOODS_RECEIPT_STATUS.CANCELLED);
  });
});
