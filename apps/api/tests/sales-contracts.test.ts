import { describe, it, expect } from "vitest";
import {
  CreateCustomerInputSchema,
  ListCustomersQuerySchema,
  CreateRouteSaleInputSchema,
  CreateCounterSaleInputSchema,
  SaleItemInputSchema,
  CreatePaymentInputSchema,
  ListPaymentsQuerySchema,
  PAYMENT_METHODS,
} from "@occd/contracts";

describe("Milestone 5: Shared Contracts & Validation Schemas", () => {
  describe("Customer Schemas", () => {
    it("should accept valid customer creation input with default credit limit", () => {
      const input = {
        branchId: "11111111-1111-4111-8111-111111111111",
        name: "Abdi Mohammed Kiosk",
        phone: "+251911223344",
        businessName: "Abdi Grocery",
        address: "Bale Robe Market Street",
      };

      const parsed = CreateCustomerInputSchema.parse(input);
      expect(parsed.name).toBe("Abdi Mohammed Kiosk");
      expect(parsed.creditLimit).toBe("0.00");
      expect(parsed.isActive).toBe(true);
    });

    it("should accept valid customer creation with custom credit limit", () => {
      const input = {
        branchId: "11111111-1111-4111-8111-111111111111",
        name: "Bale Robe Grand Hotel",
        phone: "+251922334455",
        creditLimit: "50000.00",
      };

      const parsed = CreateCustomerInputSchema.parse(input);
      expect(parsed.creditLimit).toBe("50000.00");
    });

    it("should reject customer creation with invalid UUID or short name", () => {
      expect(() =>
        CreateCustomerInputSchema.parse({
          branchId: "not-a-uuid",
          name: "A",
          phone: "12345",
        }),
      ).toThrow();
    });

    it("should parse list customers query with boolean preprocessing", () => {
      const query = {
        page: "1",
        limit: "25",
        isActive: "true",
        hasCreditBalance: "false",
      };

      const parsed = ListCustomersQuerySchema.parse(query);
      expect(parsed.page).toBe(1);
      expect(parsed.limit).toBe(25);
      expect(parsed.isActive).toBe(true);
      expect(parsed.hasCreditBalance).toBe(false);
    });
  });

  describe("Sale Schemas", () => {
    it("should validate sale line item input", () => {
      const item = {
        variantId: "22222222-2222-4222-8222-222222222222",
        quantity: 24, // 1 crate = 24 bottles
        unitPrice: "35.50",
      };

      const parsed = SaleItemInputSchema.parse(item);
      expect(parsed.quantity).toBe(24);
      expect(parsed.unitPrice).toBe("35.50");
    });

    it("should reject non-integer or non-positive quantity", () => {
      expect(() =>
        SaleItemInputSchema.parse({
          variantId: "22222222-2222-4222-8222-222222222222",
          quantity: 0,
        }),
      ).toThrow();

      expect(() =>
        SaleItemInputSchema.parse({
          variantId: "22222222-2222-4222-8222-222222222222",
          quantity: 2.5,
        }),
      ).toThrow();
    });

    it("should validate create route sale input", () => {
      const input = {
        customerId: "33333333-3333-4333-8333-333333333333",
        items: [
          {
            variantId: "22222222-2222-4222-8222-222222222222",
            quantity: 48,
          },
        ],
        paidAmount: "1000.00",
        paymentMethod: PAYMENT_METHODS.CASH,
      };

      const parsed = CreateRouteSaleInputSchema.parse(input);
      expect(parsed.items).toHaveLength(1);
      expect(parsed.paidAmount).toBe("1000.00");
      expect(parsed.discountAmount).toBe("0.00");
    });

    it("should validate create counter sale input", () => {
      const input = {
        branchId: "11111111-1111-4111-8111-111111111111",
        customerId: "33333333-3333-4333-8333-333333333333",
        items: [
          {
            variantId: "22222222-2222-4222-8222-222222222222",
            quantity: 120,
          },
        ],
        paidAmount: "4500.00",
        paymentMethod: PAYMENT_METHODS.MOBILE_TRANSFER,
        transactionReference: "TXN-TB-987654",
      };

      const parsed = CreateCounterSaleInputSchema.parse(input);
      expect(parsed.items).toHaveLength(1);
      expect(parsed.paidAmount).toBe("4500.00");
      expect(parsed.paymentMethod).toBe("MOBILE_TRANSFER");
    });

    it("should reject empty items array for sale", () => {
      expect(() =>
        CreateRouteSaleInputSchema.parse({
          customerId: "33333333-3333-4333-8333-333333333333",
          items: [],
        }),
      ).toThrow();
    });
  });

  describe("Payment Schemas", () => {
    it("should validate valid payment receipt input", () => {
      const input = {
        customerId: "33333333-3333-4333-8333-333333333333",
        amount: "2500.00",
        paymentMethod: PAYMENT_METHODS.BANK_TRANSFER,
        transactionReference: "CBE-REF-112233",
        notes: "Partial debt settlement for August orders",
      };

      const parsed = CreatePaymentInputSchema.parse(input);
      expect(parsed.amount).toBe("2500.00");
      expect(parsed.paymentMethod).toBe("BANK_TRANSFER");
    });

    it("should reject non-positive payment amount", () => {
      expect(() =>
        CreatePaymentInputSchema.parse({
          customerId: "33333333-3333-4333-8333-333333333333",
          amount: "0.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        }),
      ).toThrow();
    });

    it("should parse list payments query", () => {
      const query = {
        page: "1",
        limit: "10",
        paymentMethod: PAYMENT_METHODS.CASH,
      };

      const parsed = ListPaymentsQuerySchema.parse(query);
      expect(parsed.page).toBe(1);
      expect(parsed.limit).toBe(10);
      expect(parsed.paymentMethod).toBe("CASH");
    });
  });
});
