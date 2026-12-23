import { Money } from "@occd/contracts";
import { type InventoryValuationProps } from "./inventory-valuation.types.js";

/**
 * Inventory Valuation Aggregate Root
 * Implements Moving Weighted Average Cost (AVCO) per branch per product variant.
 */
export class InventoryValuation {
  private props: InventoryValuationProps;

  constructor(props: InventoryValuationProps) {
    this.props = { ...props };
    this.validate();
  }

  public static create(
    params: Omit<InventoryValuationProps, "id" | "updatedAt"> & { id?: string },
  ): InventoryValuation {
    return new InventoryValuation({
      ...params,
      id: params.id ?? crypto.randomUUID(),
      updatedAt: new Date(),
    });
  }

  public validate(): void {
    if (!this.props.id) {
      throw new Error("Inventory Valuation ID is required");
    }
    if (!this.props.branchId) {
      throw new Error("Branch ID is required");
    }
    if (!this.props.variantId) {
      throw new Error("Variant ID is required");
    }
    if (this.props.quantityOnHand < 0) {
      throw new Error("Quantity on hand cannot be negative");
    }

    const totalVal = Money.fromDecimal(this.props.totalCostValue);
    if (totalVal.isNegative()) {
      throw new Error("Total cost value cannot be negative");
    }

    if (
      this.props.quantityOnHand === 0 &&
      (!totalVal.isZero() || this.props.averageUnitCost !== "0.0000")
    ) {
      // Normalize zero inventory
      this.props.totalCostValue = "0.00";
      this.props.averageUnitCost = "0.0000";
    }
  }

  /**
   * Capitalizes new stock intake into moving weighted average cost (AVCO).
   * Formula:
   *   New Qty = Current Qty + In Qty
   *   New Val = Current Val + In Val
   *   New AVCO = New Val / New Qty
   */
  public recordIntake(quantity: number, totalLandedCost: Money): void {
    if (quantity <= 0) {
      throw new Error("Intake quantity must be greater than zero");
    }
    if (totalLandedCost.isNegative()) {
      throw new Error("Total landed cost cannot be negative");
    }

    const currentVal = Money.fromDecimal(this.props.totalCostValue);
    const newQty = this.props.quantityOnHand + quantity;
    const newVal = currentVal.add(totalLandedCost);

    const newValInEtb = Number(newVal.toMinorUnits()) / 100;
    const newAvco = (newValInEtb / newQty).toFixed(4);

    this.props.quantityOnHand = newQty;
    this.props.totalCostValue = newVal.toFixed(2);
    this.props.averageUnitCost = newAvco;
    this.props.updatedAt = new Date();
  }

  /**
   * Depletes stock and calculates exact Cost of Goods Sold (COGS).
   * If entire inventory is issued, zeroes out remaining cost to prevent lingering pennies.
   */
  public recordIssuance(quantity: number): Money {
    if (quantity <= 0) {
      throw new Error("Issued quantity must be greater than zero");
    }
    if (quantity > this.props.quantityOnHand) {
      throw new Error(
        `Insufficient inventory for valuation issuance. Available: ${this.props.quantityOnHand}, Requested: ${quantity}`,
      );
    }

    if (quantity === this.props.quantityOnHand) {
      // Complete inventory clearance: release all remaining cost as COGS
      const cogs = Money.fromDecimal(this.props.totalCostValue);
      this.props.quantityOnHand = 0;
      this.props.totalCostValue = "0.00";
      this.props.averageUnitCost = "0.0000";
      this.props.updatedAt = new Date();
      return cogs;
    }

    // Partial issuance: COGS = Round(quantity * AVCO)
    const avco = parseFloat(this.props.averageUnitCost);
    const cogsDecimal = (quantity * avco).toFixed(2);
    const cogs = Money.fromDecimal(cogsDecimal);

    const currentVal = Money.fromDecimal(this.props.totalCostValue);
    const newVal = currentVal.subtract(cogs);

    this.props.quantityOnHand -= quantity;
    this.props.totalCostValue = newVal.toFixed(2);
    // Keep averageUnitCost unchanged during stock issuance
    this.props.updatedAt = new Date();

    return cogs;
  }

  // Getters
  public get id(): string {
    return this.props.id;
  }
  public get branchId(): string {
    return this.props.branchId;
  }
  public get variantId(): string {
    return this.props.variantId;
  }
  public get quantityOnHand(): number {
    return this.props.quantityOnHand;
  }
  public get totalCostValue(): string {
    return this.props.totalCostValue;
  }
  public get averageUnitCost(): string {
    return this.props.averageUnitCost;
  }
  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  public toJSON(): InventoryValuationProps {
    return { ...this.props };
  }
}
