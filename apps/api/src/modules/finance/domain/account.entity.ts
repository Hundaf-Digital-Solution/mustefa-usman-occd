import { type AccountProps } from "./finance.types.js";
import { type AccountCategory, type NormalBalance } from "@occd/config";
import { Money } from "@occd/contracts";

export class Account {
  private props: AccountProps;

  constructor(props: AccountProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(params: {
    id?: string;
    code: string;
    name: string;
    category: AccountCategory;
    normalBalance: NormalBalance;
    isActive?: boolean;
    description?: string | null;
    currentBalance?: string;
  }): Account {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date();

    return new Account({
      id,
      code: params.code.trim(),
      name: params.name.trim(),
      category: params.category,
      normalBalance: params.normalBalance,
      isActive: params.isActive ?? true,
      description: params.description?.trim() ?? null,
      currentBalance: params.currentBalance ?? "0.00",
      createdAt: now,
      updatedAt: now,
    });
  }

  private validate(): void {
    if (!this.props.id) {
      throw new Error("Account ID is required.");
    }
    if (!/^\d{3,10}$/.test(this.props.code)) {
      throw new Error(
        `Invalid account code "${this.props.code}". Code must consist of 3 to 10 digits.`,
      );
    }
    if (!this.props.name || this.props.name.trim().length < 3) {
      throw new Error("Account name must be at least 3 characters.");
    }
    if (!this.props.category) {
      throw new Error("Account category is required.");
    }
    if (!this.props.normalBalance) {
      throw new Error("Account normal balance is required.");
    }
  }

  public get id(): string {
    return this.props.id;
  }

  public get code(): string {
    return this.props.code;
  }

  public get name(): string {
    return this.props.name;
  }

  public get category(): AccountCategory {
    return this.props.category;
  }

  public get normalBalance(): NormalBalance {
    return this.props.normalBalance;
  }

  public get isActive(): boolean {
    return this.props.isActive;
  }

  public get description(): string | null {
    return this.props.description ?? null;
  }

  public get currentBalance(): string {
    return this.props.currentBalance ?? "0.00";
  }

  public get createdAt(): Date {
    return this.props.createdAt ?? new Date();
  }

  public get updatedAt(): Date {
    return this.props.updatedAt ?? new Date();
  }

  public applyBalanceDelta(netDebitDelta: Money): void {
    const current = Money.fromDecimal(this.currentBalance);
    let updated: Money;

    if (this.normalBalance === "DEBIT") {
      // For Debit accounts (Assets, Expenses): balance = debits - credits
      updated = current.add(netDebitDelta);
    } else {
      // For Credit accounts (Liabilities, Equity, Revenue): balance = credits - debits
      updated = current.subtract(netDebitDelta);
    }

    this.props.currentBalance = updated.toFixed(2);
    this.props.updatedAt = new Date();
  }

  public deactivate(): void {
    this.props.isActive = false;
    this.props.updatedAt = new Date();
  }

  public activate(): void {
    this.props.isActive = true;
    this.props.updatedAt = new Date();
  }

  public toProps(): AccountProps {
    return { ...this.props };
  }
}
