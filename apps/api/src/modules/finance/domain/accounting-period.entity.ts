import { type PeriodStatus } from "@occd/config";
import { type AccountingPeriodProps } from "./finance.types.js";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export class AccountingPeriod {
  private props: AccountingPeriodProps;

  constructor(props: AccountingPeriodProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(params: {
    id?: string;
    fiscalYearId: string;
    periodNumber: number;
    name: string;
    startDate: string;
    endDate: string;
    status?: PeriodStatus;
  }): AccountingPeriod {
    const id = params.id ?? crypto.randomUUID();

    return new AccountingPeriod({
      id,
      fiscalYearId: params.fiscalYearId,
      periodNumber: params.periodNumber,
      name: params.name.trim(),
      startDate: params.startDate.trim(),
      endDate: params.endDate.trim(),
      status: params.status ?? "OPEN",
      closedAt: null,
      closedByUserId: null,
    });
  }

  private validate(): void {
    if (!this.props.id) {
      throw new BusinessRuleError("Period ID is required.");
    }
    if (!this.props.fiscalYearId) {
      throw new BusinessRuleError("Fiscal year ID is required for period.");
    }
    if (!this.props.periodNumber || this.props.periodNumber < 1) {
      throw new BusinessRuleError("Period number must be a positive integer.");
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new BusinessRuleError("Period name is required.");
    }
    if (this.props.startDate > this.props.endDate) {
      throw new BusinessRuleError(
        "Period start date must be before or equal to end date.",
      );
    }
  }

  public get id(): string {
    return this.props.id;
  }

  public get fiscalYearId(): string {
    return this.props.fiscalYearId;
  }

  public get periodNumber(): number {
    return this.props.periodNumber;
  }

  public get name(): string {
    return this.props.name;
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

  public get closedAt(): Date | null {
    return this.props.closedAt ?? null;
  }

  public get closedByUserId(): string | null {
    return this.props.closedByUserId ?? null;
  }

  public close(userId: string): void {
    if (this.props.status !== "OPEN") {
      throw new BusinessRuleError(
        `Cannot close accounting period "${this.props.name}". It is already ${this.props.status}.`,
      );
    }
    this.props.status = "CLOSED";
    this.props.closedAt = new Date();
    this.props.closedByUserId = userId;
  }

  public lock(userId: string): void {
    if (this.props.status !== "CLOSED") {
      throw new BusinessRuleError(
        `Cannot lock accounting period "${this.props.name}". Only CLOSED periods can be LOCKED (current status: ${this.props.status}).`,
      );
    }
    this.props.status = "LOCKED";
    this.props.closedAt = this.props.closedAt ?? new Date();
    this.props.closedByUserId = userId;
  }

  public reopen(): void {
    if (this.props.status === "LOCKED") {
      throw new BusinessRuleError(
        `Cannot reopen accounting period "${this.props.name}". LOCKED periods cannot be reopened.`,
      );
    }
    if (this.props.status === "OPEN") {
      throw new BusinessRuleError(
        `Accounting period "${this.props.name}" is already OPEN.`,
      );
    }
    this.props.status = "OPEN";
    this.props.closedAt = null;
    this.props.closedByUserId = null;
  }

  public toProps(): AccountingPeriodProps {
    return { ...this.props };
  }
}
