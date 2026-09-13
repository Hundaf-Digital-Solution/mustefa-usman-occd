import { type FiscalCalendarRepositoryPort } from "../ports/fiscal-calendar.repository.port.js";
import { type FiscalYearDto } from "@occd/contracts";

export class ListFiscalYearsUseCase {
  constructor(private readonly calendarRepo: FiscalCalendarRepositoryPort) {}

  async execute(client?: unknown): Promise<FiscalYearDto[]> {
    const years = await this.calendarRepo.listFiscalYears(client);

    const result: FiscalYearDto[] = [];
    for (const y of years) {
      const periods = await this.calendarRepo.listPeriodsForYear(y.id, client);
      result.push({
        id: y.id,
        name: y.name,
        calendarType: y.calendarType,
        startDate: y.startDate,
        endDate: y.endDate,
        status: y.status,
        createdAt: y.createdAt.toISOString(),
        closedAt: y.closedAt?.toISOString() ?? null,
        closedByUserId: y.closedByUserId,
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
      });
    }

    return result;
  }
}
