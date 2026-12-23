import { type PaymentProps, type PaymentMethod } from "./sales.types.js";

export class Payment {
  private props: PaymentProps;

  constructor(props: PaymentProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(
    params: Omit<PaymentProps, "id" | "createdAt" | "paymentDate"> & {
      id?: string;
      paymentDate?: Date;
    },
  ): Payment {
    const now = new Date();
    return new Payment({
      ...params,
      id: params.id ?? crypto.randomUUID(),
      paymentDate: params.paymentDate ?? now,
      createdAt: now,
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Payment ID is required");
    }
    if (!this.props.paymentNumber) {
      throw new Error("Payment number is required");
    }
    if (!this.props.customerId) {
      throw new Error("Payment customer ID is required");
    }
    if (!this.props.branchId) {
      throw new Error("Payment branch ID is required");
    }
    if (!this.props.receivedByUserId) {
      throw new Error("Payment receivedByUserId is required");
    }
    const amount = parseFloat(this.props.amount);
    if (isNaN(amount) || amount <= 0) {
      throw new Error("Payment amount must be greater than zero");
    }
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get paymentNumber(): string {
    return this.props.paymentNumber;
  }
  public get saleId(): string | null {
    return this.props.saleId ?? null;
  }
  public get customerId(): string {
    return this.props.customerId;
  }
  public get branchId(): string {
    return this.props.branchId;
  }
  public get receivedByUserId(): string {
    return this.props.receivedByUserId;
  }
  public get amount(): string {
    return this.props.amount;
  }
  public get paymentMethod(): PaymentMethod {
    return this.props.paymentMethod;
  }
  public get transactionReference(): string | null {
    return this.props.transactionReference ?? null;
  }
  public get notes(): string | null {
    return this.props.notes ?? null;
  }
  public get paymentDate(): Date | undefined {
    return this.props.paymentDate;
  }
  public get createdAt(): Date | undefined {
    return this.props.createdAt;
  }

  public toJSON(): PaymentProps {
    return { ...this.props };
  }
}
