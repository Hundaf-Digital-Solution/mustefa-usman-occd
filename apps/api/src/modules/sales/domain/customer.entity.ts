import { type CustomerProps } from "./sales.types.js";

export class Customer {
  private props: CustomerProps;

  constructor(props: CustomerProps) {
    this.props = {
      ...props,
      advanceBalance: props.advanceBalance ?? "0.00",
    };
    this.validate();
  }

  public static create(
    params: Omit<
      CustomerProps,
      | "id"
      | "currentCreditBalance"
      | "advanceBalance"
      | "createdAt"
      | "updatedAt"
    > & {
      id?: string;
      currentCreditBalance?: string;
      advanceBalance?: string;
    },
  ): Customer {
    const now = new Date();
    return new Customer({
      ...params,
      id: params.id ?? crypto.randomUUID(),
      currentCreditBalance: params.currentCreditBalance ?? "0.00",
      advanceBalance: params.advanceBalance ?? "0.00",
      createdAt: now,
      updatedAt: now,
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Customer ID is required");
    }
    if (!this.props.branchId) {
      throw new Error("Customer branch ID is required");
    }
    if (!this.props.name || this.props.name.trim().length < 2) {
      throw new Error("Customer name must be at least 2 characters");
    }
    if (!this.props.phone || this.props.phone.trim().length < 6) {
      throw new Error("Customer phone must be at least 6 characters");
    }

    const creditLimit = parseFloat(this.props.creditLimit);
    if (isNaN(creditLimit) || creditLimit < 0) {
      throw new Error("Credit limit must be a valid non-negative number");
    }

    const currentBalance = parseFloat(this.props.currentCreditBalance);
    if (isNaN(currentBalance) || currentBalance < 0) {
      throw new Error("Current credit balance cannot be negative");
    }

    const advanceBalance = parseFloat(this.props.advanceBalance ?? "0.00");
    if (isNaN(advanceBalance) || advanceBalance < 0) {
      throw new Error("Customer advance balance cannot be negative");
    }
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get branchId(): string {
    return this.props.branchId;
  }
  public get name(): string {
    return this.props.name;
  }
  public get businessName(): string | null {
    return this.props.businessName ?? null;
  }
  public get phone(): string {
    return this.props.phone;
  }
  public get alternatePhone(): string | null {
    return this.props.alternatePhone ?? null;
  }
  public get address(): string | null {
    return this.props.address ?? null;
  }
  public get creditLimit(): string {
    return this.props.creditLimit;
  }
  public get currentCreditBalance(): string {
    return this.props.currentCreditBalance;
  }
  public get advanceBalance(): string {
    return this.props.advanceBalance ?? "0.00";
  }
  public get isActive(): boolean {
    return this.props.isActive;
  }
  public get createdAt(): Date {
    return this.props.createdAt;
  }
  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  // Credit Operations
  public canExtendCredit(additionalAmount: number): boolean {
    if (additionalAmount <= 0) return true;
    const limit = parseFloat(this.props.creditLimit);
    const balance = parseFloat(this.props.currentCreditBalance);
    return balance + additionalAmount <= limit;
  }

  public increaseCredit(amount: number): void {
    if (amount <= 0) {
      throw new Error("Credit increase amount must be positive");
    }
    const limit = parseFloat(this.props.creditLimit);
    const balance = parseFloat(this.props.currentCreditBalance);
    const newBalance = balance + amount;

    if (newBalance > limit) {
      throw new Error(
        `Credit limit exceeded. Current balance: ${balance.toFixed(2)} ETB, Requested credit: ${amount.toFixed(2)} ETB, Credit limit: ${limit.toFixed(2)} ETB`,
      );
    }

    this.props.currentCreditBalance = newBalance.toFixed(2);
    this.props.updatedAt = new Date();
  }

  public decreaseCredit(amount: number): void {
    if (amount <= 0) {
      throw new Error("Credit decrease amount must be positive");
    }
    const balance = parseFloat(this.props.currentCreditBalance);
    if (amount > balance + 0.001) {
      throw new Error(
        `Credit decrease amount (${amount.toFixed(2)} ETB) exceeds outstanding debt (${balance.toFixed(2)} ETB). Use recordPayment or recordAdvance instead.`,
      );
    }
    const newBalance = Math.max(0, balance - amount);
    this.props.currentCreditBalance = newBalance.toFixed(2);
    this.props.updatedAt = new Date();
  }

  public recordPayment(amount: number): {
    allocatedToDebt: number;
    advanceCreated: number;
  } {
    if (amount <= 0) {
      throw new Error("Payment amount must be positive");
    }
    const currentDebt = parseFloat(this.props.currentCreditBalance);
    if (amount <= currentDebt + 0.001) {
      const newDebt = Math.max(0, currentDebt - amount);
      this.props.currentCreditBalance = newDebt.toFixed(2);
      this.props.updatedAt = new Date();
      return { allocatedToDebt: amount, advanceCreated: 0 };
    } else {
      const allocatedToDebt = currentDebt;
      const advanceCreated = amount - currentDebt;
      this.props.currentCreditBalance = "0.00";
      const curAdvance = parseFloat(this.props.advanceBalance ?? "0.00");
      this.props.advanceBalance = (curAdvance + advanceCreated).toFixed(2);
      this.props.updatedAt = new Date();
      return { allocatedToDebt, advanceCreated };
    }
  }

  public recordAdvance(amount: number): void {
    if (amount <= 0) {
      throw new Error("Advance amount must be positive");
    }
    const curAdvance = parseFloat(this.props.advanceBalance ?? "0.00");
    this.props.advanceBalance = (curAdvance + amount).toFixed(2);
    this.props.updatedAt = new Date();
  }

  public applyAdvance(amount: number): void {
    if (amount <= 0) {
      throw new Error("Applied advance amount must be positive");
    }
    const curAdvance = parseFloat(this.props.advanceBalance ?? "0.00");
    if (amount > curAdvance + 0.001) {
      throw new Error(
        `Cannot apply ${amount.toFixed(2)} ETB advance. Available advance: ${curAdvance.toFixed(2)} ETB.`,
      );
    }
    const newAdvance = Math.max(0, curAdvance - amount);
    this.props.advanceBalance = newAdvance.toFixed(2);
    this.props.updatedAt = new Date();
  }

  public updateDetails(params: {
    name?: string;
    businessName?: string | null;
    phone?: string;
    alternatePhone?: string | null;
    address?: string | null;
    creditLimit?: string;
    isActive?: boolean;
  }): void {
    if (params.name !== undefined) this.props.name = params.name;
    if (params.businessName !== undefined)
      this.props.businessName = params.businessName;
    if (params.phone !== undefined) this.props.phone = params.phone;
    if (params.alternatePhone !== undefined)
      this.props.alternatePhone = params.alternatePhone;
    if (params.address !== undefined) this.props.address = params.address;
    if (params.creditLimit !== undefined)
      this.props.creditLimit = params.creditLimit;
    if (params.isActive !== undefined) this.props.isActive = params.isActive;
    this.props.updatedAt = new Date();
    this.validate();
  }

  public toJSON(): CustomerProps {
    return { ...this.props };
  }
}
