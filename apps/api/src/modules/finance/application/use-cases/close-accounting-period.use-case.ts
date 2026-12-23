import { type FiscalCalendarRepositoryPort } from "../ports/fiscal-calendar.repository.port.js";
import { type AccountingPeriodDto } from "@occd/contracts";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class CloseAccountingPeriodUseCase {
  constructor(private readonly calendarRepo: FiscalCalendarRepositoryPort) {}

  async execute(
    periodId: string,
    userId: string,
    client?: unknown,
  ): Promise<AccountingPeriodDto> {
    const period = await this.calendarRepo.findPeriodById(periodId, client);
    if (!period) {
      throw new NotFoundError(
        `Accounting period with ID ${periodId} not found.`,
      );
    }

    period.close(userId);
    const saved = await this.calendarRepo.savePeriod(period, client);

    return {
      id: saved.id,
      fiscalYearId: saved.fiscalYearId,
      periodNumber: saved.periodNumber,
      name: saved.name,
      startDate: saved.startDate,
      endDate: saved.endDate,
      status: saved.status,
      closedAt: saved.closedAt?.toISOString() ?? null,
      closedByUserId: saved.closedByUserId,
    };
  }
}
