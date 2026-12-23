import { randomUUID } from "node:crypto";
import { type CrateBreakdown } from "@occd/contracts";
import {
  ValidationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";
import {
  VehicleBalancePrimitive,
  calculateCrateBreakdown,
} from "./fleet.types.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CreateVehicleBalanceProps {
  id?: string;
  vehicleId: string;
  variantId: string;
  quantityOnHand?: number;
  updatedAt?: Date;
}

/**
 * Vehicle Inventory Balance Domain Entity
 *
 * Encapsulates real-time mobile stock balance for a given (vehicleId, variantId) pair.
 * Enforces intrinsic business invariants: non-negative physical stock in integer Base Units,
 * overdraft prevention, and dynamic crate breakdown projections.
 */
export class VehicleInventoryBalanceEntity {
  private constructor(
    private readonly _id: string,
    private readonly _vehicleId: string,
    private readonly _variantId: string,
    private _quantityOnHand: number,
    private _updatedAt: Date,
  ) {}

  /**
   * Factory method to construct a new Vehicle Inventory Balance with validation
   */
  public static create(
    props: CreateVehicleBalanceProps,
  ): VehicleInventoryBalanceEntity {
    const id = props.id || randomUUID();
    const vehicleId = props.vehicleId?.trim();
    const variantId = props.variantId?.trim();
    const quantityOnHand = props.quantityOnHand ?? 0;
    const updatedAt = props.updatedAt ?? new Date();

    VehicleInventoryBalanceEntity.validateId(id, "Balance ID");
    VehicleInventoryBalanceEntity.validateId(vehicleId, "Vehicle ID");
    VehicleInventoryBalanceEntity.validateId(variantId, "Variant ID");
    VehicleInventoryBalanceEntity.validateQuantityOnHand(quantityOnHand);

    return new VehicleInventoryBalanceEntity(
      id,
      vehicleId,
      variantId,
      quantityOnHand,
      updatedAt,
    );
  }

  /**
   * Reconstitutes an existing entity from persistent storage
   */
  public static reconstitute(
    primitive: VehicleBalancePrimitive,
  ): VehicleInventoryBalanceEntity {
    VehicleInventoryBalanceEntity.validateId(primitive.id, "Balance ID");
    VehicleInventoryBalanceEntity.validateId(primitive.vehicleId, "Vehicle ID");
    VehicleInventoryBalanceEntity.validateId(primitive.variantId, "Variant ID");
    VehicleInventoryBalanceEntity.validateQuantityOnHand(
      primitive.quantityOnHand,
    );

    return new VehicleInventoryBalanceEntity(
      primitive.id,
      primitive.vehicleId,
      primitive.variantId,
      primitive.quantityOnHand,
      primitive.updatedAt,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }

  public get vehicleId(): string {
    return this._vehicleId;
  }

  public get variantId(): string {
    return this._variantId;
  }

  public get quantityOnHand(): number {
    return this._quantityOnHand;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  /**
   * Applies an inventory delta (positive for stock loading or returned sale, negative for dispatch/sale/unload).
   * Enforces that vehicle stock on hand cannot become negative.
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
        `Insufficient mobile stock: vehicle balance cannot become negative. Current on hand: ${this._quantityOnHand} base units, requested delta: ${delta}`,
      );
    }

    this._quantityOnHand = nextQuantityOnHand;
    this._updatedAt = new Date();
  }

  /**
   * Credits mobile inventory balance (increases stock)
   */
  public credit(amount: number): void {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new ValidationError(
        `Credit amount must be a positive integer. Received: ${amount}`,
      );
    }
    this.applyDelta(amount);
  }

  /**
   * Debits mobile inventory balance (decreases stock)
   */
  public debit(amount: number): void {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new ValidationError(
        `Debit amount must be a positive integer. Received: ${amount}`,
      );
    }
    this.applyDelta(-amount);
  }

  /**
   * Projects current balance into physical crates + loose units based on variant packaging conversion
   */
  public getCrateBreakdown(unitsPerCrate: number): CrateBreakdown {
    return calculateCrateBreakdown(this._quantityOnHand, unitsPerCrate);
  }

  /**
   * Converts domain entity to serializable persistence primitive
   */
  public toPrimitives(): VehicleBalancePrimitive {
    return {
      id: this._id,
      vehicleId: this._vehicleId,
      variantId: this._variantId,
      quantityOnHand: this._quantityOnHand,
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

  private static validateQuantityOnHand(quantityOnHand: number): void {
    if (!Number.isInteger(quantityOnHand) || quantityOnHand < 0) {
      throw new ValidationError(
        `Vehicle quantity on hand must be a non-negative integer. Received: ${quantityOnHand}`,
      );
    }
  }
}
