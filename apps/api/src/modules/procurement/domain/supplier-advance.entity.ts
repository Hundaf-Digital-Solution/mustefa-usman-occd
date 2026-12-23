import { Money } from "@occd/contracts";
import { SUPPLIER_ADVANCE_STATUS } from "@occd/config";
import { type SupplierAdvanceProps } from "./supplier-advance.types.js";

/**
 * Supplier Advance Aggregate Root
 * Tracks prepayments deposited to suppliers prior to billing, and their gradual depletion against invoices.
 */
export class SupplierAdvance {
  private props: SupplierAdvanceProps;

  constructor(props: SupplierAdvanceProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(
    params: Omit<
      SupplierAdvanceProps,
      | "id"
      | "consumedAmount"
      | "remainingAmount"
      | "status"
      | "createdAt"
      | "updatedAt"
    > & {
      id?: string;
      consumedAmount?: string;
      remainingAmount?: string;
      status?: SupplierAdvanceProps["status"];
      createdAt?: Date;
      updatedAt?: Date;
    },
  ): SupplierAdvance {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date();

    const initial = Money.fromDecimal(params.initialAmount);
    const consumed = Money.fromDecimal(params.consumedAmount ?? "0.00");
    const remaining = initial.subtract(consumed);

    let status = params.status ?? SUPPLIER_ADVANCE_STATUS.ACTIVE;
    if (remaining.isZero()) {
      status = SUPPLIER_ADVANCE_STATUS.FULLY_CONSUMED;
    }

    return new SupplierAdvance({
      ...params,
      id,
      consumedAmount: consumed.toFixed(2),
      remainingAmount: remaining.toFixed(2),
      status,
      createdAt: params.createdAt ?? now,
      updatedAt: params.updatedAt ?? now,
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Supplier advance ID is required");
    }
    if (!this.props.advanceNumber) {
      throw new Error("Advance number is required");
    }
    if (!this.props.supplierId) {
      throw new Error("Supplier ID is required");
    }
    if (!this.props.branchId) {
      throw new Error("Branch ID is required");
    }
    if (!this.props.paymentId) {
      throw new Error("Payment ID is required");
    }

    const initial = Money.fromDecimal(this.props.initialAmount);
    if (!initial.isPositive()) {
      throw new Error("Initial advance amount must be greater than zero");
    }

    const consumed = Money.fromDecimal(this.props.consumedAmount);
    if (consumed.isNegative()) {
      throw new Error("Consumed amount cannot be negative");
    }

    const remaining = Money.fromDecimal(this.props.remainingAmount);
    if (remaining.isNegative()) {
      throw new Error("Remaining amount cannot be negative");
    }

    if (!initial.equals(consumed.add(remaining))) {
      throw new Error(
        "Advance balance mismatch: initial !== consumed + remaining",
      );
    }
  }

  public apply(amount: Money): void {
    if (!amount.isPositive()) {
      throw new Error("Applied amount must be greater than zero");
    }

    if (this.props.status !== SUPPLIER_ADVANCE_STATUS.ACTIVE) {
      throw new Error(
        `Cannot apply inactive advance in status '${this.props.status}'`,
      );
    }

    const currentRemaining = Money.fromDecimal(this.props.remainingAmount);
    if (amount.greaterThan(currentRemaining)) {
      throw new Error(
        `Applied amount (${amount.toFixed(2)}) exceeds remaining advance balance (${currentRemaining.toFixed(2)})`,
      );
    }

    const currentConsumed = Money.fromDecimal(this.props.consumedAmount);
    const newConsumed = currentConsumed.add(amount);
    const newRemaining = currentRemaining.subtract(amount);

    this.props.consumedAmount = newConsumed.toFixed(2);
    this.props.remainingAmount = newRemaining.toFixed(2);

    if (newRemaining.isZero()) {
      this.props.status = SUPPLIER_ADVANCE_STATUS.FULLY_CONSUMED;
    }

    this.props.updatedAt = new Date();
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get advanceNumber(): string {
    return this.props.advanceNumber;
  }
  public get supplierId(): string {
    return this.props.supplierId;
  }
  public get supplierName(): string | undefined {
    return this.props.supplierName;
  }
  public get branchId(): string {
    return this.props.branchId;
  }
  public get branchName(): string | undefined {
    return this.props.branchName;
  }
  public get paymentId(): string {
    return this.props.paymentId;
  }
  public get initialAmount(): string {
    return this.props.initialAmount;
  }
  public get consumedAmount(): string {
    return this.props.consumedAmount;
  }
  public get remainingAmount(): string {
    return this.props.remainingAmount;
  }
  public get status(): SupplierAdvanceProps["status"] {
    return this.props.status;
  }
  public get createdAt(): Date {
    return this.props.createdAt;
  }
  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  public toJSON(): SupplierAdvanceProps {
    return { ...this.props };
  }
}
