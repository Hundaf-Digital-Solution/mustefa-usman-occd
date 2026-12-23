import { describe, it, expect } from "vitest";
import { Supplier } from "../src/modules/procurement/domain/supplier.entity.js";
import { Money } from "@occd/contracts";

describe("Milestone 7: Supplier Domain Entity & Subledger Unit Tests", () => {
  const validProps = {
    code: "SUP-BGI-01",
    name: "BGI Ethiopia Breweries",
    tradeName: "BGI",
    tin: "1234567890",
    contactPerson: "Dawit Alemu",
    phone: "+251911223344",
    email: "dawit@bgi.com",
    address: "Addis Ababa, Mexico Square",
    paymentTermsDays: 30,
    creditLimit: "500000.00",
    isActive: true,
  };

  describe("1. Instantiation & Validation", () => {
    it("should instantiate a valid Supplier entity with zero balances by default", () => {
      const supplier = Supplier.create(validProps);

      expect(supplier.id).toBeDefined();
      expect(supplier.code).toBe("SUP-BGI-01");
      expect(supplier.name).toBe("BGI Ethiopia Breweries");
      expect(supplier.currentPayableBalance).toBe("0.00");
      expect(supplier.advanceBalance).toBe("0.00");
      expect(supplier.paymentTermsDays).toBe(30);
      expect(supplier.isActive).toBe(true);
    });

    it("should reject invalid supplier code or name", () => {
      expect(() =>
        Supplier.create({
          ...validProps,
          code: "A", // too short (< 2)
        }),
      ).toThrow("Supplier code must be at least 2 characters");

      expect(() =>
        Supplier.create({
          ...validProps,
          name: " ", // empty
        }),
      ).toThrow("Supplier name must be at least 2 characters");
    });

    it("should reject phone number shorter than 6 characters", () => {
      expect(() =>
        Supplier.create({
          ...validProps,
          phone: "123",
        }),
      ).toThrow("Supplier phone must be at least 6 characters");
    });

    it("should reject negative credit limit or payment terms", () => {
      expect(() =>
        Supplier.create({
          ...validProps,
          creditLimit: "-100.00",
        }),
      ).toThrow("Credit limit cannot be negative");

      expect(() =>
        Supplier.create({
          ...validProps,
          paymentTermsDays: -5,
        }),
      ).toThrow("Payment terms days cannot be negative");
    });
  });

  describe("2. Accounts Payable Subledger Accounting", () => {
    it("should record new payable liabilities accurately", () => {
      const supplier = Supplier.create(validProps);
      expect(supplier.currentPayableBalance).toBe("0.00");

      supplier.recordPayable(Money.fromDecimal("150000.50"));
      expect(supplier.currentPayableBalance).toBe("150000.50");

      supplier.recordPayable(Money.fromDecimal("50000.25"));
      expect(supplier.currentPayableBalance).toBe("200000.75");
    });

    it("should reject non-positive payable amounts", () => {
      const supplier = Supplier.create(validProps);
      expect(() => supplier.recordPayable(Money.zero())).toThrow(
        "Payable amount must be positive",
      );
      expect(() => supplier.recordPayable(Money.fromDecimal("-50.00"))).toThrow(
        "Payable amount must be positive",
      );
    });

    it("should settle payable liabilities without rounding loss", () => {
      const supplier = Supplier.create({
        ...validProps,
        currentPayableBalance: "200000.75",
      });

      supplier.settlePayable(Money.fromDecimal("100000.25"));
      expect(supplier.currentPayableBalance).toBe("100000.50");

      supplier.settlePayable(Money.fromDecimal("100000.50"));
      expect(supplier.currentPayableBalance).toBe("0.00");
    });

    it("should prevent settling more than current payable balance", () => {
      const supplier = Supplier.create({
        ...validProps,
        currentPayableBalance: "5000.00",
      });

      expect(() =>
        supplier.settlePayable(Money.fromDecimal("5000.01")),
      ).toThrow(
        "Settlement amount (5000.01) cannot exceed current payable balance (5000.00)",
      );
    });
  });

  describe("3. Supplier Advances Subledger Accounting", () => {
    it("should record advance prepayments deposited to the supplier", () => {
      const supplier = Supplier.create(validProps);
      expect(supplier.advanceBalance).toBe("0.00");

      supplier.recordAdvance(Money.fromDecimal("75000.00"));
      expect(supplier.advanceBalance).toBe("75000.00");
    });

    it("should consume advances when applied against invoices", () => {
      const supplier = Supplier.create({
        ...validProps,
        advanceBalance: "75000.00",
      });

      supplier.consumeAdvance(Money.fromDecimal("25000.00"));
      expect(supplier.advanceBalance).toBe("50000.00");

      supplier.consumeAdvance(Money.fromDecimal("50000.00"));
      expect(supplier.advanceBalance).toBe("0.00");
    });

    it("should prevent consuming more than available advance balance", () => {
      const supplier = Supplier.create({
        ...validProps,
        advanceBalance: "10000.00",
      });

      expect(() =>
        supplier.consumeAdvance(Money.fromDecimal("10000.01")),
      ).toThrow(
        "Consumed amount (10000.01) cannot exceed advance balance (10000.00)",
      );
    });
  });

  describe("4. Status & Details Mutation", () => {
    it("should activate and deactivate suppliers", () => {
      const supplier = Supplier.create(validProps);
      expect(supplier.isActive).toBe(true);

      supplier.deactivate();
      expect(supplier.isActive).toBe(false);

      supplier.activate();
      expect(supplier.isActive).toBe(true);
    });

    it("should update supplier profile details", () => {
      const supplier = Supplier.create(validProps);
      supplier.updateDetails({
        name: "BGI Ethiopia PLC",
        paymentTermsDays: 45,
        creditLimit: "1200000.00",
      });

      expect(supplier.name).toBe("BGI Ethiopia PLC");
      expect(supplier.paymentTermsDays).toBe(45);
      expect(supplier.creditLimit).toBe("1200000.00");
    });
  });
});
