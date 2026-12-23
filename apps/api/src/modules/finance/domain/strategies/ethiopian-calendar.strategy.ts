import {
  type FiscalCalendarStrategy,
  type GeneratedPeriodDefinition,
} from "../calendar-strategy.interface.js";
import { BusinessRuleError } from "../../../../shared/errors/app-error.js";

const ETHIOPIAN_MONTH_NAMES = [
  "Meskerem",
  "Tikimt",
  "Hidar",
  "Tahsas",
  "Tir",
  "Yakatit",
  "Magabit",
  "Miyazya",
  "Ginbot",
  "Sene",
  "Hamle",
  "Nehase",
  "Pagume",
];

export class EthiopianCalendarStrategy implements FiscalCalendarStrategy {
  generatePeriods(
    yearStartDate: string,
    yearEndDate: string,
  ): GeneratedPeriodDefinition[] {
    const start = new Date(`${yearStartDate}T00:00:00Z`);
    const end = new Date(`${yearEndDate}T00:00:00Z`);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BusinessRuleError(
        "Invalid start or end date format for Ethiopian fiscal year. Expected YYYY-MM-DD.",
      );
    }

    if (start >= end) {
      throw new BusinessRuleError(
        "Fiscal year start date must be strictly before end date.",
      );
    }

    const periods: GeneratedPeriodDefinition[] = [];
    let currentStart = new Date(start);

    // 12 months of 30 days
    for (let i = 0; i < 12; i++) {
      const monthName = ETHIOPIAN_MONTH_NAMES[i] ?? `Period ${i + 1}`;
      // End date is 30 days from currentStart (currentStart + 29 days)
      const currentEnd = new Date(currentStart);
      currentEnd.setUTCDate(currentEnd.getUTCDate() + 29);

      if (currentEnd >= end) {
        throw new BusinessRuleError(
          `Fiscal year end date ${yearEndDate} is too short to cover 12 Ethiopian months.`,
        );
      }

      periods.push({
        periodNumber: i + 1,
        name: monthName,
        startDate: currentStart.toISOString().slice(0, 10),
        endDate: currentEnd.toISOString().slice(0, 10),
      });

      // Next month starts day after currentEnd
      currentStart = new Date(currentEnd);
      currentStart.setUTCDate(currentStart.getUTCDate() + 1);
    }

    // 13th month: Pagume (from day after Nehase 30 to yearEndDate)
    if (currentStart > end) {
      throw new BusinessRuleError(
        "Fiscal year date range does not accommodate the 13th month (Pagume).",
      );
    }

    const pagumeDays =
      Math.round(
        (end.getTime() - currentStart.getTime()) / (1000 * 60 * 60 * 24),
      ) + 1;
    if (pagumeDays < 5 || pagumeDays > 6) {
      throw new BusinessRuleError(
        `Pagume month must be 5 or 6 days long, but calculated ${pagumeDays} days.`,
      );
    }

    periods.push({
      periodNumber: 13,
      name: "Pagume",
      startDate: currentStart.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    });

    return periods;
  }
}
