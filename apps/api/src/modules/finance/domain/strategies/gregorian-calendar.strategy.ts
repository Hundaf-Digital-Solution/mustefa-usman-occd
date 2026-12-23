import {
  type FiscalCalendarStrategy,
  type GeneratedPeriodDefinition,
} from "../calendar-strategy.interface.js";
import { BusinessRuleError } from "../../../../shared/errors/app-error.js";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export class GregorianCalendarStrategy implements FiscalCalendarStrategy {
  generatePeriods(
    yearStartDate: string,
    yearEndDate: string,
  ): GeneratedPeriodDefinition[] {
    const start = new Date(`${yearStartDate}T00:00:00Z`);
    const end = new Date(`${yearEndDate}T00:00:00Z`);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BusinessRuleError(
        "Invalid start or end date format for Gregorian fiscal year. Expected YYYY-MM-DD.",
      );
    }

    if (start >= end) {
      throw new BusinessRuleError(
        "Fiscal year start date must be strictly before end date.",
      );
    }

    const periods: GeneratedPeriodDefinition[] = [];
    let current = new Date(start);
    let periodNumber = 1;

    while (current < end && periodNumber <= 24) {
      const year = current.getUTCFullYear();
      const month = current.getUTCMonth(); // 0-11
      const monthName = MONTH_NAMES[month];

      // First day of this month
      const pStart = new Date(Date.UTC(year, month, 1));
      const actualStart = pStart < start ? start : pStart;

      // Last day of this month
      const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0));
      const actualEnd = lastDayOfMonth > end ? end : lastDayOfMonth;

      periods.push({
        periodNumber,
        name: `${monthName} ${year}`,
        startDate: actualStart.toISOString().slice(0, 10),
        endDate: actualEnd.toISOString().slice(0, 10),
      });

      // Advance to 1st of next month
      current = new Date(Date.UTC(year, month + 1, 1));
      periodNumber++;
    }

    if (periods.length === 0) {
      throw new BusinessRuleError(
        "Failed to generate any periods for the given date range.",
      );
    }

    return periods;
  }
}
