import { describe, it, expect } from "vitest";
import { Customer } from "../src/modules/sales/domain/customer.entity.js";
import { Sale } from "../src/modules/sales/domain/sale.entity.js";
import { SaleItem } from "../src/modules/sales/domain/sale-item.entity.js";
import { Payment } from "../src/modules/sales/domain/payment.entity.js";
import { PAYMENT_METHODS } from "@occd/config";

describe("Milestone 5: Sales Domain Layer & Invariants", () => {
  describe("Customer Entity", () => {
    it("should instantiate a valid customer with default zero balance", () => {
      const customer = Customer.create({
        branchId: "11111111-1111-4111-8111-111111111111",
        name: "Awash Grocery",
        phone: "+251911001122",
        businessName: "Awash Mini Market",
        address: "Bale Robe Kebele 02",
        creditLimit: "30000.00",
        isActive: true,
      });

      expect(customer.name).toBe("Awash Grocery");
      expect(customer.creditLimit).toBe("30000.00");
      expect(customer.currentCreditBalance).toBe("0.00");
      expect(customer.canExtendCredit(15000)).toBe(true);
      expect(customer.canExtendCredit(35000)).toBe(false);
    });

    it("should increase credit balance when extending credit within limit", () => {
      const customer = Customer.create({
        branchId: "11111111-1111-4111-8111-111111111111",
        name: "Awash Grocery",
        phone: "+251911001122",
        businessName: null,
        address: null,
        creditLimit: "20000.00",
        isActive: true,
      });

      customer.increaseCredit(8500.5);
      expect(customer.currentCreditBalance).toBe("8500.50");

      customer.increaseCredit(1500);
      expect(customer.currentCreditBalance).toBe("10000.50");
    });

    it("should throw error when credit increase exceeds credit limit", () => {
      const customer = Customer.create({
        branchId: "11111111-1111-4111-8111-111111111111",
        name: "Awash Grocery",
        phone: "+251911001122",
        businessName: null,
        address: null,
        creditLimit: "10000.00",
        isActive: true,
      });

      expect(() => customer.increaseCredit(10000.01)).toThrow(
        "Credit limit exceeded",
      );
    });

    it("should decrease credit balance upon payment settlement and reject over-decrease", () => {
      const customer = Customer.create({
        branchId: "11111111-1111-4111-8111-111111111111",
        name: "Awash Grocery",
        phone: "+251911001122",
        businessName: null,
        address: null,
        creditLimit: "20000.00",
        currentCreditBalance: "5000.00",
        isActive: true,
      });

      customer.decreaseCredit(2000);
      expect(customer.currentCreditBalance).toBe("3000.00");

      customer.decreaseCredit(3000);
      expect(customer.currentCreditBalance).toBe("0.00");

      // Over-decrease throws rather than silently clamping
      expect(() => customer.decreaseCredit(100)).toThrow(
        "exceeds outstanding debt",
      );
    });

    it("should correctly record payment with overpayment converted to advance", () => {
      const customer = Customer.create({
        branchId: "11111111-1111-4111-8111-111111111111",
        name: "Awash Grocery",
        phone: "+251911001122",
        businessName: null,
        address: null,
        creditLimit: "20000.00",
        currentCreditBalance: "3000.00",
        advanceBalance: "0.00",
        isActive: true,
      });

      const result = customer.recordPayment(5000);
      expect(result.allocatedToDebt).toBe(3000);
      expect(result.advanceCreated).toBe(2000);
      expect(customer.currentCreditBalance).toBe("0.00");
      expect(customer.advanceBalance).toBe("2000.00");
    });
  });

  describe("SaleItem Entity", () => {
    it("should correctly compute subtotal from quantity and unitPrice", () => {
      const item = SaleItem.create({
        saleId: "33333333-3333-4333-8333-333333333333",
        variantId: "22222222-2222-4222-8222-222222222222",
        quantity: 48,
        unitPrice: "40.00",
      });

      expect(item.quantity).toBe(48);
      expect(item.unitPrice).toBe("40.00");
      expect(item.subtotal).toBe("1920.00");
    });

    it("should reject non-positive integer quantity", () => {
      expect(() =>
        SaleItem.create({
          saleId: "33333333-3333-4333-8333-333333333333",
          variantId: "22222222-2222-4222-8222-222222222222",
          quantity: -5,
          unitPrice: "40.00",
        }),
      ).toThrow("SaleItem quantity must be a positive integer");
    });
  });

  describe("Sale Entity", () => {
    const defaultItem = {
      variantId: "22222222-2222-4222-8222-222222222222",
      quantity: 24,
      unitPrice: "50.00",
    };

    it("should create a vehicle route sale with valid vehicleId and driverId", () => {
      const sale = Sale.create({
        saleNumber: "SAL-BR01-00001",
        branchId: "11111111-1111-4111-8111-111111111111",
        channel: "VEHICLE",
        vehicleId: "44444444-4444-4444-8444-444444444444",
        driverId: "55555555-5555-4555-8555-555555555555",
        soldByUserId: "66666666-6666-4666-8666-666666666666",
        customerId: "77777777-7777-4777-8777-777777777777",
        discountAmount: "100.00",
        paidAmount: "500.00",
        notes: "Morning route delivery",
        items: [defaultItem], // 24 * 50 = 1200 total
      });

      expect(sale.totalAmount).toBe("1200.00");
      expect(sale.discountAmount).toBe("100.00");
      expect(sale.netAmount).toBe("1100.00");
      expect(sale.paidAmount).toBe("500.00");
      expect(sale.outstandingAmount).toBe("600.00");
      expect(sale.paymentStatus).toBe("PARTIAL");
    });

    it("should create a branch counter sale with PAID status on full payment", () => {
      const sale = Sale.create({
        saleNumber: "SAL-BR01-00002",
        branchId: "11111111-1111-4111-8111-111111111111",
        channel: "BRANCH_COUNTER",
        vehicleId: null,
        driverId: null,
        soldByUserId: "66666666-6666-4666-8666-666666666666",
        customerId: "77777777-7777-4777-8777-777777777777",
        discountAmount: "0.00",
        paidAmount: "1200.00",
        notes: "Depot walk-in cash purchase",
        items: [defaultItem],
      });

      expect(sale.totalAmount).toBe("1200.00");
      expect(sale.netAmount).toBe("1200.00");
      expect(sale.outstandingAmount).toBe("0.00");
      expect(sale.paymentStatus).toBe("PAID");
    });

    it("should set PENDING status if paidAmount is 0", () => {
      const sale = Sale.create({
        saleNumber: "SAL-BR01-00003",
        branchId: "11111111-1111-4111-8111-111111111111",
        channel: "BRANCH_COUNTER",
        vehicleId: null,
        driverId: null,
        soldByUserId: "66666666-6666-4666-8666-666666666666",
        customerId: "77777777-7777-4777-8777-777777777777",
        discountAmount: "0.00",
        paidAmount: "0.00",
        items: [defaultItem],
      });

      expect(sale.paymentStatus).toBe("PENDING");
      expect(sale.outstandingAmount).toBe("1200.00");
    });

    it("should reject vehicle route sale without vehicleId or driverId", () => {
      expect(() =>
        Sale.create({
          saleNumber: "SAL-BR01-00004",
          branchId: "11111111-1111-4111-8111-111111111111",
          channel: "VEHICLE",
          vehicleId: null,
          driverId: "55555555-5555-4555-8555-555555555555",
          soldByUserId: "66666666-6666-4666-8666-666666666666",
          customerId: "77777777-7777-4777-8777-777777777777",
          items: [defaultItem],
        }),
      ).toThrow("Vehicle ID is required for vehicle route sales");
    });

    it("should record further payments on an outstanding sale", () => {
      const sale = Sale.create({
        saleNumber: "SAL-BR01-00005",
        branchId: "11111111-1111-4111-8111-111111111111",
        channel: "BRANCH_COUNTER",
        vehicleId: null,
        driverId: null,
        soldByUserId: "66666666-6666-4666-8666-666666666666",
        customerId: "77777777-7777-4777-8777-777777777777",
        paidAmount: "400.00",
        items: [defaultItem], // 1200 total, 800 outstanding
      });

      expect(sale.paymentStatus).toBe("PARTIAL");
      expect(sale.outstandingAmount).toBe("800.00");

      sale.recordPayment(500);
      expect(sale.paidAmount).toBe("900.00");
      expect(sale.outstandingAmount).toBe("300.00");
      expect(sale.paymentStatus).toBe("PARTIAL");

      sale.recordPayment(300);
      expect(sale.paidAmount).toBe("1200.00");
      expect(sale.outstandingAmount).toBe("0.00");
      expect(sale.paymentStatus).toBe("PAID");
    });
  });

  describe("Payment Entity", () => {
    it("should instantiate a valid payment receipt", () => {
      const payment = Payment.create({
        paymentNumber: "PAY-BR01-00001",
        saleId: "88888888-8888-4888-8888-888888888888",
        customerId: "77777777-7777-4777-8777-777777777777",
        branchId: "11111111-1111-4111-8111-111111111111",
        receivedByUserId: "66666666-6666-4666-8666-666666666666",
        amount: "1500.00",
        paymentMethod: PAYMENT_METHODS.CASH,
        transactionReference: null,
        notes: "Direct counter receipt",
      });

      expect(payment.paymentNumber).toBe("PAY-BR01-00001");
      expect(payment.amount).toBe("1500.00");
      expect(payment.paymentMethod).toBe("CASH");
    });

    it("should reject payment with zero or negative amount", () => {
      expect(() =>
        Payment.create({
          paymentNumber: "PAY-BR01-00002",
          saleId: null,
          customerId: "77777777-7777-4777-8777-777777777777",
          branchId: "11111111-1111-4111-8111-111111111111",
          receivedByUserId: "66666666-6666-4666-8666-666666666666",
          amount: "0.00",
          paymentMethod: PAYMENT_METHODS.CASH,
          transactionReference: null,
          notes: null,
        }),
      ).toThrow("Payment amount must be greater than zero");
    });
  });
});
