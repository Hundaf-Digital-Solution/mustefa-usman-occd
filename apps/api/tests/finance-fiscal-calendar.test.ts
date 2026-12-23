import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  checkDatabaseConnection,
} from "../src/infrastructure/database/client.js";
import {
  branchesTable,
  usersTable,
  fiscalYearsTable,
  accountingPeriodsTable,
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
  documentSequencesTable,
} from "../src/infrastructure/database/schema/index.js";
import { eq, inArray } from "drizzle-orm";
import {
  SYSTEM_ROLES,
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_SOURCE_MODULES,
  FISCAL_CALENDAR_TYPES,
} from "@occd/config";
import { GregorianCalendarStrategy } from "../src/modules/finance/domain/strategies/gregorian-calendar.strategy.js";
import { EthiopianCalendarStrategy } from "../src/modules/finance/domain/strategies/ethiopian-calendar.strategy.js";
import { FiscalYear } from "../src/modules/finance/domain/fiscal-year.entity.js";
import { AccountingPeriod } from "../src/modules/finance/domain/accounting-period.entity.js";
import { DrizzleFiscalCalendarRepository } from "../src/modules/finance/infrastructure/drizzle-fiscal-calendar.repository.js";
import { DrizzleAccountRepository } from "../src/modules/finance/infrastructure/drizzle-account.repository.js";
import { DrizzleJournalRepository } from "../src/modules/finance/infrastructure/drizzle-journal.repository.js";
import { CreateFiscalYearUseCase } from "../src/modules/finance/application/use-cases/create-fiscal-year.use-case.js";
import { CloseAccountingPeriodUseCase } from "../src/modules/finance/application/use-cases/close-accounting-period.use-case.js";
import { LockAccountingPeriodUseCase } from "../src/modules/finance/application/use-cases/lock-accounting-period.use-case.js";
import { ReopenAccountingPeriodUseCase } from "../src/modules/finance/application/use-cases/reopen-accounting-period.use-case.js";
import { ListFiscalYearsUseCase } from "../src/modules/finance/application/use-cases/list-fiscal-years.use-case.js";
import { GetFiscalYearUseCase } from "../src/modules/finance/application/use-cases/get-fiscal-year.use-case.js";
import { PostJournalEntryUseCase } from "../src/modules/finance/application/use-cases/post-journal-entry.use-case.js";
import {
  BusinessRuleError,
  ConflictError,
} from "../src/shared/errors/app-error.js";

describe("Milestone 6 Slice 4: Fiscal Calendar & Period Management", () => {
  describe("Calendar Strategies (Unit Tests)", () => {
    it("GregorianCalendarStrategy should generate 12 monthly periods with correct leap-year boundaries", () => {
      const strategy = new GregorianCalendarStrategy();

      // Non-leap year: 2025
      const periods2025 = strategy.generatePeriods("2025-01-01", "2025-12-31");
      expect(periods2025).toHaveLength(12);
      expect(periods2025[0]!.name).toBe("January 2025");
      expect(periods2025[0]!.startDate).toBe("2025-01-01");
      expect(periods2025[0]!.endDate).toBe("2025-01-31");
      // Feb 2025 has 28 days
      expect(periods2025[1]!.startDate).toBe("2025-02-01");
      expect(periods2025[1]!.endDate).toBe("2025-02-28");
      // Dec 2025
      expect(periods2025[11]!.name).toBe("December 2025");
      expect(periods2025[11]!.endDate).toBe("2025-12-31");

      // Leap year: 2024
      const periods2024 = strategy.generatePeriods("2024-01-01", "2024-12-31");
      expect(periods2024[1]!.startDate).toBe("2024-02-01");
      expect(periods2024[1]!.endDate).toBe("2024-02-29");
    });

    it("EthiopianCalendarStrategy should generate 13 periods (12x30 days + Pagume)", () => {
      const strategy = new EthiopianCalendarStrategy();

      // Ethiopian Year 2018 E.C. (starts 2025-09-11, ends 2026-09-10)
      const periods = strategy.generatePeriods("2025-09-11", "2026-09-10");
      expect(periods).toHaveLength(13);

      // Period 1: Meskerem
      expect(periods[0]!.name).toBe("Meskerem");
      expect(periods[0]!.periodNumber).toBe(1);
      expect(periods[0]!.startDate).toBe("2025-09-11");
      expect(periods[0]!.endDate).toBe("2025-10-10");

      // Period 12: Nehase
      expect(periods[11]!.name).toBe("Nehase");
      expect(periods[11]!.periodNumber).toBe(12);
      expect(periods[11]!.endDate).toBe("2026-09-05");

      // Period 13: Pagume (5 days in regular year)
      expect(periods[12]!.name).toBe("Pagume");
      expect(periods[12]!.periodNumber).toBe(13);
      expect(periods[12]!.startDate).toBe("2026-09-06");
      expect(periods[12]!.endDate).toBe("2026-09-10");
    });
  });

  describe("Entity State Transitions & Invariants", () => {
    it("AccountingPeriod entity should correctly enforce OPEN -> CLOSED -> LOCKED lifecycle", () => {
      const period = AccountingPeriod.create({
        fiscalYearId: crypto.randomUUID(),
        periodNumber: 1,
        name: "January 2026",
        startDate: "2026-01-01",
        endDate: "2026-01-31",
      });

      expect(period.status).toBe("OPEN");

      // Cannot lock directly from OPEN
      expect(() => period.lock("user-1")).toThrow(BusinessRuleError);

      // Close period
      period.close("user-1");
      expect(period.status).toBe("CLOSED");
      expect(period.closedByUserId).toBe("user-1");

      // Cannot close already closed period
      expect(() => period.close("user-1")).toThrow(BusinessRuleError);

      // Lock period
      period.lock("user-2");
      expect(period.status).toBe("LOCKED");
      expect(period.closedByUserId).toBe("user-2");

      // Cannot reopen LOCKED period
      expect(() => period.reopen()).toThrow(BusinessRuleError);
    });

    it("AccountingPeriod should allow reopening a CLOSED period", () => {
      const period = AccountingPeriod.create({
        fiscalYearId: crypto.randomUUID(),
        periodNumber: 1,
        name: "February 2026",
        startDate: "2026-02-01",
        endDate: "2026-02-28",
      });

      period.close("user-1");
      expect(period.status).toBe("CLOSED");

      period.reopen();
      expect(period.status).toBe("OPEN");
      expect(period.closedByUserId).toBeNull();
    });

    it("FiscalYear entity should enforce name and date invariants", () => {
      expect(() =>
        FiscalYear.create({
          name: "FY",
          calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
          startDate: "2026-01-01",
          endDate: "2026-12-31",
        }),
      ).toThrow(BusinessRuleError);

      expect(() =>
        FiscalYear.create({
          name: "FY 2026",
          calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
          startDate: "2026-12-31",
          endDate: "2026-01-01",
        }),
      ).toThrow(BusinessRuleError);
    });
  });

  describe("Integration Tests against PostgreSQL", () => {
    let isDbOnline = false;
    let testBranchId: string;
    let testBranchCode: string;
    let testUserId: string;

    let calendarRepo: DrizzleFiscalCalendarRepository;
    let accountRepo: DrizzleAccountRepository;
    let journalRepo: DrizzleJournalRepository;

    let createFiscalYearUseCase: CreateFiscalYearUseCase;
    let closePeriodUseCase: CloseAccountingPeriodUseCase;
    let lockPeriodUseCase: LockAccountingPeriodUseCase;
    let reopenPeriodUseCase: ReopenAccountingPeriodUseCase;
    let listFiscalYearsUseCase: ListFiscalYearsUseCase;
    let getFiscalYearUseCase: GetFiscalYearUseCase;
    let postJournalEntryUseCase: PostJournalEntryUseCase;

    const createdFiscalYearIds: string[] = [];
    const createdAccountIds: string[] = [];
    const createdJournalIds: string[] = [];

    beforeAll(async () => {
      isDbOnline = await checkDatabaseConnection();
      if (!isDbOnline) {
        console.warn("PostgreSQL offline. Skipping integration tests.");
        return;
      }

      calendarRepo = new DrizzleFiscalCalendarRepository(db);
      accountRepo = new DrizzleAccountRepository(db);
      journalRepo = new DrizzleJournalRepository(db);

      createFiscalYearUseCase = new CreateFiscalYearUseCase(calendarRepo);
      closePeriodUseCase = new CloseAccountingPeriodUseCase(calendarRepo);
      lockPeriodUseCase = new LockAccountingPeriodUseCase(calendarRepo);
      reopenPeriodUseCase = new ReopenAccountingPeriodUseCase(calendarRepo);
      listFiscalYearsUseCase = new ListFiscalYearsUseCase(calendarRepo);
      getFiscalYearUseCase = new GetFiscalYearUseCase(calendarRepo);
      postJournalEntryUseCase = new PostJournalEntryUseCase(
        db,
        journalRepo,
        accountRepo,
      );

      const suffix = Date.now().toString().slice(-6);
      testBranchCode = `FC${suffix.slice(-2)}`;

      const [b] = await db
        .insert(branchesTable)
        .values({
          code: testBranchCode,
          name: `Fiscal Branch ${suffix}`,
          region: "Oromia",
          zone: "Bale",
          address: "Fiscal Way",
        })
        .returning();
      testBranchId = b!.id;

      const [u] = await db
        .insert(usersTable)
        .values({
          branchId: testBranchId,
          username: `fc_usr_${suffix}`,
          passwordHash: "hash123",
          fullName: "Fiscal Officer",
          role: SYSTEM_ROLES.FINANCE,
        })
        .returning();
      testUserId = u!.id;
    });

    afterAll(async () => {
      if (!isDbOnline) return;

      try {
        if (createdJournalIds.length > 0) {
          await db
            .delete(journalLinesTable)
            .where(
              inArray(journalLinesTable.journalEntryId, createdJournalIds),
            );
          await db
            .delete(journalEntriesTable)
            .where(inArray(journalEntriesTable.id, createdJournalIds));
        }

        if (createdAccountIds.length > 0) {
          await db
            .delete(chartOfAccountsTable)
            .where(inArray(chartOfAccountsTable.id, createdAccountIds));
        }

        await db
          .delete(documentSequencesTable)
          .where(eq(documentSequencesTable.branchCode, testBranchCode));

        if (createdFiscalYearIds.length > 0) {
          await db
            .delete(accountingPeriodsTable)
            .where(
              inArray(
                accountingPeriodsTable.fiscalYearId,
                createdFiscalYearIds,
              ),
            );
          await db
            .delete(fiscalYearsTable)
            .where(inArray(fiscalYearsTable.id, createdFiscalYearIds));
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
        console.error("Cleanup error in Fiscal Calendar tests:", err);
      }
    });

    it("should atomically create a Gregorian fiscal year with 12 contiguous periods", async () => {
      if (!isDbOnline) return;

      const suffix = Date.now().toString().slice(-5);
      const fyName = `FY-2030-${suffix}`;

      const fy = await createFiscalYearUseCase.execute({
        name: fyName,
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        startDate: "2030-01-01",
        endDate: "2030-12-31",
      });

      createdFiscalYearIds.push(fy.id);

      expect(fy.id).toBeDefined();
      expect(fy.name).toBe(fyName);
      expect(fy.calendarType).toBe(FISCAL_CALENDAR_TYPES.GREGORIAN);
      expect(fy.periods).toHaveLength(12);
      expect(fy.periods![0]!.periodNumber).toBe(1);
      expect(fy.periods![0]!.name).toBe("January 2030");
      expect(fy.periods![11]!.periodNumber).toBe(12);
      expect(fy.periods![11]!.name).toBe("December 2030");
    });

    it("should reject duplicate fiscal year name", async () => {
      if (!isDbOnline) return;

      const suffix = Date.now().toString().slice(-5);
      const fyName = `FY-DUP-${suffix}`;

      const fy = await createFiscalYearUseCase.execute({
        name: fyName,
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        startDate: "2031-01-01",
        endDate: "2031-12-31",
      });
      createdFiscalYearIds.push(fy.id);

      await expect(
        createFiscalYearUseCase.execute({
          name: fyName,
          calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
          startDate: "2032-01-01",
          endDate: "2032-12-31",
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should reject overlapping fiscal year date ranges for same calendar type", async () => {
      if (!isDbOnline) return;

      const suffix = Date.now().toString().slice(-5);
      const fy = await createFiscalYearUseCase.execute({
        name: `FY-ORIG-${suffix}`,
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        startDate: "2033-01-01",
        endDate: "2033-12-31",
      });
      createdFiscalYearIds.push(fy.id);

      await expect(
        createFiscalYearUseCase.execute({
          name: `FY-OVERLAP-${suffix}`,
          calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
          startDate: "2033-06-01",
          endDate: "2034-05-31",
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("should close, lock, and reopen accounting periods with proper guards", async () => {
      if (!isDbOnline) return;

      const suffix = Date.now().toString().slice(-5);
      const fy = await createFiscalYearUseCase.execute({
        name: `FY-TRANS-${suffix}`,
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        startDate: "2035-01-01",
        endDate: "2035-12-31",
      });
      createdFiscalYearIds.push(fy.id);

      const period1 = fy.periods![0]!;
      expect(period1.status).toBe("OPEN");

      // Close period 1
      const closed = await closePeriodUseCase.execute(period1.id, testUserId);
      expect(closed.status).toBe("CLOSED");
      expect(closed.closedByUserId).toBe(testUserId);

      // Reopen period 1
      const reopened = await reopenPeriodUseCase.execute(period1.id);
      expect(reopened.status).toBe("OPEN");
      expect(reopened.closedByUserId).toBeNull();

      // Close again
      await closePeriodUseCase.execute(period1.id, testUserId);

      // Lock period 1
      const locked = await lockPeriodUseCase.execute(period1.id, testUserId);
      expect(locked.status).toBe("LOCKED");

      // Attempting to reopen a LOCKED period must fail
      await expect(reopenPeriodUseCase.execute(period1.id)).rejects.toThrow(
        BusinessRuleError,
      );
    });

    it("should enforce accounting period guards on journal postings", async () => {
      if (!isDbOnline) return;

      const suffix = Date.now().toString().slice(-5);
      const fy = await createFiscalYearUseCase.execute({
        name: `FY-POST-${suffix}`,
        calendarType: FISCAL_CALENDAR_TYPES.GREGORIAN,
        startDate: "2036-01-01",
        endDate: "2036-12-31",
      });
      createdFiscalYearIds.push(fy.id);

      // Create two test accounts
      const [acc1] = await db
        .insert(chartOfAccountsTable)
        .values({
          code: `71${suffix.slice(-4)}`,
          name: "Test Asset Posting",
          category: ACCOUNT_CATEGORIES.ASSET,
          normalBalance: NORMAL_BALANCES.DEBIT,
        })
        .returning();
      createdAccountIds.push(acc1!.id);

      const [acc2] = await db
        .insert(chartOfAccountsTable)
        .values({
          code: `72${suffix.slice(-4)}`,
          name: "Test Revenue Posting",
          category: ACCOUNT_CATEGORIES.REVENUE,
          normalBalance: NORMAL_BALANCES.CREDIT,
        })
        .returning();
      createdAccountIds.push(acc2!.id);

      // Period 1 is OPEN (Jan 2036): Post should succeed
      const jrn1 = await postJournalEntryUseCase.execute(
        {
          branchId: testBranchId,
          entryDate: "2036-01-15",
          sourceModule: JOURNAL_SOURCE_MODULES.SALES,
          sourceReference: `SAL-FC-${Date.now()}`,
          narration: "Period open sale posting",
          lines: [
            {
              accountId: acc1!.id,
              debitAmount: "800.00",
              creditAmount: "0.00",
            },
            {
              accountId: acc2!.id,
              debitAmount: "0.00",
              creditAmount: "800.00",
            },
          ],
        },
        testUserId,
      );
      createdJournalIds.push(jrn1.id);
      expect(jrn1.id).toBeDefined();

      // Now close Period 1 (Jan 2036)
      const period1 = fy.periods![0]!;
      await closePeriodUseCase.execute(period1.id, testUserId);

      // Posting to closed Jan 2036 period must now be rejected
      await expect(
        postJournalEntryUseCase.execute(
          {
            branchId: testBranchId,
            entryDate: "2036-01-20",
            sourceModule: JOURNAL_SOURCE_MODULES.SALES,
            sourceReference: `SAL-FC-FAIL-${Date.now()}`,
            narration: "Should fail in closed period",
            lines: [
              {
                accountId: acc1!.id,
                debitAmount: "200.00",
                creditAmount: "0.00",
              },
              {
                accountId: acc2!.id,
                debitAmount: "0.00",
                creditAmount: "200.00",
              },
            ],
          },
          testUserId,
        ),
      ).rejects.toThrow(
        /Cannot post financial transactions to closed or locked periods/,
      );
    });

    it("should list all fiscal years and get fiscal year details by ID", async () => {
      if (!isDbOnline) return;

      const years = await listFiscalYearsUseCase.execute();
      expect(years.length).toBeGreaterThanOrEqual(1);

      const target = years[0]!;
      const detail = await getFiscalYearUseCase.execute(target.id);
      expect(detail.id).toBe(target.id);
      expect(detail.name).toBe(target.name);
      expect(detail.periods).toBeDefined();
    });
  });
});
