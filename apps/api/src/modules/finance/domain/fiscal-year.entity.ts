import { type FiscalCalendarType, type PeriodStatus } from "@occd/config";
import { type FiscalYearProps } from "./finance.types.js";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export class FiscalYear {
  private props: FiscalYearProps;

  constructor(props: FiscalYearProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(params: {
    id?: string;
    name: string;
    calendarType: FiscalCalendarType;
    startDate: string;
    endDate: string;
  }): FiscalYear {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date();

    return new FiscalYear({
      id,
      name: params.name.trim(),
      calendarType: params.calendarType,
      startDate: params.startDate.trim(),
      endDate: params.endDate.trim(),
      status: "OPEN",
      createdAt: now,
      closedAt: null,
      closedByUserId: null,
    });
  }

  private validate(): void {
    if (!this.props.id) {
      throw new BusinessRuleError("Fiscal year ID is required.");
    }
    if (!this.props.name || this.props.name.trim().length < 3) {
      throw new BusinessRuleError(
        "Fiscal year name must be at least 3 characters.",
      );
    }
    if (!["GREGORIAN", "ETHIOPIAN"].includes(this.props.calendarType)) {
      throw new BusinessRuleError(
        `Invalid calendar type: ${this.props.calendarType}`,
      );
    }
    if (this.props.startDate >= this.props.endDate) {
      throw new BusinessRuleError(
        "Fiscal year start date must be strictly before end date.",
      );
    }
  }

  public get id(): string {
    return this.props.id;
  }

  public get name(): string {
    return this.props.name;
  }

  public get calendarType(): FiscalCalendarType {
    return this.props.calendarType;
  }

  public get startDate(): string {
    return this.props.startDate;
  }

  public get endDate(): string {
    return this.props.endDate;
  }

  public get status(): PeriodStatus {
    return this.props.status;
  }

  public get createdAt(): Date {
    return this.props.createdAt ?? new Date();
  }

  public get closedAt(): Date | null {
    return this.props.closedAt ?? null;
  }

  public get closedByUserId(): string | null {
    return this.props.closedByUserId ?? null;
  }

  public close(userId: string): void {
    if (this.props.status !== "OPEN") {
      throw new BusinessRuleError(
        `Cannot close fiscal year in ${this.props.status} status.`,
      );
    }
    this.props.status = "CLOSED";
    this.props.closedAt = new Date();
    this.props.closedByUserId = userId;
  }

  public lock(userId: string): void {
    if (this.props.status !== "CLOSED") {
      throw new BusinessRuleError(
        `Cannot lock fiscal year in ${this.props.status} status. It must be CLOSED first.`,
      );
    }
    this.props.status = "LOCKED";
    this.props.closedAt = this.props.closedAt ?? new Date();
    this.props.closedByUserId = userId;
  }

  public reopen(): void {
    if (this.props.status === "LOCKED") {
      throw new BusinessRuleError("Cannot reopen a LOCKED fiscal year.");
    }
    if (this.props.status === "OPEN") {
      throw new BusinessRuleError("Fiscal year is already OPEN.");
    }
    this.props.status = "OPEN";
    this.props.closedAt = null;
    this.props.closedByUserId = null;
  }

  public toProps(): FiscalYearProps {
    return { ...this.props };
  }
}
