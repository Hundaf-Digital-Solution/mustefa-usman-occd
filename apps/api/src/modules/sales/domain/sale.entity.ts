import {
  type SaleProps,
  type SaleItemProps,
  type PaymentStatus,
} from "./sales.types.js";
import { SaleItem } from "./sale-item.entity.js";

export class Sale {
  private props: SaleProps;
  private items: SaleItem[] = [];

  constructor(props: SaleProps, items?: SaleItem[]) {
    this.props = { ...props };
    if (items) {
      this.items = [...items];
    } else if (props.items) {
      this.items = props.items.map((i) =>
        i instanceof SaleItem ? i : new SaleItem(i),
      );
    }
    this.validate();
  }

  public static create(
    params: Omit<
      SaleProps,
      | "id"
      | "totalAmount"
      | "netAmount"
      | "outstandingAmount"
      | "paymentStatus"
      | "createdAt"
      | "updatedAt"
      | "items"
    > & {
      id?: string;
      items: Array<Omit<SaleItemProps, "id" | "saleId" | "subtotal">>;
    },
  ): Sale {
    const saleId = params.id ?? crypto.randomUUID();
    const now = new Date();

    // Instantiate sale line items
    const saleItems = params.items.map((item) =>
      SaleItem.create({
        ...item,
        saleId,
      }),
    );

    // Calculate total from line items
    const total = saleItems.reduce(
      (acc, item) => acc + parseFloat(item.subtotal),
      0,
    );
    const discount = parseFloat(params.discountAmount ?? "0.00");
    const net = Math.max(0, total - discount);
    const paid = parseFloat(params.paidAmount ?? "0.00");

    if (paid > net) {
      throw new Error(
        `Paid amount (${paid.toFixed(2)} ETB) cannot exceed net amount (${net.toFixed(2)} ETB)`,
      );
    }

    const outstanding = Math.max(0, net - paid);

    let status: PaymentStatus = "PENDING";
    if (outstanding <= 0.001) {
      status = "PAID";
    } else if (paid > 0.001) {
      status = "PARTIAL";
    }

    const sale = new Sale(
      {
        id: saleId,
        saleNumber: params.saleNumber,
        branchId: params.branchId,
        channel: params.channel,
        vehicleId: params.vehicleId,
        driverId: params.driverId,
        soldByUserId: params.soldByUserId,
        customerId: params.customerId,
        notes: params.notes,
        totalAmount: total.toFixed(2),
        discountAmount: discount.toFixed(2),
        netAmount: net.toFixed(2),
        paidAmount: paid.toFixed(2),
        outstandingAmount: outstanding.toFixed(2),
        paymentStatus: status,
        createdAt: now,
        updatedAt: now,
      },
      saleItems,
    );

    return sale;
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Sale ID is required");
    }
    if (!this.props.saleNumber) {
      throw new Error("Sale number is required");
    }
    if (!this.props.branchId) {
      throw new Error("Sale branch ID is required");
    }
    if (!this.props.customerId) {
      throw new Error("Sale customer ID is required");
    }
    if (!this.props.soldByUserId) {
      throw new Error("Sale soldByUserId is required");
    }

    // Channel specific validations
    if (this.props.channel === "VEHICLE") {
      if (!this.props.vehicleId) {
        throw new Error("Vehicle ID is required for vehicle route sales");
      }
      if (!this.props.driverId) {
        throw new Error("Driver ID is required for vehicle route sales");
      }
    } else if (this.props.channel === "BRANCH_COUNTER") {
      if (this.props.vehicleId) {
        throw new Error("Vehicle ID must not be set for branch counter sales");
      }
    }

    if (this.items.length === 0) {
      throw new Error("Sale must contain at least one line item");
    }

    const total = parseFloat(this.props.totalAmount);
    const net = parseFloat(this.props.netAmount);
    const paid = parseFloat(this.props.paidAmount ?? "0.00");
    const outstanding = parseFloat(this.props.outstandingAmount);

    if (isNaN(total) || total < 0) {
      throw new Error("Sale total amount must be non-negative");
    }
    if (isNaN(net) || net < 0) {
      throw new Error("Sale net amount must be non-negative");
    }
    if (isNaN(paid) || paid < 0) {
      throw new Error("Sale paid amount must be non-negative");
    }
    if (isNaN(outstanding) || outstanding < 0) {
      throw new Error("Sale outstanding amount must be non-negative");
    }
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get saleNumber(): string {
    return this.props.saleNumber;
  }
  public get branchId(): string {
    return this.props.branchId;
  }
  public get channel(): SaleProps["channel"] {
    return this.props.channel;
  }
  public get vehicleId(): string | null {
    return this.props.vehicleId ?? null;
  }
  public get driverId(): string | null {
    return this.props.driverId ?? null;
  }
  public get soldByUserId(): string {
    return this.props.soldByUserId;
  }
  public get customerId(): string {
    return this.props.customerId;
  }
  public get totalAmount(): string {
    return this.props.totalAmount;
  }
  public get discountAmount(): string {
    return this.props.discountAmount ?? "0.00";
  }
  public get netAmount(): string {
    return this.props.netAmount;
  }
  public get paidAmount(): string {
    return this.props.paidAmount ?? "0.00";
  }
  public get outstandingAmount(): string {
    return this.props.outstandingAmount;
  }
  public get paymentStatus(): PaymentStatus {
    return this.props.paymentStatus;
  }
  public get notes(): string | null {
    return this.props.notes ?? null;
  }
  public get createdAt(): Date | undefined {
    return this.props.createdAt;
  }
  public get updatedAt(): Date | undefined {
    return this.props.updatedAt;
  }
  public get lineItems(): SaleItem[] {
    return [...this.items];
  }

  public recordPayment(amount: number): void {
    if (amount <= 0) {
      throw new Error("Payment amount must be greater than zero");
    }
    const currentPaid = parseFloat(this.props.paidAmount ?? "0.00");
    const currentOutstanding = parseFloat(this.props.outstandingAmount);

    if (amount > currentOutstanding + 0.001) {
      throw new Error(
        `Payment amount (${amount.toFixed(2)} ETB) exceeds outstanding balance (${currentOutstanding.toFixed(2)} ETB)`,
      );
    }

    const newPaid = currentPaid + amount;
    const newOutstanding = Math.max(0, currentOutstanding - amount);

    this.props.paidAmount = newPaid.toFixed(2);
    this.props.outstandingAmount = newOutstanding.toFixed(2);

    if (newOutstanding <= 0.001) {
      this.props.paymentStatus = "PAID";
    } else {
      this.props.paymentStatus = "PARTIAL";
    }

    this.props.updatedAt = new Date();
  }

  public toJSON(): SaleProps {
    return {
      ...this.props,
      items: this.items.map((i) => i.toJSON()),
    };
  }
}
