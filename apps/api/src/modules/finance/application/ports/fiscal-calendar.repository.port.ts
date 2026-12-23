import { FiscalYear } from "../../domain/fiscal-year.entity.js";
import { AccountingPeriod } from "../../domain/accounting-period.entity.js";
import { type FiscalCalendarType } from "@occd/config";

export interface FiscalCalendarRepositoryPort {
  createFiscalYearWithPeriods(
    fiscalYear: FiscalYear,
    periods: AccountingPeriod[],
    client?: unknown,
  ): Promise<FiscalYear>;

  findFiscalYearById(id: string, client?: unknown): Promise<FiscalYear | null>;
  findFiscalYearByName(
    name: string,
    client?: unknown,
  ): Promise<FiscalYear | null>;
  findOverlappingFiscalYear(
    startDate: string,
    endDate: string,
    calendarType: FiscalCalendarType,
    excludeId?: string,
    client?: unknown,
  ): Promise<FiscalYear | null>;

  findPeriodById(
    id: string,
    client?: unknown,
  ): Promise<AccountingPeriod | null>;
  findPeriodByDate(
    date: string,
    client?: unknown,
  ): Promise<AccountingPeriod | null>;

  listFiscalYears(client?: unknown): Promise<FiscalYear[]>;
  listPeriodsForYear(
    fiscalYearId: string,
    client?: unknown,
  ): Promise<AccountingPeriod[]>;

  saveFiscalYear(fiscalYear: FiscalYear, client?: unknown): Promise<FiscalYear>;
  savePeriod(
    period: AccountingPeriod,
    client?: unknown,
  ): Promise<AccountingPeriod>;
}
