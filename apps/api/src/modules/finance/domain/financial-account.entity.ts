import { type FinancialAccountType } from "@occd/config";
import { type FinancialAccountProps } from "./finance.types.js";
import { Money } from "@occd/contracts";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export class FinancialAccount {
  private props: FinancialAccountProps;

  constructor(props: FinancialAccountProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(params: {
    id?: string;
    branchId?: string | null;
    accountType: FinancialAccountType;
    name: string;
    institutionName?: string | null;
    accountIdentifier?: string | null;
    glAccountId: string;
    currentBalance?: string;
    isActive?: boolean;
  }): FinancialAccount {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date();

    return new FinancialAccount({
      id,
      branchId: params.branchId ?? null,
      accountType: params.accountType,
      name: params.name.trim(),
      institutionName: params.institutionName?.trim() ?? null,
      accountIdentifier: params.accountIdentifier?.trim() ?? null,
      glAccountId: params.glAccountId,
      currentBalance: params.currentBalance ?? "0.00",
      currency: "ETB",
      isCentral: !params.branchId,
      isActive: params.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }

  private validate(): void {
    if (!this.props.id) {
      throw new BusinessRuleError("Financial account ID is required.");
    }
    if (!this.props.name || this.props.name.trim().length < 3) {
      throw new BusinessRuleError(
        "Financial account name must be at least 3 characters.",
      );
    }
    if (
      !["CASH_DRAWER", "BANK_ACCOUNT", "DIGITAL_WALLET"].includes(
        this.props.accountType,
      )
    ) {
      throw new BusinessRuleError(
        `Invalid financial account type: ${this.props.accountType}`,
      );
    }
    if (!this.props.glAccountId) {
      throw new BusinessRuleError(
        "Linked GL account ID is required for financial account.",
      );
    }
  }

  public get id(): string {
    return this.props.id;
  }

  public get branchId(): string | null {
    return this.props.branchId ?? null;
  }

  public get branchName(): string | null {
    return this.props.branchName ?? null;
  }

  public get accountType(): FinancialAccountType {
    return this.props.accountType;
  }

  public get name(): string {
    return this.props.name;
  }

  public get institutionName(): string | null {
    return this.props.institutionName ?? null;
  }

  public get accountIdentifier(): string | null {
    return this.props.accountIdentifier ?? null;
  }

  public get glAccountId(): string {
    return this.props.glAccountId;
  }

  public get currentBalance(): string {
    return this.props.currentBalance ?? "0.00";
  }

  public get currency(): string {
    return this.props.currency ?? "ETB";
  }

  public get isCentral(): boolean {
    return this.props.isCentral ?? !this.props.branchId;
  }

  public get isActive(): boolean {
    return this.props.isActive;
  }

  public get createdAt(): Date {
    return this.props.createdAt ?? new Date();
  }

  public get updatedAt(): Date {
    return this.props.updatedAt ?? new Date();
  }

  public applyDeposit(amount: Money): Money {
    if (amount.isNegative() || amount.isZero()) {
      throw new BusinessRuleError("Deposit amount must be positive.");
    }
    const current = Money.fromDecimal(this.currentBalance);
    const updated = current.add(amount);
    this.props.currentBalance = updated.toFixed(2);
    this.props.updatedAt = new Date();
    return updated;
  }

  public applyWithdrawal(amount: Money): Money {
    if (amount.isNegative() || amount.isZero()) {
      throw new BusinessRuleError("Withdrawal amount must be positive.");
    }
    const current = Money.fromDecimal(this.currentBalance);
    const updated = current.subtract(amount);
    this.props.currentBalance = updated.toFixed(2);
    this.props.updatedAt = new Date();
    return updated;
  }

  public deactivate(): void {
    this.props.isActive = false;
    this.props.updatedAt = new Date();
  }

  public activate(): void {
    this.props.isActive = true;
    this.props.updatedAt = new Date();
  }

  public toProps(): FinancialAccountProps {
    return { ...this.props };
  }
}
