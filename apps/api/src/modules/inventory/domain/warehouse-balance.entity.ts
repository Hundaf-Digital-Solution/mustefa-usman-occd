import { randomUUID } from "node:crypto";
import { type CrateBreakdown } from "@occd/contracts";
import {
  ValidationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";
import {
  WarehouseBalancePrimitive,
  calculateCrateBreakdown,
} from "./inventory.types.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CreateWarehouseBalanceProps {
  id?: string;
  branchId: string;
  variantId: string;
  quantityOnHand?: number;
  quantityReserved?: number;
  updatedAt?: Date;
}

/**
 * Warehouse Inventory Balance Domain Entity
 *
 * Encapsulates real-time stock balance for a given (branchId, variantId) pair.
 * Enforces intrinsic business invariants: non-negative physical stock, reservation caps,
 * and base-unit crate projections.
 */
export class WarehouseInventoryBalanceEntity {
  private constructor(
    private readonly _id: string,
    private readonly _branchId: string,
    private readonly _variantId: string,
    private _quantityOnHand: number,
    private _quantityReserved: number,
    private _updatedAt: Date,
  ) {}

  /**
   * Factory method to construct a new Warehouse Inventory Balance with validation
   */
  public static create(
    props: CreateWarehouseBalanceProps,
  ): WarehouseInventoryBalanceEntity {
    const id = props.id || randomUUID();
    const branchId = props.branchId?.trim();
    const variantId = props.variantId?.trim();
    const quantityOnHand = props.quantityOnHand ?? 0;
    const quantityReserved = props.quantityReserved ?? 0;
    const updatedAt = props.updatedAt ?? new Date();

    WarehouseInventoryBalanceEntity.validateId(id, "Balance ID");
    WarehouseInventoryBalanceEntity.validateId(branchId, "Branch ID");
    WarehouseInventoryBalanceEntity.validateId(variantId, "Variant ID");
    WarehouseInventoryBalanceEntity.validateQuantities(
      quantityOnHand,
      quantityReserved,
    );

    return new WarehouseInventoryBalanceEntity(
      id,
      branchId,
      variantId,
      quantityOnHand,
      quantityReserved,
      updatedAt,
    );
  }

  /**
   * Reconstitutes an existing entity from persistent storage (skips new ID generation)
   */
  public static reconstitute(
    primitive: WarehouseBalancePrimitive,
  ): WarehouseInventoryBalanceEntity {
    WarehouseInventoryBalanceEntity.validateId(primitive.id, "Balance ID");
    WarehouseInventoryBalanceEntity.validateId(primitive.branchId, "Branch ID");
    WarehouseInventoryBalanceEntity.validateId(
      primitive.variantId,
      "Variant ID",
    );
    WarehouseInventoryBalanceEntity.validateQuantities(
      primitive.quantityOnHand,
      primitive.quantityReserved,
    );

    return new WarehouseInventoryBalanceEntity(
      primitive.id,
      primitive.branchId,
      primitive.variantId,
      primitive.quantityOnHand,
      primitive.quantityReserved,
      primitive.updatedAt,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }

  public get branchId(): string {
    return this._branchId;
  }

  public get variantId(): string {
    return this._variantId;
  }

  public get quantityOnHand(): number {
    return this._quantityOnHand;
  }

  public get quantityReserved(): number {
    return this._quantityReserved;
  }

  public get availableQuantity(): number {
    return this._quantityOnHand - this._quantityReserved;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  /**
   * Applies an inventory delta (positive for stock receipt/adjustment add, negative for issuance/adjustment subtract).
   * Enforces that quantity on hand cannot become negative and cannot drop below active reservations.
   */
  public applyDelta(delta: number): void {
    if (!Number.isInteger(delta)) {
      throw new ValidationError(
        `Quantity delta must be an integer. Received: ${delta}`,
      );
    }
    if (delta === 0) {
      throw new ValidationError("Quantity delta cannot be zero");
    }

    const nextQuantityOnHand = this._quantityOnHand + delta;

    if (nextQuantityOnHand < 0) {
      throw new BusinessRuleError(
        `Insufficient stock: balance cannot become negative. Current on hand: ${this._quantityOnHand}, requested delta: ${delta}`,
      );
    }

    if (nextQuantityOnHand < this._quantityReserved) {
      throw new BusinessRuleError(
        `Cannot reduce stock below active reservations. Resulting on hand: ${nextQuantityOnHand}, reserved: ${this._quantityReserved}`,
      );
    }

    this._quantityOnHand = nextQuantityOnHand;
    this._updatedAt = new Date();
  }

  /**
   * Reserves physical stock (e.g. staged for vehicle loading).
   * Enforces that reservation amount does not exceed available unreserved stock.
   */
  public reserve(amount: number): void {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new ValidationError(
        `Reservation amount must be a positive integer. Received: ${amount}`,
      );
    }

    if (amount > this.availableQuantity) {
      throw new BusinessRuleError(
        `Insufficient available stock to reserve. Available: ${this.availableQuantity}, requested: ${amount}`,
      );
    }

    this._quantityReserved += amount;
    this._updatedAt = new Date();
  }

  /**
   * Releases previously reserved physical stock back to available stock.
   */
  public releaseReservation(amount: number): void {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new ValidationError(
        `Release amount must be a positive integer. Received: ${amount}`,
      );
    }

    if (amount > this._quantityReserved) {
      throw new BusinessRuleError(
        `Cannot release more stock than currently reserved. Currently reserved: ${this._quantityReserved}, release amount: ${amount}`,
      );
    }

    this._quantityReserved -= amount;
    this._updatedAt = new Date();
  }

  /**
   * Fulfills a reservation by physically dispatching the stock (reduces both on hand and reserved).
   */
  public fulfillReservation(amount: number): void {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new ValidationError(
        `Fulfillment amount must be a positive integer. Received: ${amount}`,
      );
    }

    if (amount > this._quantityReserved) {
      throw new BusinessRuleError(
        `Cannot fulfill more stock than currently reserved. Currently reserved: ${this._quantityReserved}, fulfillment: ${amount}`,
      );
    }
    if (amount > this._quantityOnHand) {
      throw new BusinessRuleError(
        `Cannot fulfill more stock than on hand. On hand: ${this._quantityOnHand}, fulfillment: ${amount}`,
      );
    }

    this._quantityOnHand -= amount;
    this._quantityReserved -= amount;
    this._updatedAt = new Date();
  }

  /**
   * Projects the current balance into physical crates + loose units based on variant packaging conversion
   */
  public getCrateBreakdown(unitsPerCrate: number): CrateBreakdown {
    return calculateCrateBreakdown(this._quantityOnHand, unitsPerCrate);
  }

  /**
   * Converts the domain entity to its serializable persistence primitive
   */
  public toPrimitives(): WarehouseBalancePrimitive {
    return {
      id: this._id,
      branchId: this._branchId,
      variantId: this._variantId,
      quantityOnHand: this._quantityOnHand,
      quantityReserved: this._quantityReserved,
      updatedAt: this._updatedAt,
    };
  }

  // Domain Invariant Validation Helpers
  private static validateId(
    id: string | undefined | null,
    fieldName: string,
  ): void {
    if (!id || !UUID_REGEX.test(id)) {
      throw new ValidationError(
        `${fieldName} must be a valid RFC 4122 UUID. Received: ${id}`,
      );
    }
  }

  private static validateQuantities(
    quantityOnHand: number,
    quantityReserved: number,
  ): void {
    if (!Number.isInteger(quantityOnHand) || quantityOnHand < 0) {
      throw new ValidationError(
        `Quantity on hand must be a non-negative integer. Received: ${quantityOnHand}`,
      );
    }
    if (!Number.isInteger(quantityReserved) || quantityReserved < 0) {
      throw new ValidationError(
        `Quantity reserved must be a non-negative integer. Received: ${quantityReserved}`,
      );
    }
    if (quantityOnHand < quantityReserved) {
      throw new ValidationError(
        `Quantity on hand (${quantityOnHand}) cannot be less than quantity reserved (${quantityReserved})`,
      );
    }
  }
}
