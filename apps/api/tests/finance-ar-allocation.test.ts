import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  customersTable,
  salesTable,
  paymentsTable,
  paymentAllocationsTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq, inArray } from "drizzle-orm";
import { SYSTEM_ROLES, SALES_CHANNELS, PAYMENT_METHODS } from "@occd/config";
import { Money } from "@occd/contracts";
import { PaymentAllocationEngine } from "../src/modules/finance/domain/payment-allocation-engine.js";
import { DrizzlePaymentAllocationRepository } from "../src/modules/finance/infrastructure/drizzle-payment-allocation.repository.js";
import { BusinessRuleError } from "../src/shared/errors/app-error.js";

describe("Milestone 6 Slice 6: AR Subledger & Payment Allocation Engine", () => {
  describe("PaymentAllocationEngine Unit Tests", () => {
    const sale1 = {
      saleId: "sale-001",
      saleNumber: "SAL-001",
      outstandingAmount: Money.fromDecimal("500.00"),
      createdAt: new Date("2026-01-01T10:00:00Z"),
    };

    const sale2 = {
      saleId: "sale-002",
      saleNumber: "SAL-002",
      outstandingAmount: Money.fromDecimal("800.00"),
      createdAt: new Date("2026-01-05T10:00:00Z"),
    };

    const sale3 = {
      saleId: "sale-003",
      saleNumber: "SAL-003",
      outstandingAmount: Money.fromDecimal("400.00"),
      createdAt: new Date("2026-01-10T10:00:00Z"),
    };

    it("Single Sale Mode: should settle partial payment and exact payment", () => {
      // Partial payment
      const partial = PaymentAllocationEngine.allocate({
        paymentAmount: Money.fromDecimal("300.00"),
        candidateSales: [sale1, sale2],
        singleSaleId: "sale-001",
      });

      expect(partial.totalAllocated.toFixed(2)).toBe("300.00");
      expect(partial.advanceAmount.isZero()).toBe(true);
      expect(partial.allocations).toHaveLength(1);
      expect(partial.allocations[0]!.allocatedAmount.toFixed(2)).toBe("300.00");
      expect(partial.allocations[0]!.remainingOutstanding.toFixed(2)).toBe(
        "200.00",
      );
      expect(partial.allocations[0]!.isFullyPaid).toBe(false);

      // Exact payment
      const exact = PaymentAllocationEngine.allocate({
        paymentAmount: Money.fromDecimal("500.00"),
        candidateSales: [sale1, sale2],
        singleSaleId: "sale-001",
      });
      expect(exact.allocations[0]!.remainingOutstanding.isZero()).toBe(true);
      expect(exact.allocations[0]!.isFullyPaid).toBe(true);
    });

    it("Single Sale Mode: should reject payment that exceeds specific sale balance", () => {
      expect(() =>
        PaymentAllocationEngine.allocate({
          paymentAmount: Money.fromDecimal("550.00"),
          candidateSales: [sale1],
          singleSaleId: "sale-001",
        }),
      ).toThrow(BusinessRuleError);
    });

    it("FIFO Mode: should automatically allocate payment across invoices oldest first", () => {
      // Total debt across 3 sales = 500 + 800 + 400 = 1700.00
      // Pay 1000.00:
      // Should fully settle sale1 (500), partially settle sale2 (500 of 800), and leave sale3 untouched
      const result = PaymentAllocationEngine.allocate({
        paymentAmount: Money.fromDecimal("1000.00"),
        candidateSales: [sale3, sale1, sale2], // deliberately unsorted input
      });

      expect(result.totalAllocated.toFixed(2)).toBe("1000.00");
      expect(result.advanceAmount.isZero()).toBe(true);
      expect(result.allocations).toHaveLength(2);

      // 1. First allocation: sale1 (oldest: Jan 1)
      expect(result.allocations[0]!.saleId).toBe("sale-001");
      expect(result.allocations[0]!.allocatedAmount.toFixed(2)).toBe("500.00");
      expect(result.allocations[0]!.remainingOutstanding.isZero()).toBe(true);
      expect(result.allocations[0]!.isFullyPaid).toBe(true);

      // 2. Second allocation: sale2 (Jan 5)
      expect(result.allocations[1]!.saleId).toBe("sale-002");
      expect(result.allocations[1]!.allocatedAmount.toFixed(2)).toBe("500.00");
      expect(result.allocations[1]!.remainingOutstanding.toFixed(2)).toBe(
        "300.00",
      );
      expect(result.allocations[1]!.isFullyPaid).toBe(false);
    });

    it("FIFO Mode: should allocate excess payment beyond all invoices to advance liability", () => {
      // Pay 2000.00 against 1700.00 total debt:
      // Fully settles all 3 sales (1700.00), remaining 300.00 becomes customer advance
      const result = PaymentAllocationEngine.allocate({
        paymentAmount: Money.fromDecimal("2000.00"),
        candidateSales: [sale1, sale2, sale3],
      });

      expect(result.totalAllocated.toFixed(2)).toBe("1700.00");
      expect(result.advanceAmount.toFixed(2)).toBe("300.00");
      expect(result.allocations).toHaveLength(3);
      expect(result.allocations.every((a) => a.isFullyPaid)).toBe(true);
    });

    it("Explicit Allocation Mode: should allocate exact specified amounts to selected invoices", () => {
      const result = PaymentAllocationEngine.allocate({
        paymentAmount: Money.fromDecimal("1000.00"),
        candidateSales: [sale1, sale2, sale3],
        explicitAllocations: [
          { saleId: "sale-001", amount: Money.fromDecimal("200.00") },
          { saleId: "sale-003", amount: Money.fromDecimal("400.00") },
        ],
      });

      expect(result.totalAllocated.toFixed(2)).toBe("600.00");
      expect(result.advanceAmount.toFixed(2)).toBe("400.00");
      expect(result.allocations).toHaveLength(2);
      expect(result.allocations[0]!.saleId).toBe("sale-001");
      expect(result.allocations[0]!.allocatedAmount.toFixed(2)).toBe("200.00");
      expect(result.allocations[1]!.saleId).toBe("sale-003");
      expect(result.allocations[1]!.allocatedAmount.toFixed(2)).toBe("400.00");
      expect(result.allocations[1]!.isFullyPaid).toBe(true);
    });
  });

  describe("Payment Allocation Persistence Integration Tests", () => {
    let isDbOnline = false;
    let testBranchId: string;
    let testUserId: string;
    let testCustomerId: string;
    let testSaleId1: string;
    let testSaleId2: string;
    let testPaymentId: string;

    let allocationRepo: DrizzlePaymentAllocationRepository;

    beforeAll(async () => {
      isDbOnline = await checkDatabaseConnection();
      if (!isDbOnline) {
        console.warn("PostgreSQL offline. Skipping integration tests.");
        return;
      }

      allocationRepo = new DrizzlePaymentAllocationRepository(db);

      const suffix = Date.now().toString().slice(-6);

      const [b] = await db
        .insert(branchesTable)
        .values({
          code: `PA${suffix.slice(-2)}`,
          name: `Alloc Branch ${suffix}`,
          region: "Oromia",
          zone: "Bale",
          address: "Alloc Street",
        })
        .returning();
      testBranchId = b!.id;

      const [u] = await db
        .insert(usersTable)
        .values({
          branchId: testBranchId,
          username: `pa_usr_${suffix}`,
          passwordHash: "hash123",
          fullName: "Alloc Officer",
          role: SYSTEM_ROLES.FINANCE,
        })
        .returning();
      testUserId = u!.id;

      const [cust] = await db
        .insert(customersTable)
        .values({
          branchId: testBranchId,
          name: "Alloc Test Customer",
          phone: "+251911777666",
        })
        .returning();
      testCustomerId = cust!.id;

      const [s1] = await db
        .insert(salesTable)
        .values({
          saleNumber: `SAL-AL1-${suffix}`,
          branchId: testBranchId,
          channel: SALES_CHANNELS.BRANCH_COUNTER,
          soldByUserId: testUserId,
          customerId: testCustomerId,
          totalAmount: "1000.00",
          netAmount: "1000.00",
          outstandingAmount: "1000.00",
        })
        .returning();
      testSaleId1 = s1!.id;

      const [s2] = await db
        .insert(salesTable)
        .values({
          saleNumber: `SAL-AL2-${suffix}`,
          branchId: testBranchId,
          channel: SALES_CHANNELS.BRANCH_COUNTER,
          soldByUserId: testUserId,
          customerId: testCustomerId,
          totalAmount: "1500.00",
          netAmount: "1500.00",
          outstandingAmount: "1500.00",
        })
        .returning();
      testSaleId2 = s2!.id;

      const [p] = await db
        .insert(paymentsTable)
        .values({
          paymentNumber: `PAY-AL-${suffix}`,
          branchId: testBranchId,
          customerId: testCustomerId,
          receivedByUserId: testUserId,
          amount: "2000.00",
          paymentMethod: PAYMENT_METHODS.CASH,
        })
        .returning();
      testPaymentId = p!.id;
    });

    afterAll(async () => {
      if (!isDbOnline) return;

      try {
        if (testPaymentId) {
          await db
            .delete(paymentAllocationsTable)
            .where(eq(paymentAllocationsTable.paymentId, testPaymentId));
          await db
            .delete(paymentsTable)
            .where(eq(paymentsTable.id, testPaymentId));
        }

        const saleIds = [testSaleId1, testSaleId2].filter(Boolean);
        if (saleIds.length > 0) {
          await db.delete(salesTable).where(inArray(salesTable.id, saleIds));
        }

        if (testCustomerId) {
          await db
            .delete(customersTable)
            .where(eq(customersTable.id, testCustomerId));
        }
        if (testUserId) {
          await db.delete(usersTable).where(eq(usersTable.id, testUserId));
        }
        if (testBranchId) {
          await db
            .delete(branchesTable)
            .where(eq(branchesTable.id, testBranchId));
        }
      } catch (err) {
        console.error("Cleanup error in Payment Allocation tests:", err);
      }
    });

    it("should persist payment allocations and retrieve by paymentId and saleId", async () => {
      if (!isDbOnline) return;

      await allocationRepo.saveAllocations([
        {
          paymentId: testPaymentId,
          saleId: testSaleId1,
          allocatedAmount: "1000.00",
        },
        {
          paymentId: testPaymentId,
          saleId: testSaleId2,
          allocatedAmount: "800.00",
        },
      ]);

      const byPayment = await allocationRepo.findByPaymentId(testPaymentId);
      expect(byPayment).toHaveLength(2);
      expect(byPayment[0]!.allocatedAmount).toBe("1000.00");
      expect(byPayment[1]!.allocatedAmount).toBe("800.00");
      expect(byPayment[0]!.saleNumber).toBeDefined();

      const bySale1 = await allocationRepo.findBySaleId(testSaleId1);
      expect(bySale1).toHaveLength(1);
      expect(bySale1[0]!.allocatedAmount).toBe("1000.00");
      expect(bySale1[0]!.paymentNumber).toBeDefined();
    });
  });
});
