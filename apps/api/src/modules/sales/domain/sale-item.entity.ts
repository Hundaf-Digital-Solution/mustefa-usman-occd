import { type SaleItemProps } from "./sales.types.js";

export class SaleItem {
  private props: SaleItemProps;

  constructor(props: SaleItemProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(
    params: Omit<SaleItemProps, "id" | "subtotal" | "createdAt"> & {
      id?: string;
      subtotal?: string;
    },
  ): SaleItem {
    const qty = params.quantity;
    const price = parseFloat(params.unitPrice);
    const calculatedSubtotal = (qty * price).toFixed(2);

    return new SaleItem({
      ...params,
      id: params.id ?? crypto.randomUUID(),
      subtotal: params.subtotal ?? calculatedSubtotal,
      createdAt: new Date(),
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("SaleItem ID is required");
    }
    if (!this.props.saleId) {
      throw new Error("SaleItem saleId is required");
    }
    if (!this.props.variantId) {
      throw new Error("SaleItem variantId is required");
    }
    if (!Number.isInteger(this.props.quantity) || this.props.quantity <= 0) {
      throw new Error(
        "SaleItem quantity must be a positive integer (Base Units)",
      );
    }
    const unitPrice = parseFloat(this.props.unitPrice);
    if (isNaN(unitPrice) || unitPrice < 0) {
      throw new Error("SaleItem unitPrice must be non-negative");
    }
    const subtotal = parseFloat(this.props.subtotal);
    if (isNaN(subtotal) || subtotal < 0) {
      throw new Error("SaleItem subtotal must be non-negative");
    }
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get saleId(): string {
    return this.props.saleId;
  }
  public get variantId(): string {
    return this.props.variantId;
  }
  public get quantity(): number {
    return this.props.quantity;
  }
  public get unitPrice(): string {
    return this.props.unitPrice;
  }
  public get subtotal(): string {
    return this.props.subtotal;
  }
  public get createdAt(): Date | undefined {
    return this.props.createdAt;
  }

  public toJSON(): SaleItemProps {
    return { ...this.props };
  }
}
