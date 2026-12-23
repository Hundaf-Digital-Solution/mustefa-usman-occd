import { describe, it, expect, beforeAll } from "vitest";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import { sql } from "drizzle-orm";
import {
  branchesTable,
  usersTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
} from "../src/infrastructure/database/schema/index.js";
import {
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  FISCAL_CALENDAR_TYPES,
  PERIOD_STATUS,
  SYSTEM_ROLES,
} from "@occd/config";

describe("Remediation 4: Financial Journal Immutability & ON DELETE RESTRICT", () => {
  let isDbOnline = false;
  let testBranchId: string;
  let testUserId: string;
  let testPeriodId: string;
  let testCashAccountId: string;
  let testRevenueAccountId: string;

  beforeAll(async () => {
    isDbOnline = await checkDatabaseConnection();
    if (!isDbOnline) {
      console.warn("Database not available, skipping immutability tests");
      return;
    }

    // Branch
    const [branch] = await db
      .insert(branchesTable)
      .values({
        name: `Immutability Test Branch ${Date.now()}`,
        code: `IM-${Date.now().toString().slice(-4)}`,
        region: "Oromia",
        address: "Addis Ababa",
        phone: "+251911999888",
      })
      .returning();
    testBranchId = branch!.id;

    // User
    const [user] = await db
      .insert(usersTable)
      .values({
        fullName: "Auditor User",
        username: `auditor_${Date.now()}`,
        passwordHash: "hash123",
        phone: `+251911${Math.floor(100000 + Math.random() * 900000)}`,
        role: SYSTEM_ROLES.SUPER_ADMIN,
        branchId: testBranchId,
        isActive: true,
      })
      .returning();
    testUserId = user!.id;

    // Fiscal Year & Period
    const suffix = Date.now().toString().slice(-4);
    const curYear = new Date().getFullYear();
    const [fy] = await db
      .insert(fiscalYearsTable)
      .values({
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        name: `FY-IMM-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();

    const [period] = await db
      .insert(accountingPeriodsTable)
      .values({
        fiscalYearId: fy!.id,
        periodNumber: 1,
        name: `IMM-P01-${suffix}`,
        startDate: `${curYear}-01-01`,
        endDate: `${curYear}-12-31`,
        status: PERIOD_STATUS.OPEN,
      })
      .returning();

    testPeriodId = period!.id;

    // Chart of accounts
    const [cash] = await db
      .insert(chartOfAccountsTable)
      .values({
        code: `10${Math.floor(100000 + Math.random() * 900000)}`,
        name: "Test Immutability Cash",
        category: ACCOUNT_CATEGORIES.ASSET,
        normalBalance: NORMAL_BALANCES.DEBIT,
        isActive: true,
      })
      .returning();
    testCashAccountId = cash!.id;

    const [rev] = await db
      .insert(chartOfAccountsTable)
      .values({
        code: `40${Math.floor(100000 + Math.random() * 900000)}`,
        name: "Test Immutability Revenue",
        category: ACCOUNT_CATEGORIES.REVENUE,
        normalBalance: NORMAL_BALANCES.CREDIT,
        isActive: true,
      })
      .returning();
    testRevenueAccountId = rev!.id;
  });

  it("should prevent direct SQL DELETE on journal_entries when journal_lines exist (FK restrict violation 23503)", async () => {
    if (!isDbOnline) return;

    // Create a posted journal entry with lines
    const [entry] = await db
      .insert(journalEntriesTable)
      .values({
        entryNumber: `JRN-IMM-${Date.now()}`,
        branchId: testBranchId,
        periodId: testPeriodId,
        entryDate: "2026-01-15",
        status: "POSTED",
        sourceModule: "MANUAL",
        sourceReference: `TEST-REF-${Date.now()}`,
        narration: "Immutable audit test journal entry",
        createdByUserId: testUserId,
      })
      .returning();

    // Add balanced lines
    await db.insert(journalLinesTable).values([
      {
        journalEntryId: entry!.id,
        accountId: testCashAccountId,
        lineNumber: 1,
        debitAmount: "1500.00",
        creditAmount: "0.00",
        branchId: testBranchId,
        memo: "Debit line",
      },
      {
        journalEntryId: entry!.id,
        accountId: testRevenueAccountId,
        lineNumber: 2,
        debitAmount: "0.00",
        creditAmount: "1500.00",
        branchId: testBranchId,
        memo: "Credit line",
      },
    ]);

    // Attempt direct SQL DELETE on journal_entries
    let deleteError: any = null;
    try {
      await db.execute(
        sql`DELETE FROM journal_entries WHERE id = ${entry!.id}`,
      );
    } catch (err: any) {
      deleteError = err;
    }

    // Verify rejection: PostgreSQL foreign key constraint violation error code 23503
    expect(deleteError).not.toBeNull();
    // In postgres / postgres.js, code is '23503' (foreign_key_violation)
    expect(deleteError.code).toBe("23503");
    expect(deleteError.message).toMatch(/foreign key|violat|journal_lines/i);

    // Verify the journal entry and lines still exist intact in the database
    const [survivingEntry] = await db
      .select()
      .from(journalEntriesTable)
      .where(sql`${journalEntriesTable.id} = ${entry!.id}`);
    expect(survivingEntry).toBeDefined();
    expect(survivingEntry!.id).toBe(entry!.id);

    const survivingLines = await db
      .select()
      .from(journalLinesTable)
      .where(sql`${journalLinesTable.journalEntryId} = ${entry!.id}`);
    expect(survivingLines.length).toBe(2);
  });
});
