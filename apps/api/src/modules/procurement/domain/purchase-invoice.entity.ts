import { Money } from "@occd/contracts";
import { PURCHASE_INVOICE_STATUS } from "@occd/config";
import {
  type PurchaseInvoiceProps,
  type PurchaseInvoiceItemProps,
} from "./purchase-invoice.types.js";

/**
 * Purchase Invoice Aggregate Root
 * Handles commercial supplier billing, freight capitalization, and payment state tracking.
 */
export class PurchaseInvoice {
  private props: PurchaseInvoiceProps;

  constructor(props: PurchaseInvoiceProps) {
    this.props = {
      ...props,
      items: props.items.map((i) => ({ ...i })),
    };
    this.validate();
  }

  public static create(
    params: Omit<
      PurchaseInvoiceProps,
      | "id"
      | "paidAmount"
      | "outstandingAmount"
      | "paymentStatus"
      | "createdAt"
      | "updatedAt"
    > & {
      id?: string;
      paidAmount?: string;
      outstandingAmount?: string;
      paymentStatus?: PurchaseInvoiceProps["paymentStatus"];
      createdAt?: Date;
      updatedAt?: Date;
    },
  ): PurchaseInvoice {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date();

    const total = Money.fromDecimal(params.totalAmount);
    const paid = Money.fromDecimal(params.paidAmount ?? "0.00");
    const outstanding = total.subtract(paid);

    let paymentStatus = params.paymentStatus ?? PURCHASE_INVOICE_STATUS.UNPAID;
    if (outstanding.isZero()) {
      paymentStatus = PURCHASE_INVOICE_STATUS.PAID;
    } else if (paid.isPositive()) {
      paymentStatus = PURCHASE_INVOICE_STATUS.PARTIAL;
    }

    return new PurchaseInvoice({
      ...params,
      id,
      paidAmount: paid.toFixed(2),
      outstandingAmount: outstanding.toFixed(2),
      paymentStatus,
      items: params.items.map((item) => ({
        ...item,
        id: item.id || crypto.randomUUID(),
        purchaseInvoiceId: id,
        createdAt: item.createdAt ?? now,
        updatedAt: item.updatedAt ?? now,
      })),
      createdAt: params.createdAt ?? now,
      updatedAt: params.updatedAt ?? now,
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Purchase invoice ID is required");
    }
    if (!this.props.invoiceNumber) {
      throw new Error("Purchase invoice number is required");
    }
    if (
      !this.props.supplierInvoiceNumber ||
      this.props.supplierInvoiceNumber.trim().length === 0
    ) {
      throw new Error("Supplier invoice number is required");
    }
    if (!this.props.supplierId) {
      throw new Error("Supplier ID is required");
    }
    if (!this.props.branchId) {
      throw new Error("Branch ID is required");
    }
    if (!this.props.invoiceDate) {
      throw new Error("Invoice date is required");
    }
    if (!this.props.dueDate) {
      throw new Error("Due date is required");
    }
    if (!this.props.items || this.props.items.length === 0) {
      throw new Error("Purchase invoice must contain at least one line item");
    }

    let calculatedSubtotal = Money.zero();
    let calculatedFreight = Money.zero();
    let calculatedTotal = Money.zero();

    for (const item of this.props.items) {
      if (item.quantity <= 0) {
        throw new Error(
          `Quantity for item ${item.variantId} must be greater than zero`,
        );
      }
      const unitCost = Money.fromDecimal(item.unitCost);
      if (unitCost.isNegative()) {
        throw new Error(
          `Unit cost for item ${item.variantId} cannot be negative`,
        );
      }

      const itemBaseTotal = unitCost.multiply(item.quantity);
      calculatedSubtotal = calculatedSubtotal.add(itemBaseTotal);

      const itemFreight = Money.fromDecimal(item.allocatedFreight);
      calculatedFreight = calculatedFreight.add(itemFreight);

      const itemLineTotal = Money.fromDecimal(item.lineTotal);
      calculatedTotal = calculatedTotal.add(itemLineTotal);
    }

    const subtotal = Money.fromDecimal(this.props.subtotalAmount);
    if (!subtotal.equals(calculatedSubtotal)) {
      throw new Error(
        `Subtotal mismatch: header is ${this.props.subtotalAmount}, sum of items is ${calculatedSubtotal.toFixed(2)}`,
      );
    }

    const freight = Money.fromDecimal(this.props.freightAmount);
    if (!freight.equals(calculatedFreight)) {
      throw new Error(
        `Freight allocation mismatch: header freight is ${this.props.freightAmount}, sum of item allocations is ${calculatedFreight.toFixed(2)}`,
      );
    }

    const total = Money.fromDecimal(this.props.totalAmount);
    const expectedTotal = subtotal.add(freight);
    if (!total.equals(expectedTotal)) {
      throw new Error(
        `Total mismatch: header is ${this.props.totalAmount}, expected (subtotal + freight) is ${expectedTotal.toFixed(2)}`,
      );
    }
  }

  public recordPayment(amount: Money): void {
    if (!amount.isPositive()) {
      throw new Error("Payment amount must be greater than zero");
    }

    const currentPaid = Money.fromDecimal(this.props.paidAmount);
    const currentOutstanding = Money.fromDecimal(this.props.outstandingAmount);

    if (amount.greaterThan(currentOutstanding)) {
      throw new Error(
        `Payment amount (${amount.toFixed(2)}) exceeds outstanding invoice balance (${currentOutstanding.toFixed(2)})`,
      );
    }

    const newPaid = currentPaid.add(amount);
    const newOutstanding = currentOutstanding.subtract(amount);

    this.props.paidAmount = newPaid.toFixed(2);
    this.props.outstandingAmount = newOutstanding.toFixed(2);

    if (newOutstanding.isZero()) {
      this.props.paymentStatus = PURCHASE_INVOICE_STATUS.PAID;
    } else {
      this.props.paymentStatus = PURCHASE_INVOICE_STATUS.PARTIAL;
    }

    this.props.updatedAt = new Date();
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
  public get invoiceNumber(): string {
    return this.props.invoiceNumber;
  }
  public get supplierInvoiceNumber(): string {
    return this.props.supplierInvoiceNumber;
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
  public get branchCode(): string | undefined {
    return this.props.branchCode;
  }
  public get goodsReceiptId(): string | null | undefined {
    return this.props.goodsReceiptId;
  }
  public get grnNumber(): string | undefined {
    return this.props.grnNumber;
  }
  public get invoiceDate(): string {
    return this.props.invoiceDate;
  }
  public get dueDate(): string {
    return this.props.dueDate;
  }
  public get subtotalAmount(): string {
    return this.props.subtotalAmount;
  }
  public get freightAmount(): string {
    return this.props.freightAmount;
  }
  public get totalAmount(): string {
    return this.props.totalAmount;
  }
  public get paidAmount(): string {
    return this.props.paidAmount;
  }
  public get outstandingAmount(): string {
    return this.props.outstandingAmount;
  }
  public get paymentStatus(): PurchaseInvoiceProps["paymentStatus"] {
    return this.props.paymentStatus;
  }
  public get journalEntryId(): string | null | undefined {
    return this.props.journalEntryId;
  }
  public get items(): PurchaseInvoiceItemProps[] {
    return [...this.props.items];
  }
  public get createdAt(): Date {
    return this.props.createdAt;
  }
  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  public toJSON(): PurchaseInvoiceProps {
    return {
      ...this.props,
      items: this.props.items.map((i) => ({ ...i })),
    };
  }
}
