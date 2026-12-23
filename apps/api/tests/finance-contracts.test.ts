import { describe, it, expect } from "vitest";
import {
  Money,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_SOURCE_MODULES,
  FISCAL_CALENDAR_TYPES,
  FINANCIAL_ACCOUNT_TYPES,
  CreateAccountInputSchema,
  CreateFiscalYearInputSchema,
  CreateJournalEntryInputSchema,
  CreateFinancialAccountInputSchema,
  AllocatePaymentInputSchema,
  CreateExpenseInputSchema,
  CreateTransferInputSchema,
  SubmitReconciliationInputSchema,
} from "@occd/contracts";

describe("Milestone 6: Finance Shared Contracts & Money Value Object", () => {
  describe("1. Money Value Object", () => {
    it("should initialize correctly from decimal numbers, strings, and minor units", () => {
      const m1 = Money.fromDecimal(125.5);
      const m2 = Money.fromDecimal("125.50");
      const m3 = Money.fromMinorUnits(12550n);

      expect(m1.toFixed(2)).toBe("125.50");
      expect(m2.toFixed(2)).toBe("125.50");
      expect(m3.toFixed(2)).toBe("125.50");
      expect(m1.toMinorUnits()).toBe(12550n);
      expect(m1.equals(m2)).toBe(true);
      expect(m2.equals(m3)).toBe(true);
    });

    it("should handle zero money correctly", () => {
      const zero = Money.zero();
      expect(zero.toFixed(2)).toBe("0.00");
      expect(zero.isZero()).toBe(true);
      expect(zero.isPositive()).toBe(false);
      expect(zero.isNegative()).toBe(false);
    });

    it("should perform exact addition and subtraction without floating-point errors", () => {
      const a = Money.fromDecimal("0.10");
      const b = Money.fromDecimal("0.20");
      const sum = a.add(b);

      // In floating-point math, 0.1 + 0.2 = 0.30000000000000004
      expect(sum.toFixed(2)).toBe("0.30");
      expect(sum.toMinorUnits()).toBe(30n);

      const diff = sum.subtract(a);
      expect(diff.toFixed(2)).toBe("0.20");
      expect(diff.equals(b)).toBe(true);
    });

    it("should handle negative money values correctly", () => {
      const pos = Money.fromDecimal("50.00");
      const neg = Money.fromDecimal("-50.00");

      expect(neg.isNegative()).toBe(true);
      expect(neg.isPositive()).toBe(false);
      expect(neg.toFixed(2)).toBe("-50.00");

      const sum = pos.add(neg);
      expect(sum.isZero()).toBe(true);
    });

    it("should implement Banker's rounding (Half to Even) on multiplication", () => {
      // 12.5 cents * 1 = 12.5 -> Even integer is 12 (rounds down)
      const m1 = Money.fromMinorUnits(25n); // 0.25 ETB
      const half1 = m1.multiply(0.5); // 0.125 ETB = 12.5 cents -> rounds to 12 cents
      expect(half1.toMinorUnits()).toBe(12n);
      expect(half1.toFixed(2)).toBe("0.12");

      // 37.5 cents -> Odd integer 37, so half-to-even rounds to 38 cents
      const m2 = Money.fromMinorUnits(75n); // 0.75 ETB
      const half2 = m2.multiply(0.5); // 0.375 ETB = 37.5 cents -> rounds to 38 cents
      expect(half2.toMinorUnits()).toBe(38n);
      expect(half2.toFixed(2)).toBe("0.38");
    });

    it("should allocate amounts across proportional ratios without losing cents (Hamilton method)", () => {
      // 10.00 ETB distributed into 3 equal parts: 3.33, 3.33, 3.33 -> 9.99 (leaves 1 cent)
      const ten = Money.fromDecimal("10.00");
      const parts = ten.allocate([1, 1, 1]);

      expect(parts.length).toBe(3);
      const sum = parts.reduce((acc, p) => acc.add(p), Money.zero());
      expect(sum.equals(ten)).toBe(true);

      const formatted = parts.map((p) => p.toFixed(2));
      // First part gets the extra cent: 3.34, 3.33, 3.33
      expect(formatted).toEqual(["3.34", "3.33", "3.33"]);
    });

    it("should support comparison operators correctly", () => {
      const low = Money.fromDecimal("10.00");
      const high = Money.fromDecimal("20.00");
      const equalLow = Money.fromDecimal("10.00");

      expect(low.lessThan(high)).toBe(true);
      expect(high.greaterThan(low)).toBe(true);
      expect(low.lessThanOrEqual(equalLow)).toBe(true);
      expect(low.greaterThanOrEqual(equalLow)).toBe(true);
      expect(low.equals(equalLow)).toBe(true);
      expect(low.equals(high)).toBe(false);
    });

    it("should reject invalid decimal strings and non-integer minor units", () => {
      expect(() => Money.fromDecimal("invalid")).toThrow();
      expect(() => Money.fromDecimal("12.345")).not.toThrow(); // Parses with banker's rounding
      expect(() => Money.fromMinorUnits(12.5)).toThrow(); // Float not allowed as minor units
    });
  });

  describe("2. Chart of Accounts Contracts", () => {
    it("should validate valid account creation input", () => {
      const input = {
        code: "1010",
        name: "Cash on Hand - Depot Safe",
        category: ACCOUNT_CATEGORIES.ASSET,
        normalBalance: NORMAL_BALANCES.DEBIT,
        description: "Branch depot physical cash drawer",
      };

      const parsed = CreateAccountInputSchema.parse(input);
      expect(parsed.code).toBe("1010");
      expect(parsed.category).toBe(ACCOUNT_CATEGORIES.ASSET);
      expect(parsed.isActive).toBe(true);
    });

    it("should reject invalid account code format", () => {
      expect(() =>
        CreateAccountInputSchema.parse({
          code: "ABC",
          name: "Invalid Code",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        }),
      ).toThrow();
    });
  });

  describe("3. Fiscal Year & Accounting Period Contracts", () => {
    it("should validate valid fiscal year creation input", () => {
      const input = {
        name: "FY 2026",
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        numberOfPeriods: 12,
      };

      const parsed = CreateFiscalYearInputSchema.parse(input);
      expect(parsed.name).toBe("FY 2026");
      expect(parsed.calendarType).toBe("GREGORIAN");
      expect(parsed.numberOfPeriods).toBe(12);
    });

    it("should reject invalid date formats", () => {
      expect(() =>
        CreateFiscalYearInputSchema.parse({
          name: "FY 2026",
          calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
          startDate: "01-01-2026", // Invalid format
          endDate: "2026-12-31",
        }),
      ).toThrow();
    });
  });

  describe("4. General Ledger & Journal Entry Contracts", () => {
    it("should validate valid journal entry input with 2 balanced lines", () => {
      const input = {
        entryDate: "2026-09-12",
        branchId: "11111111-1111-4111-8111-111111111111",
        sourceModule: JOURNAL_SOURCE_MODULES.SALES,
        sourceReference: "SAL-BALE-0001",
        narration: "Counter sale cash collection",
        lines: [
          {
            accountId: "22222222-2222-4222-8222-222222222222",
            debitAmount: "1500.00",
            creditAmount: "0.00",
            memo: "Cash on Hand debit",
          },
          {
            accountId: "33333333-3333-4333-8333-333333333333",
            debitAmount: "0.00",
            creditAmount: "1500.00",
            memo: "Beverage Sales Revenue credit",
          },
        ],
      };

      const parsed = CreateJournalEntryInputSchema.parse(input);
      expect(parsed.lines.length).toBe(2);
      expect(parsed.lines[0]?.debitAmount).toBe("1500.00");
      expect(parsed.lines[1]?.creditAmount).toBe("1500.00");
    });

    it("should reject journal entries with fewer than 2 lines", () => {
      expect(() =>
        CreateJournalEntryInputSchema.parse({
          entryDate: "2026-09-12",
          sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
          sourceReference: "ADJ-001",
          narration: "Incomplete single-line entry",
          lines: [
            {
              accountId: "22222222-2222-4222-8222-222222222222",
              debitAmount: "500.00",
              creditAmount: "0.00",
            },
          ],
        }),
      ).toThrow();
    });
  });

  describe("5. Financial Accounts Contracts", () => {
    it("should accept valid financial account creation", () => {
      const input = {
        branchId: "11111111-1111-4111-8111-111111111111",
        accountType: FINANCIAL_ACCOUNT_TYPES.BANK_ACCOUNT,
        name: "Commercial Bank of Ethiopia - Operating",
        institutionName: "Commercial Bank of Ethiopia",
        accountIdentifier: "1000123456789",
        glAccountId: "44444444-4444-4444-8444-444444444444",
        isCentral: false,
      };

      const parsed = CreateFinancialAccountInputSchema.parse(input);
      expect(parsed.accountType).toBe("BANK_ACCOUNT");
      expect(parsed.name).toBe("Commercial Bank of Ethiopia - Operating");
    });
  });

  describe("6. Accounts Receivable & Payment Allocation Contracts", () => {
    it("should validate payment allocation across invoices", () => {
      const input = {
        paymentId: "55555555-5555-4555-8555-555555555555",
        allocations: [
          {
            saleId: "66666666-6666-4666-8666-666666666666",
            amount: "3000.00",
          },
          {
            saleId: "77777777-7777-4777-8777-777777777777",
            amount: "2000.00",
          },
        ],
      };

      const parsed = AllocatePaymentInputSchema.parse(input);
      expect(parsed.allocations.length).toBe(2);
      expect(parsed.allocations[0]?.amount).toBe("3000.00");
    });

    it("should reject non-positive allocation amounts", () => {
      expect(() =>
        AllocatePaymentInputSchema.parse({
          paymentId: "55555555-5555-4555-8555-555555555555",
          allocations: [
            {
              saleId: "66666666-6666-4666-8666-666666666666",
              amount: "0.00", // Invalid: must be positive
            },
          ],
        }),
      ).toThrow();
    });
  });

  describe("7. Operating Expenses Contracts", () => {
    it("should validate valid expense voucher input", () => {
      const input = {
        branchId: "11111111-1111-4111-8111-111111111111",
        categoryAccountId: "88888888-8888-4888-8888-888888888888",
        financialAccountId: "99999999-9999-4999-8999-999999999999",
        amount: "850.50",
        payee: "Total Fuel Station Bale Robe",
        description: "Delivery truck fuel replenishment",
        receiptReference: "REC-98765",
      };

      const parsed = CreateExpenseInputSchema.parse(input);
      expect(parsed.amount).toBe("850.50");
      expect(parsed.payee).toBe("Total Fuel Station Bale Robe");
    });
  });

  describe("8. Financial Transfers Contracts", () => {
    it("should validate valid inter-account transfer input", () => {
      const input = {
        sourceAccountId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        destinationAccountId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        amount: "50000.00",
        transferDate: "2026-09-12",
        referenceNumber: "CBE-DEP-12345",
        narration: "Cash safe deposit to CBE bank account",
      };

      const parsed = CreateTransferInputSchema.parse(input);
      expect(parsed.amount).toBe("50000.00");
      expect(parsed.referenceNumber).toBe("CBE-DEP-12345");
    });
  });

  describe("9. Bank Statement Reconciliation Contracts", () => {
    it("should validate valid reconciliation submission", () => {
      const input = {
        financialAccountId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        periodId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        statementDate: "2026-09-12",
        statementEndingBalance: "150000.00",
        matchedTransactionIds: [
          "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
          "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        ],
      };

      const parsed = SubmitReconciliationInputSchema.parse(input);
      expect(parsed.statementEndingBalance).toBe("150000.00");
      expect(parsed.matchedTransactionIds.length).toBe(2);
    });
  });
});
