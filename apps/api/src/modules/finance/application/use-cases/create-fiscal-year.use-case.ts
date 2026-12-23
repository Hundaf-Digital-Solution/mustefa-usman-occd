import { FiscalYear } from "../../domain/fiscal-year.entity.js";
import { AccountingPeriod } from "../../domain/accounting-period.entity.js";
import { type FiscalCalendarRepositoryPort } from "../ports/fiscal-calendar.repository.port.js";
import { GregorianCalendarStrategy } from "../../domain/strategies/gregorian-calendar.strategy.js";
import { EthiopianCalendarStrategy } from "../../domain/strategies/ethiopian-calendar.strategy.js";
import {
  type CreateFiscalYearInput,
  type FiscalYearDto,
} from "@occd/contracts";
import {
  ConflictError,
  BusinessRuleError,
} from "../../../../shared/errors/app-error.js";

export class CreateFiscalYearUseCase {
  constructor(private readonly calendarRepo: FiscalCalendarRepositoryPort) {}

  async execute(
    input: CreateFiscalYearInput,
    client?: unknown,
  ): Promise<FiscalYearDto> {
    // 1. Verify uniqueness of name
    const existingName = await this.calendarRepo.findFiscalYearByName(
      input.name,
      client,
    );
    if (existingName) {
      throw new ConflictError(
        `Fiscal year with name "${input.name}" already exists.`,
      );
    }

    // 2. Verify non-overlapping date range for same calendar type
    const overlapping = await this.calendarRepo.findOverlappingFiscalYear(
      input.startDate,
      input.endDate,
      input.calendarType,
      undefined,
      client,
    );
    if (overlapping) {
      throw new ConflictError(
        `Fiscal year overlaps with existing ${input.calendarType} year "${overlapping.name}" (${overlapping.startDate} to ${overlapping.endDate}).`,
      );
    }

    // 3. Select strategy and generate periods
    const strategy =
      input.calendarType === "GREGORIAN"
        ? new GregorianCalendarStrategy()
        : new EthiopianCalendarStrategy();

    const periodDefs = strategy.generatePeriods(input.startDate, input.endDate);

    if (input.calendarType === "GREGORIAN" && periodDefs.length !== 12) {
      throw new BusinessRuleError(
        `Expected 12 periods for Gregorian fiscal year, generated ${periodDefs.length}.`,
      );
    }
    if (input.calendarType === "ETHIOPIAN" && periodDefs.length !== 13) {
      throw new BusinessRuleError(
        `Expected 13 periods for Ethiopian fiscal year, generated ${periodDefs.length}.`,
      );
    }

    // 4. Create FiscalYear entity
    const fiscalYear = FiscalYear.create({
      name: input.name,
      calendarType: input.calendarType,
      startDate: input.startDate,
      endDate: input.endDate,
    });

    // 5. Create AccountingPeriod entities
    const periods = periodDefs.map((def) =>
      AccountingPeriod.create({
        fiscalYearId: fiscalYear.id,
        periodNumber: def.periodNumber,
        name: def.name,
        startDate: def.startDate,
        endDate: def.endDate,
      }),
    );

    // 6. Persist atomically
    const saved = await this.calendarRepo.createFiscalYearWithPeriods(
      fiscalYear,
      periods,
      client,
    );

    return {
      id: saved.id,
      name: saved.name,
      calendarType: saved.calendarType,
      startDate: saved.startDate,
      endDate: saved.endDate,
      status: saved.status,
      createdAt: saved.createdAt.toISOString(),
      closedAt: saved.closedAt?.toISOString() ?? null,
      closedByUserId: saved.closedByUserId,
      periods: periods.map((p) => ({
        id: p.id,
        fiscalYearId: p.fiscalYearId,
        periodNumber: p.periodNumber,
        name: p.name,
        startDate: p.startDate,
        endDate: p.endDate,
        status: p.status,
        closedAt: p.closedAt?.toISOString() ?? null,
        closedByUserId: p.closedByUserId,
      })),
    };
  }
}
