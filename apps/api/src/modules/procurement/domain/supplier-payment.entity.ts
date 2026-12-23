import { Money } from "@occd/contracts";
import {
  type SupplierPaymentProps,
  type SupplierPaymentAllocationProps,
} from "./supplier-payment.types.js";

/**
 * Supplier Payment Aggregate Root
 * Records cash/bank disbursements to beverage suppliers against outstanding purchase invoices.
 */
export class SupplierPayment {
  private props: SupplierPaymentProps;

  constructor(props: SupplierPaymentProps) {
    this.props = {
      ...props,
      allocations: props.allocations.map((a) => ({ ...a })),
    };
    this.validate();
  }

  public static create(
    params: Omit<SupplierPaymentProps, "id" | "createdAt" | "updatedAt"> & {
      id?: string;
      createdAt?: Date;
      updatedAt?: Date;
    },
  ): SupplierPayment {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date();

    return new SupplierPayment({
      ...params,
      id,
      allocations: params.allocations.map((alloc) => ({
        ...alloc,
        id: alloc.id || crypto.randomUUID(),
        paymentId: id,
        createdAt: alloc.createdAt ?? now,
      })),
      createdAt: params.createdAt ?? now,
      updatedAt: params.updatedAt ?? now,
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Supplier payment ID is required");
    }
    if (!this.props.paymentNumber) {
      throw new Error("Payment number is required");
    }
    if (!this.props.supplierId) {
      throw new Error("Supplier ID is required");
    }
    if (!this.props.branchId) {
      throw new Error("Branch ID is required");
    }
    if (!this.props.financialAccountId) {
      throw new Error("Financial account ID is required");
    }
    if (!this.props.paymentDate) {
      throw new Error("Payment date is required");
    }

    const amount = Money.fromDecimal(this.props.amount);
    if (!amount.isPositive()) {
      throw new Error("Payment amount must be greater than zero");
    }

    let allocatedSum = Money.zero();
    for (const alloc of this.props.allocations) {
      if (!alloc.invoiceId) {
        throw new Error("Invoice ID is required for each allocation");
      }
      const allocAmount = Money.fromDecimal(alloc.allocatedAmount);
      if (!allocAmount.isPositive()) {
        throw new Error("Allocation amount must be greater than zero");
      }
      allocatedSum = allocatedSum.add(allocAmount);
    }

    if (allocatedSum.greaterThan(amount)) {
      throw new Error(
        `Total allocated amount (${allocatedSum.toFixed(2)}) cannot exceed total payment amount (${amount.toFixed(2)})`,
      );
    }
  }

  public setJournalEntryId(journalEntryId: string): void {
    if (!journalEntryId) {
      throw new Error("Journal entry ID cannot be empty");
    }
    this.props.journalEntryId = journalEntryId;
    this.props.updatedAt = new Date();
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get paymentNumber(): string {
    return this.props.paymentNumber;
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
  public get financialAccountId(): string {
    return this.props.financialAccountId;
  }
  public get financialAccountName(): string | undefined {
    return this.props.financialAccountName;
  }
  public get amount(): string {
    return this.props.amount;
  }
  public get paymentMethod(): string {
    return this.props.paymentMethod;
  }
  public get transactionReference(): string | null | undefined {
    return this.props.transactionReference;
  }
  public get paymentDate(): string {
    return this.props.paymentDate;
  }
  public get journalEntryId(): string | null | undefined {
    return this.props.journalEntryId;
  }
  public get allocations(): SupplierPaymentAllocationProps[] {
    return [...this.props.allocations];
  }
  public get createdAt(): Date {
    return this.props.createdAt;
  }
  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  public toJSON(): SupplierPaymentProps {
    return {
      ...this.props,
      allocations: this.props.allocations.map((a) => ({ ...a })),
    };
  }
}
