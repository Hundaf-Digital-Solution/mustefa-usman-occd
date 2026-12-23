import { describe, it, expect } from "vitest";
import { PurchaseOrder } from "../src/modules/procurement/domain/purchase-order.entity.js";
import { PURCHASE_ORDER_STATUS } from "@occd/config";

describe("Milestone 7: Purchase Order Domain Entity & Lifecycle", () => {
  const branchId = "11111111-1111-1111-1111-111111111111";
  const supplierId = "22222222-2222-2222-2222-222222222222";
  const variantId1 = "33333333-3333-3333-3333-333333333333";
  const variantId2 = "44444444-4444-4444-4444-444444444444";

  const buildSamplePo = () =>
    PurchaseOrder.create({
      poNumber: "PO-ADDIS-00001",
      branchId,
      supplierId,
      orderDate: "2026-09-13",
      expectedDeliveryDate: "2026-09-20",
      notes: "Stock replenishment",
      items: [
        {
          id: "item-1",
          purchaseOrderId: "",
          variantId: variantId1,
          quantityOrdered: 100,
          quantityReceived: 0,
          unitCost: "40.00",
          subtotal: "4000.00",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: "item-2",
          purchaseOrderId: "",
          variantId: variantId2,
          quantityOrdered: 50,
          quantityReceived: 0,
          unitCost: "60.00",
          subtotal: "3000.00",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

  describe("1. Creation & Totals Aggregation", () => {
    it("should instantiate a PO with aggregate totalQuantity and totalAmount", () => {
      const po = buildSamplePo();

      expect(po.id).toBeDefined();
      expect(po.poNumber).toBe("PO-ADDIS-00001");
      expect(po.status).toBe(PURCHASE_ORDER_STATUS.DRAFT);
      expect(po.totalQuantity).toBe(150);
      expect(po.totalAmount).toBe("7000.00");
      expect(po.items).toHaveLength(2);
      expect(po.items[0]!.subtotal).toBe("4000.00");
      expect(po.items[1]!.subtotal).toBe("3000.00");
    });

    it("should reject a purchase order without items", () => {
      expect(() =>
        PurchaseOrder.create({
          poNumber: "PO-FAIL-001",
          branchId,
          supplierId,
          orderDate: "2026-09-13",
          items: [],
        }),
      ).toThrow("Purchase order must contain at least one line item");
    });

    it("should reject line item with non-positive quantity or unitCost", () => {
      expect(() =>
        PurchaseOrder.create({
          poNumber: "PO-FAIL-002",
          branchId,
          supplierId,
          orderDate: "2026-09-13",
          items: [
            {
              id: "item-bad",
              purchaseOrderId: "",
              variantId: variantId1,
              quantityOrdered: 0,
              quantityReceived: 0,
              unitCost: "40.00",
              subtotal: "0.00",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ],
        }),
      ).toThrow("Ordered quantity must be greater than zero");

      expect(() =>
        PurchaseOrder.create({
          poNumber: "PO-FAIL-003",
          branchId,
          supplierId,
          orderDate: "2026-09-13",
          items: [
            {
              id: "item-bad",
              purchaseOrderId: "",
              variantId: variantId1,
              quantityOrdered: 10,
              quantityReceived: 0,
              unitCost: "0.00",
              subtotal: "0.00",
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ],
        }),
      ).toThrow("Unit cost must be greater than zero");
    });
  });

  describe("2. Lifecycle State Transitions", () => {
    it("should submit a draft purchase order", () => {
      const po = buildSamplePo();
      expect(po.status).toBe(PURCHASE_ORDER_STATUS.DRAFT);

      po.submit();
      expect(po.status).toBe(PURCHASE_ORDER_STATUS.SUBMITTED);
    });

    it("should approve a submitted or draft purchase order", () => {
      const po = buildSamplePo();
      const approverId = "55555555-5555-5555-5555-555555555555";

      po.approve(approverId);
      expect(po.status).toBe(PURCHASE_ORDER_STATUS.APPROVED);
      expect(po.approvedByUserId).toBe(approverId);
      expect(po.approvedAt).toBeDefined();
    });

    it("should track partial receipts and transition status to PARTIALLY_RECEIVED", () => {
      const po = buildSamplePo();
      po.approve("approver-1");

      po.recordReceipt(variantId1, 60); // 60 out of 100
      expect(po.status).toBe(PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED);
      expect(po.items[0]!.quantityReceived).toBe(60);
    });

    it("should transition status to FULLY_RECEIVED once all lines are received", () => {
      const po = buildSamplePo();
      po.approve("approver-1");

      po.recordReceipt(variantId1, 100);
      expect(po.status).toBe(PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED);

      po.recordReceipt(variantId2, 50);
      expect(po.status).toBe(PURCHASE_ORDER_STATUS.FULLY_RECEIVED);
      expect(po.items[0]!.quantityReceived).toBe(100);
      expect(po.items[1]!.quantityReceived).toBe(50);
    });

    it("should cancel unreceived PO and disallow cancelling received PO", () => {
      const po = buildSamplePo();
      po.cancel("Vendor out of stock");
      expect(po.status).toBe(PURCHASE_ORDER_STATUS.CANCELLED);
      expect(po.notes).toContain("Vendor out of stock");

      const activePo = buildSamplePo();
      activePo.approve("approver-1");
      activePo.recordReceipt(variantId1, 20);

      expect(() => activePo.cancel("Late cancel")).toThrow(
        "Cannot cancel purchase order with received goods",
      );
    });
  });
});
