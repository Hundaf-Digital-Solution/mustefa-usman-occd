export interface GeneratedPeriodDefinition {
  periodNumber: number;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export interface FiscalCalendarStrategy {
  generatePeriods(
    yearStartDate: string,
    yearEndDate: string,
  ): GeneratedPeriodDefinition[];
}
