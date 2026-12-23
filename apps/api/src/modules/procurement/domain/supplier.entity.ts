import { Money } from "@occd/contracts";
import { type SupplierProps } from "./supplier.types.js";

/**
 * Supplier Domain Aggregate Root
 * Encapsulates business rules for vendor master data and AP subledger balances.
 */
export class Supplier {
  private props: SupplierProps;

  constructor(props: SupplierProps) {
    this.props = {
      ...props,
      creditLimit: props.creditLimit ?? "0.00",
      currentPayableBalance: props.currentPayableBalance ?? "0.00",
      advanceBalance: props.advanceBalance ?? "0.00",
    };
    this.validate();
  }

  public static create(
    params: Omit<
      SupplierProps,
      | "id"
      | "currentPayableBalance"
      | "advanceBalance"
      | "createdAt"
      | "updatedAt"
    > & {
      id?: string;
      currentPayableBalance?: string;
      advanceBalance?: string;
    },
  ): Supplier {
    const now = new Date();
    return new Supplier({
      ...params,
      id: params.id ?? crypto.randomUUID(),
      currentPayableBalance: params.currentPayableBalance ?? "0.00",
      advanceBalance: params.advanceBalance ?? "0.00",
      createdAt: now,
      updatedAt: now,
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Supplier ID is required");
    }
    if (!this.props.code || this.props.code.trim().length < 2) {
      throw new Error("Supplier code must be at least 2 characters");
    }
    if (!this.props.name || this.props.name.trim().length < 2) {
      throw new Error("Supplier name must be at least 2 characters");
    }
    if (!this.props.phone || this.props.phone.trim().length < 6) {
      throw new Error("Supplier phone must be at least 6 characters");
    }

    const creditLimit = Money.fromDecimal(this.props.creditLimit);
    if (creditLimit.isNegative()) {
      throw new Error("Credit limit cannot be negative");
    }

    const payableBalance = Money.fromDecimal(this.props.currentPayableBalance);
    if (payableBalance.isNegative()) {
      throw new Error("Current payable balance cannot be negative");
    }

    const advanceBalance = Money.fromDecimal(this.props.advanceBalance);
    if (advanceBalance.isNegative()) {
      throw new Error("Advance balance cannot be negative");
    }

    if (this.props.paymentTermsDays < 0) {
      throw new Error("Payment terms days cannot be negative");
    }
  }

  // Domain behaviors
  public recordPayable(amount: Money): void {
    if (amount.isZero() || amount.isNegative()) {
      throw new Error("Payable amount must be positive");
    }
    const current = Money.fromDecimal(this.props.currentPayableBalance);
    this.props.currentPayableBalance = current.add(amount).toFixed(2);
    this.props.updatedAt = new Date();
  }

  public settlePayable(amount: Money): void {
    if (amount.isZero() || amount.isNegative()) {
      throw new Error("Settlement amount must be positive");
    }
    const current = Money.fromDecimal(this.props.currentPayableBalance);
    if (amount.greaterThan(current)) {
      throw new Error(
        `Settlement amount (${amount.toFixed(2)}) cannot exceed current payable balance (${current.toFixed(2)})`,
      );
    }
    this.props.currentPayableBalance = current.subtract(amount).toFixed(2);
    this.props.updatedAt = new Date();
  }

  public recordAdvance(amount: Money): void {
    if (amount.isZero() || amount.isNegative()) {
      throw new Error("Advance amount must be positive");
    }
    const current = Money.fromDecimal(this.props.advanceBalance);
    this.props.advanceBalance = current.add(amount).toFixed(2);
    this.props.updatedAt = new Date();
  }

  public consumeAdvance(amount: Money): void {
    if (amount.isZero() || amount.isNegative()) {
      throw new Error("Consumed advance amount must be positive");
    }
    const current = Money.fromDecimal(this.props.advanceBalance);
    if (amount.greaterThan(current)) {
      throw new Error(
        `Consumed amount (${amount.toFixed(2)}) cannot exceed advance balance (${current.toFixed(2)})`,
      );
    }
    this.props.advanceBalance = current.subtract(amount).toFixed(2);
    this.props.updatedAt = new Date();
  }

  public updateDetails(params: {
    name?: string;
    tradeName?: string | null;
    tin?: string | null;
    contactPerson?: string | null;
    phone?: string;
    email?: string | null;
    address?: string | null;
    paymentTermsDays?: number;
    creditLimit?: string;
    isActive?: boolean;
  }): void {
    if (params.name !== undefined) this.props.name = params.name;
    if (params.tradeName !== undefined) this.props.tradeName = params.tradeName;
    if (params.tin !== undefined) this.props.tin = params.tin;
    if (params.contactPerson !== undefined)
      this.props.contactPerson = params.contactPerson;
    if (params.phone !== undefined) this.props.phone = params.phone;
    if (params.email !== undefined) this.props.email = params.email;
    if (params.address !== undefined) this.props.address = params.address;
    if (params.paymentTermsDays !== undefined)
      this.props.paymentTermsDays = params.paymentTermsDays;
    if (params.creditLimit !== undefined)
      this.props.creditLimit = params.creditLimit;
    if (params.isActive !== undefined) this.props.isActive = params.isActive;

    this.props.updatedAt = new Date();
    this.validate();
  }

  public deactivate(): void {
    this.props.isActive = false;
    this.props.updatedAt = new Date();
  }

  public activate(): void {
    this.props.isActive = true;
    this.props.updatedAt = new Date();
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get code(): string {
    return this.props.code;
  }
  public get name(): string {
    return this.props.name;
  }
  public get tradeName(): string | null {
    return this.props.tradeName ?? null;
  }
  public get tin(): string | null {
    return this.props.tin ?? null;
  }
  public get contactPerson(): string | null {
    return this.props.contactPerson ?? null;
  }
  public get phone(): string {
    return this.props.phone;
  }
  public get email(): string | null {
    return this.props.email ?? null;
  }
  public get address(): string | null {
    return this.props.address ?? null;
  }
  public get paymentTermsDays(): number {
    return this.props.paymentTermsDays;
  }
  public get creditLimit(): string {
    return this.props.creditLimit;
  }
  public get currentPayableBalance(): string {
    return this.props.currentPayableBalance;
  }
  public get advanceBalance(): string {
    return this.props.advanceBalance;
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

  public toJSON(): SupplierProps {
    return { ...this.props };
  }
}
