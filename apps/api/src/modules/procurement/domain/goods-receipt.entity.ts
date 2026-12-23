import { GOODS_RECEIPT_STATUS, type GoodsReceiptStatus } from "@occd/config";
import { Money } from "@occd/contracts";
import {
  type GoodsReceiptProps,
  type GoodsReceiptItemProps,
} from "./goods-receipt.types.js";

export class GoodsReceipt {
  private props: GoodsReceiptProps;

  constructor(props: GoodsReceiptProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(
    params: Omit<
      GoodsReceiptProps,
      "id" | "status" | "createdAt" | "updatedAt"
    > & {
      id?: string;
      status?: GoodsReceiptStatus;
    },
  ): GoodsReceipt {
    const now = new Date();
    const grnId = params.id ?? crypto.randomUUID();

    const items: GoodsReceiptItemProps[] = params.items.map((item) => ({
      ...item,
      id: item.id ?? crypto.randomUUID(),
      goodsReceiptId: grnId,
      quantityAccepted: item.quantityAccepted,
      quantityRejected: item.quantityRejected ?? 0,
      createdAt: item.createdAt ?? now,
      updatedAt: item.updatedAt ?? now,
    }));

    return new GoodsReceipt({
      ...params,
      id: grnId,
      status: params.status ?? GOODS_RECEIPT_STATUS.RECEIVED,
      items,
      createdAt: now,
      updatedAt: now,
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Goods Receipt ID is required");
    }
    if (!this.props.grnNumber) {
      throw new Error("GRN number is required");
    }
    if (!this.props.purchaseOrderId) {
      throw new Error("Purchase Order ID is required");
    }
    if (!this.props.supplierId) {
      throw new Error("Supplier ID is required");
    }
    if (!this.props.branchId) {
      throw new Error("Branch ID is required");
    }
    if (!this.props.receivedDate) {
      throw new Error("Received date is required");
    }
    if (!this.props.items || this.props.items.length === 0) {
      throw new Error("Goods receipt must contain at least one line item");
    }

    let totalAccepted = 0;

    for (const item of this.props.items) {
      if (!item.variantId) {
        throw new Error("Variant ID is required for each receipt item");
      }
      if (item.quantityAccepted < 0) {
        throw new Error("Accepted quantity cannot be negative");
      }
      if (item.quantityRejected < 0) {
        throw new Error("Rejected quantity cannot be negative");
      }
      if (item.quantityAccepted === 0 && item.quantityRejected === 0) {
        throw new Error(
          "Line item must have either accepted or rejected quantity",
        );
      }

      const unitCost = Money.fromDecimal(item.unitCost);
      if (unitCost.isNegative() || unitCost.isZero()) {
        throw new Error("Unit cost must be greater than zero");
      }

      totalAccepted += item.quantityAccepted;
    }

    if (totalAccepted === 0) {
      throw new Error("Goods receipt must have at least one accepted item");
    }
  }

  public cancel(_reason?: string): void {
    if (this.props.status === GOODS_RECEIPT_STATUS.CANCELLED) {
      throw new Error("Goods receipt is already cancelled");
    }
    this.props.status = GOODS_RECEIPT_STATUS.CANCELLED;
    this.props.updatedAt = new Date();
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get grnNumber(): string {
    return this.props.grnNumber;
  }
  public get purchaseOrderId(): string {
    return this.props.purchaseOrderId;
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
  public get supplierDeliveryNote(): string | null {
    return this.props.supplierDeliveryNote ?? null;
  }
  public get receivedDate(): string {
    return this.props.receivedDate;
  }
  public get receivedByUserId(): string | null {
    return this.props.receivedByUserId ?? null;
  }
  public get receivedByName(): string | undefined {
    return this.props.receivedByName;
  }
  public get status(): GoodsReceiptStatus {
    return this.props.status;
  }
  public get items(): GoodsReceiptItemProps[] {
    return [...this.props.items];
  }
  public get createdAt(): Date {
    return this.props.createdAt;
  }
  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  public toJSON(): GoodsReceiptProps {
    return {
      ...this.props,
      items: this.props.items.map((item) => ({ ...item })),
    };
  }
}
