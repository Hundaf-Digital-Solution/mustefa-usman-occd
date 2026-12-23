import { describe, it, expect } from "vitest";
import { Account } from "../src/modules/finance/domain/account.entity.js";
import {
  JournalEntry,
  JournalLine,
} from "../src/modules/finance/domain/journal-entry.entity.js";
import {
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_SOURCE_MODULES,
} from "@occd/config";
import { Money } from "@occd/contracts";

describe("Milestone 6 Slice 3: Finance Domain Entities & Invariants", () => {
  describe("Account Entity", () => {
    it("should instantiate a valid Account entity", () => {
      const account = Account.create({
        code: "1010",
        name: "Cash on Hand - Depot Safe",
        category: ACCOUNT_CATEGORIES.ASSET,
        normalBalance: NORMAL_BALANCES.DEBIT,
        description: "Branch depot cash safe",
      });

      expect(account.code).toBe("1010");
      expect(account.category).toBe(ACCOUNT_CATEGORIES.ASSET);
      expect(account.normalBalance).toBe(NORMAL_BALANCES.DEBIT);
      expect(account.isActive).toBe(true);
      expect(account.currentBalance).toBe("0.00");
    });

    it("should reject invalid account codes that are not 3-10 digits", () => {
      expect(() =>
        Account.create({
          code: "12", // too short
          name: "Invalid Account",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        }),
      ).toThrow();

      expect(() =>
        Account.create({
          code: "ABCDE", // non-digits
          name: "Invalid Account",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        }),
      ).toThrow();
    });

    it("should correctly update balance for DEBIT normal balance accounts (Assets/Expenses)", () => {
      const asset = Account.create({
        code: "1010",
        name: "Cash Safe",
        category: ACCOUNT_CATEGORIES.ASSET,
        normalBalance: NORMAL_BALANCES.DEBIT,
      });

      // Debit delta +1000 ETB
      asset.applyBalanceDelta(Money.fromDecimal("1000.00"));
      expect(asset.currentBalance).toBe("1000.00");

      // Credit delta (netDebitDelta = -300)
      asset.applyBalanceDelta(Money.fromDecimal("-300.00"));
      expect(asset.currentBalance).toBe("700.00");
    });

    it("should correctly update balance for CREDIT normal balance accounts (Revenue/Liabilities)", () => {
      const revenue = Account.create({
        code: "4010",
        name: "Sales Revenue",
        category: ACCOUNT_CATEGORIES.REVENUE,
        normalBalance: NORMAL_BALANCES.CREDIT,
      });

      // Credit delta (netDebitDelta = -5000 ETB) -> revenue increases by 5000
      revenue.applyBalanceDelta(Money.fromDecimal("-5000.00"));
      expect(revenue.currentBalance).toBe("5000.00");

      // Debit delta (e.g. return: netDebitDelta = +500 ETB) -> revenue decreases by 500
      revenue.applyBalanceDelta(Money.fromDecimal("500.00"));
      expect(revenue.currentBalance).toBe("4500.00");
    });
  });

  describe("JournalLine Entity", () => {
    it("should instantiate a valid debit line", () => {
      const line = JournalLine.create({
        journalEntryId: crypto.randomUUID(),
        accountId: crypto.randomUUID(),
        lineNumber: 1,
        debitAmount: "1200.00",
        creditAmount: "0.00",
        memo: "Cash debit",
      });

      expect(line.debitAmount).toBe("1200.00");
      expect(line.creditAmount).toBe("0.00");
      expect(line.lineNumber).toBe(1);
    });

    it("should reject line with negative amounts", () => {
      expect(() =>
        JournalLine.create({
          journalEntryId: crypto.randomUUID(),
          accountId: crypto.randomUUID(),
          lineNumber: 1,
          debitAmount: "-50.00",
          creditAmount: "0.00",
        }),
      ).toThrow(/non-negative/);
    });

    it("should reject line where both debit and credit are positive (violating XOR rule)", () => {
      expect(() =>
        JournalLine.create({
          journalEntryId: crypto.randomUUID(),
          accountId: crypto.randomUUID(),
          lineNumber: 1,
          debitAmount: "100.00",
          creditAmount: "100.00",
        }),
      ).toThrow(/cannot have both/);
    });

    it("should reject line where both debit and credit are zero", () => {
      expect(() =>
        JournalLine.create({
          journalEntryId: crypto.randomUUID(),
          accountId: crypto.randomUUID(),
          lineNumber: 1,
          debitAmount: "0.00",
          creditAmount: "0.00",
        }),
      ).toThrow(/must have either a non-zero debit or a non-zero credit/);
    });
  });

  describe("JournalEntry Entity & Double-Entry Invariants", () => {
    it("should instantiate a balanced JournalEntry successfully", () => {
      const entryId = crypto.randomUUID();
      const acct1 = crypto.randomUUID();
      const acct2 = crypto.randomUUID();

      const journal = JournalEntry.create({
        id: entryId,
        entryNumber: "JRN-BALE-00001",
        branchId: crypto.randomUUID(),
        periodId: crypto.randomUUID(),
        entryDate: new Date("2026-01-15"),
        sourceModule: JOURNAL_SOURCE_MODULES.SALES,
        sourceReference: "SAL-BALE-0001",
        narration: "Counter sale cash collection",
        createdByUserId: crypto.randomUUID(),
        lines: [
          {
            accountId: acct1,
            debitAmount: "3500.00",
            creditAmount: "0.00",
          },
          {
            accountId: acct2,
            debitAmount: "0.00",
            creditAmount: "3500.00",
          },
        ],
      });

      expect(journal.isBalanced).toBe(true);
      expect(journal.totalDebit.toFixed(2)).toBe("3500.00");
      expect(journal.totalCredit.toFixed(2)).toBe("3500.00");
      expect(journal.status).toBe("POSTED");
    });

    it("should reject an unbalanced JournalEntry (total debits != total credits)", () => {
      const acct1 = crypto.randomUUID();
      const acct2 = crypto.randomUUID();

      expect(() =>
        JournalEntry.create({
          entryNumber: "JRN-BALE-00002",
          periodId: crypto.randomUUID(),
          entryDate: new Date("2026-01-15"),
          sourceModule: JOURNAL_SOURCE_MODULES.SALES,
          sourceReference: "SAL-BALE-0002",
          narration: "Unbalanced sale entry",
          createdByUserId: crypto.randomUUID(),
          lines: [
            {
              accountId: acct1,
              debitAmount: "5000.00",
              creditAmount: "0.00",
            },
            {
              accountId: acct2,
              debitAmount: "0.00",
              creditAmount: "4999.99", // 1 cent difference!
            },
          ],
        }),
      ).toThrow(/not balanced/);
    });

    it("should reject a JournalEntry with fewer than 2 lines", () => {
      const acct1 = crypto.randomUUID();

      expect(() =>
        JournalEntry.create({
          entryNumber: "JRN-BALE-00003",
          periodId: crypto.randomUUID(),
          entryDate: new Date("2026-01-15"),
          sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
          sourceReference: "MAN-001",
          narration: "Single line entry",
          createdByUserId: crypto.randomUUID(),
          lines: [
            {
              accountId: acct1,
              debitAmount: "100.00",
              creditAmount: "0.00",
            },
          ],
        }),
      ).toThrow(/must contain at least 2 lines/);
    });

    it("should support marking a POSTED journal as reversed with a link to reversal entry", () => {
      const acct1 = crypto.randomUUID();
      const acct2 = crypto.randomUUID();

      const journal = JournalEntry.create({
        entryNumber: "JRN-BALE-00004",
        periodId: crypto.randomUUID(),
        entryDate: new Date("2026-01-15"),
        sourceModule: JOURNAL_SOURCE_MODULES.MANUAL,
        sourceReference: "ADJ-001",
        narration: "Adjustment to reverse",
        createdByUserId: crypto.randomUUID(),
        lines: [
          { accountId: acct1, debitAmount: "200.00", creditAmount: "0.00" },
          { accountId: acct2, debitAmount: "0.00", creditAmount: "200.00" },
        ],
      });

      const reversalId = crypto.randomUUID();
      journal.markReversed(reversalId);

      expect(journal.status).toBe("REVERSED");
      expect(journal.reversedByEntryId).toBe(reversalId);

      // Re-reversing should fail
      expect(() => journal.markReversed(crypto.randomUUID())).toThrow(
        /Cannot reverse/,
      );
    });
  });
});
