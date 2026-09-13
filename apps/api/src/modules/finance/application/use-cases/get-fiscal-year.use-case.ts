import { type FiscalCalendarRepositoryPort } from "../ports/fiscal-calendar.repository.port.js";
import { type FiscalYearDto } from "@occd/contracts";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetFiscalYearUseCase {
  constructor(private readonly calendarRepo: FiscalCalendarRepositoryPort) {}

  async execute(id: string, client?: unknown): Promise<FiscalYearDto> {
    const year = await this.calendarRepo.findFiscalYearById(id, client);
    if (!year) {
      throw new NotFoundError(`Fiscal year with ID ${id} not found.`);
    }

    const periods = await this.calendarRepo.listPeriodsForYear(year.id, client);

    return {
      id: year.id,
      name: year.name,
      calendarType: year.calendarType,
      startDate: year.startDate,
      endDate: year.endDate,
      status: year.status,
      createdAt: year.createdAt.toISOString(),
      closedAt: year.closedAt?.toISOString() ?? null,
      closedByUserId: year.closedByUserId,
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
