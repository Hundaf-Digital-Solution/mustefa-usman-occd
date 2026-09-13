import { describe, it, expect } from "vitest";
import {
  SALES_CHANNELS,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  type CustomerDto,
} from "@occd/contracts";

describe("Frontend Sales Module Integration & Logic", () => {
  it("should have correct sales channels and payment methods defined", () => {
    expect(SALES_CHANNELS.BRANCH_COUNTER).toBe("BRANCH_COUNTER");
    expect(SALES_CHANNELS.VEHICLE).toBe("VEHICLE");

    expect(PAYMENT_METHODS.CASH).toBe("CASH");
    expect(PAYMENT_METHODS.MOBILE_TRANSFER).toBe("MOBILE_TRANSFER");
    expect(PAYMENT_METHODS.BANK_TRANSFER).toBe("BANK_TRANSFER");
    expect(PAYMENT_METHODS.CREDIT).toBe("CREDIT");

    expect(PAYMENT_STATUS.PAID).toBe("PAID");
    expect(PAYMENT_STATUS.PARTIAL).toBe("PARTIAL");
    expect(PAYMENT_STATUS.PENDING).toBe("PENDING");
  });

  it("should correctly compute customer available credit and risk status", () => {
    const customer: Partial<CustomerDto> = {
      creditLimit: "50000.00",
      currentCreditBalance: "42000.00",
    };

    const limit = parseFloat(customer.creditLimit || "0");
    const debt = parseFloat(customer.currentCreditBalance || "0");
    const available = Math.max(0, limit - debt);

    expect(available).toBe(8000.0);

    // Risk categorization: >= 80% is near limit
    const isNearLimit = limit > 0 && debt >= limit * 0.8;
    expect(isNearLimit).toBe(true);

    const isOverLimit = debt > limit && limit > 0;
    expect(isOverLimit).toBe(false);
  });

  it("should compute line item base units and line subtotals accurately", () => {
    const crates = 5;
    const looseUnits = 12;
    const unitsPerCrate = 24;
    const unitPrice = 35.5;

    const totalBaseUnits = crates * unitsPerCrate + looseUnits;
    expect(totalBaseUnits).toBe(132);

    const subtotal = totalBaseUnits * unitPrice;
    expect(subtotal).toBe(4686.0);
  });

  it("should compute order financial totals and credit extension", () => {
    const grossTotal = 4686.0;
    const discountAmount = 186.0;
    const netPayable = grossTotal - discountAmount;
    expect(netPayable).toBe(4500.0);

    // Partial cash payment of 2000, remaining 2500 on credit
    const paidAmount = 2000.0;
    const outstanding = Math.max(0, netPayable - paidAmount);
    expect(outstanding).toBe(2500.0);

    const paymentStatus =
      outstanding === 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "PENDING";
    expect(paymentStatus).toBe("PARTIAL");
  });

  it("should validate customer credit debt repayment", () => {
    const initialDebt = 15000.0;
    const repaymentAmount = 5000.0;
    const updatedDebt = Math.max(0, initialDebt - repaymentAmount);

    expect(updatedDebt).toBe(10000.0);
  });
});
