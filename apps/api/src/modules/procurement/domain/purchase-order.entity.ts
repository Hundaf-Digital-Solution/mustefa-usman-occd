import { PURCHASE_ORDER_STATUS, type PurchaseOrderStatus } from "@occd/config";
import { Money } from "@occd/contracts";
import {
  type PurchaseOrderProps,
  type PurchaseOrderItemProps,
} from "./purchase-order.types.js";

export class PurchaseOrder {
  private props: PurchaseOrderProps;

  constructor(props: PurchaseOrderProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(
    params: Omit<
      PurchaseOrderProps,
      | "id"
      | "status"
      | "totalQuantity"
      | "totalAmount"
      | "createdAt"
      | "updatedAt"
    > & {
      id?: string;
      status?: PurchaseOrderStatus;
    },
  ): PurchaseOrder {
    const now = new Date();
    const poId = params.id ?? crypto.randomUUID();

    let totalQty = 0;
    let totalAmt = Money.zero();

    const items: PurchaseOrderItemProps[] = params.items.map((item) => {
      const lineCost = Money.fromDecimal(item.unitCost);
      const subtotal = lineCost.multiply(item.quantityOrdered);
      totalQty += item.quantityOrdered;
      totalAmt = totalAmt.add(subtotal);

      return {
        ...item,
        id: item.id ?? crypto.randomUUID(),
        purchaseOrderId: poId,
        quantityReceived: item.quantityReceived ?? 0,
        subtotal: subtotal.toFixed(2),
        createdAt: item.createdAt ?? now,
        updatedAt: item.updatedAt ?? now,
      };
    });

    return new PurchaseOrder({
      ...params,
      id: poId,
      status: params.status ?? PURCHASE_ORDER_STATUS.DRAFT,
      totalQuantity: totalQty,
      totalAmount: totalAmt.toFixed(2),
      items,
      createdAt: now,
      updatedAt: now,
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Purchase Order ID is required");
    }
    if (!this.props.poNumber) {
      throw new Error("PO Number is required");
    }
    if (!this.props.supplierId) {
      throw new Error("Supplier ID is required");
    }
    if (!this.props.branchId) {
      throw new Error("Branch ID is required");
    }
    if (!this.props.orderDate) {
      throw new Error("Order date is required");
    }
    if (!this.props.items || this.props.items.length === 0) {
      throw new Error("Purchase order must contain at least one line item");
    }

    let calculatedQty = 0;
    let calculatedAmt = Money.zero();

    for (const item of this.props.items) {
      if (!item.variantId) {
        throw new Error("Variant ID is required for each line item");
      }
      if (item.quantityOrdered <= 0) {
        throw new Error("Ordered quantity must be greater than zero");
      }
      if (item.quantityReceived < 0) {
        throw new Error("Received quantity cannot be negative");
      }

      const unitCost = Money.fromDecimal(item.unitCost);
      if (unitCost.isNegative() || unitCost.isZero()) {
        throw new Error("Unit cost must be greater than zero");
      }

      const expectedSubtotal = unitCost.multiply(item.quantityOrdered);
      calculatedQty += item.quantityOrdered;
      calculatedAmt = calculatedAmt.add(expectedSubtotal);
    }

    this.props.totalQuantity = calculatedQty;
    this.props.totalAmount = calculatedAmt.toFixed(2);
  }

  public submit(): void {
    if (this.props.status !== PURCHASE_ORDER_STATUS.DRAFT) {
      throw new Error(
        `Cannot submit purchase order in ${this.props.status} status`,
      );
    }
    this.props.status = PURCHASE_ORDER_STATUS.SUBMITTED;
    this.props.updatedAt = new Date();
  }

  public approve(approvedByUserId: string): void {
    if (
      this.props.status !== PURCHASE_ORDER_STATUS.DRAFT &&
      this.props.status !== PURCHASE_ORDER_STATUS.SUBMITTED
    ) {
      throw new Error(
        `Cannot approve purchase order in ${this.props.status} status`,
      );
    }
    this.props.status = PURCHASE_ORDER_STATUS.APPROVED;
    this.props.approvedByUserId = approvedByUserId;
    this.props.approvedAt = new Date().toISOString();
    this.props.updatedAt = new Date();
  }

  public recordReceipt(variantId: string, quantity: number): void {
    if (
      this.props.status !== PURCHASE_ORDER_STATUS.APPROVED &&
      this.props.status !== PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED
    ) {
      throw new Error(
        `Cannot receive goods for purchase order in ${this.props.status} status`,
      );
    }

    const item = this.props.items.find((i) => i.variantId === variantId);
    if (!item) {
      throw new Error(`Variant ${variantId} is not in this purchase order`);
    }

    if (quantity <= 0) {
      throw new Error("Received quantity must be greater than zero");
    }

    item.quantityReceived += quantity;
    item.updatedAt = new Date();

    // Check overall completion
    const allFullyReceived = this.props.items.every(
      (i) => i.quantityReceived >= i.quantityOrdered,
    );

    this.props.status = allFullyReceived
      ? PURCHASE_ORDER_STATUS.FULLY_RECEIVED
      : PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED;
    this.props.updatedAt = new Date();
  }

  public cancel(reason?: string): void {
    if (
      this.props.status === PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED ||
      this.props.status === PURCHASE_ORDER_STATUS.FULLY_RECEIVED
    ) {
      throw new Error(
        `Cannot cancel purchase order with received goods (status: ${this.props.status})`,
      );
    }
    this.props.status = PURCHASE_ORDER_STATUS.CANCELLED;
    if (reason) {
      this.props.notes = this.props.notes
        ? `${this.props.notes} [Cancelled: ${reason}]`
        : `Cancelled: ${reason}`;
    }
    this.props.updatedAt = new Date();
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get poNumber(): string {
    return this.props.poNumber;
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
  public get branchCode(): string | undefined {
    return this.props.branchCode;
  }
  public get branchName(): string | undefined {
    return this.props.branchName;
  }
  public get status(): PurchaseOrderStatus {
    return this.props.status;
  }
  public get orderDate(): string {
    return this.props.orderDate;
  }
  public get expectedDeliveryDate(): string | null {
    return this.props.expectedDeliveryDate ?? null;
  }
  public get totalQuantity(): number {
    return this.props.totalQuantity;
  }
  public get totalAmount(): string {
    return this.props.totalAmount;
  }
  public get notes(): string | null {
    return this.props.notes ?? null;
  }
  public get createdByUserId(): string | null {
    return this.props.createdByUserId ?? null;
  }
  public get createdByName(): string | undefined {
    return this.props.createdByName;
  }
  public get approvedByUserId(): string | null {
    return this.props.approvedByUserId ?? null;
  }
  public get approvedByName(): string | undefined {
    return this.props.approvedByName;
  }
  public get approvedAt(): string | null {
    return this.props.approvedAt ?? null;
  }
  public get items(): PurchaseOrderItemProps[] {
    return [...this.props.items];
  }
  public get createdAt(): Date {
    return this.props.createdAt;
  }
  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  public toJSON(): PurchaseOrderProps {
    return {
      ...this.props,
      items: this.props.items.map((item) => ({ ...item })),
    };
  }
}
