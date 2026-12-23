import { eq, and, lte, gte, ne, desc, asc } from "drizzle-orm";
import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import {
  fiscalYearsTable,
  accountingPeriodsTable,
} from "../../../infrastructure/database/schema/index.js";
import { FiscalYear } from "../domain/fiscal-year.entity.js";
import { AccountingPeriod } from "../domain/accounting-period.entity.js";
import { type FiscalCalendarRepositoryPort } from "../application/ports/fiscal-calendar.repository.port.js";
import { type FiscalCalendarType } from "@occd/config";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class DrizzleFiscalCalendarRepository implements FiscalCalendarRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async createFiscalYearWithPeriods(
    fiscalYear: FiscalYear,
    periods: AccountingPeriod[],
    client?: unknown,
  ): Promise<FiscalYear> {
    const execute = async (tx: DbClient): Promise<FiscalYear> => {
      const fyProps = fiscalYear.toProps();

      await tx.insert(fiscalYearsTable).values({
        id: fyProps.id,
        name: fyProps.name,
        calendarType: fyProps.calendarType,
        startDate: fyProps.startDate,
        endDate: fyProps.endDate,
        status: fyProps.status,
        createdAt: fyProps.createdAt,
        closedAt: fyProps.closedAt,
        closedByUserId: fyProps.closedByUserId,
      });

      if (periods.length > 0) {
        await tx.insert(accountingPeriodsTable).values(
          periods.map((p) => {
            const pProps = p.toProps();
            return {
              id: pProps.id,
              fiscalYearId: fyProps.id,
              periodNumber: pProps.periodNumber,
              name: pProps.name,
              startDate: pProps.startDate,
              endDate: pProps.endDate,
              status: pProps.status,
              closedAt: pProps.closedAt,
              closedByUserId: pProps.closedByUserId,
            };
          }),
        );
      }

      return fiscalYear;
    };

    if (client) {
      return execute(client as DbClient);
    }
    return this.defaultDb.transaction((tx) => execute(tx as DbClient));
  }

  async findFiscalYearById(
    id: string,
    client?: unknown,
  ): Promise<FiscalYear | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(fiscalYearsTable)
      .where(eq(fiscalYearsTable.id, id))
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToYearEntity(rows[0]);
  }

  async findFiscalYearByName(
    name: string,
    client?: unknown,
  ): Promise<FiscalYear | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(fiscalYearsTable)
      .where(eq(fiscalYearsTable.name, name.trim()))
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToYearEntity(rows[0]);
  }

  async findOverlappingFiscalYear(
    startDate: string,
    endDate: string,
    calendarType: FiscalCalendarType,
    excludeId?: string,
    client?: unknown,
  ): Promise<FiscalYear | null> {
    const db = this.getClient(client);

    const conditions = [
      eq(fiscalYearsTable.calendarType, calendarType),
      lte(fiscalYearsTable.startDate, endDate),
      gte(fiscalYearsTable.endDate, startDate),
    ];

    if (excludeId) {
      conditions.push(ne(fiscalYearsTable.id, excludeId));
    }

    const rows = await db
      .select()
      .from(fiscalYearsTable)
      .where(and(...conditions))
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToYearEntity(rows[0]);
  }

  async findPeriodById(
    id: string,
    client?: unknown,
  ): Promise<AccountingPeriod | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(accountingPeriodsTable)
      .where(eq(accountingPeriodsTable.id, id))
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToPeriodEntity(rows[0]);
  }

  async findPeriodByDate(
    date: string,
    client?: unknown,
  ): Promise<AccountingPeriod | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(accountingPeriodsTable)
      .where(
        and(
          lte(accountingPeriodsTable.startDate, date),
          gte(accountingPeriodsTable.endDate, date),
        ),
      )
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToPeriodEntity(rows[0]);
  }

  async listFiscalYears(client?: unknown): Promise<FiscalYear[]> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(fiscalYearsTable)
      .orderBy(desc(fiscalYearsTable.startDate));

    return rows.map((r) => this.mapToYearEntity(r));
  }

  async listPeriodsForYear(
    fiscalYearId: string,
    client?: unknown,
  ): Promise<AccountingPeriod[]> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(accountingPeriodsTable)
      .where(eq(accountingPeriodsTable.fiscalYearId, fiscalYearId))
      .orderBy(asc(accountingPeriodsTable.periodNumber));

    return rows.map((r) => this.mapToPeriodEntity(r));
  }

  async saveFiscalYear(
    fiscalYear: FiscalYear,
    client?: unknown,
  ): Promise<FiscalYear> {
    const db = this.getClient(client);
    const props = fiscalYear.toProps();

    await db
      .update(fiscalYearsTable)
      .set({
        name: props.name,
        status: props.status,
        closedAt: props.closedAt,
        closedByUserId: props.closedByUserId,
      })
      .where(eq(fiscalYearsTable.id, props.id));

    return fiscalYear;
  }

  async savePeriod(
    period: AccountingPeriod,
    client?: unknown,
  ): Promise<AccountingPeriod> {
    const db = this.getClient(client);
    const props = period.toProps();

    await db
      .update(accountingPeriodsTable)
      .set({
        name: props.name,
        status: props.status,
        closedAt: props.closedAt,
        closedByUserId: props.closedByUserId,
      })
      .where(eq(accountingPeriodsTable.id, props.id));

    return period;
  }

  private mapToYearEntity(
    row: typeof fiscalYearsTable.$inferSelect,
  ): FiscalYear {
    return new FiscalYear({
      id: row.id,
      name: row.name,
      calendarType: row.calendarType,
      startDate: row.startDate,
      endDate: row.endDate,
      status: row.status,
      createdAt: row.createdAt,
      closedAt: row.closedAt,
      closedByUserId: row.closedByUserId,
    });
  }

  private mapToPeriodEntity(
    row: typeof accountingPeriodsTable.$inferSelect,
  ): AccountingPeriod {
    return new AccountingPeriod({
      id: row.id,
      fiscalYearId: row.fiscalYearId,
      periodNumber: row.periodNumber,
      name: row.name,
      startDate: row.startDate,
      endDate: row.endDate,
      status: row.status,
      closedAt: row.closedAt,
      closedByUserId: row.closedByUserId,
    });
  }
}
