import { randomUUID } from "node:crypto";
import { STOCK_MOVEMENT_TYPES, type StockMovementType } from "@occd/config";
import { ValidationError } from "../../../shared/errors/app-error.js";
import { InventoryMovementPrimitive } from "./inventory.types.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VALID_MOVEMENT_TYPES = Object.values(STOCK_MOVEMENT_TYPES);

export interface CreateInventoryMovementProps {
  id?: string;
  movementType: StockMovementType;
  variantId: string;
  quantityDelta: number;
  sourceBranchId?: string | null;
  sourceVehicleId?: string | null;
  destinationBranchId?: string | null;
  destinationVehicleId?: string | null;
  performedByUserId?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  batchNumber?: string | null;
  notes?: string | null;
  createdAt?: Date;
}

/**
 * Inventory Movement Domain Entity
 *
 * Represents an immutable audit trail entry recording a physical inventory transaction.
 * Enforces transaction invariants: non-zero delta, recognized movement types,
 * valid branch/user UUID references, and mandatory justification on adjustments.
 */
export class InventoryMovementEntity {
  private constructor(
    private readonly _id: string,
    private readonly _movementType: StockMovementType,
    private readonly _variantId: string,
    private readonly _quantityDelta: number,
    private readonly _sourceBranchId: string | null,
    private readonly _sourceVehicleId: string | null,
    private readonly _destinationBranchId: string | null,
    private readonly _destinationVehicleId: string | null,
    private readonly _performedByUserId: string | null,
    private readonly _referenceType: string | null,
    private readonly _referenceId: string | null,
    private readonly _batchNumber: string | null,
    private readonly _notes: string | null,
    private readonly _createdAt: Date,
  ) {}

  /**
   * Factory method to construct a validated inventory movement entry
   */
  public static create(
    props: CreateInventoryMovementProps,
  ): InventoryMovementEntity {
    const id = props.id || randomUUID();
    const movementType = props.movementType;
    const variantId = props.variantId?.trim();
    const quantityDelta = props.quantityDelta;
    const sourceBranchId = props.sourceBranchId
      ? props.sourceBranchId.trim()
      : null;
    const sourceVehicleId = props.sourceVehicleId
      ? props.sourceVehicleId.trim()
      : null;
    const destinationBranchId = props.destinationBranchId
      ? props.destinationBranchId.trim()
      : null;
    const destinationVehicleId = props.destinationVehicleId
      ? props.destinationVehicleId.trim()
      : null;
    const performedByUserId = props.performedByUserId
      ? props.performedByUserId.trim()
      : null;
    const referenceType = props.referenceType
      ? props.referenceType.trim()
      : null;
    const referenceId = props.referenceId ? props.referenceId.trim() : null;
    const batchNumber = props.batchNumber ? props.batchNumber.trim() : null;
    const notes = props.notes ? props.notes.trim() : null;
    const createdAt = props.createdAt ?? new Date();

    InventoryMovementEntity.validateId(id, "Movement ID");
    InventoryMovementEntity.validateId(variantId, "Variant ID");
    InventoryMovementEntity.validateMovementType(movementType);
    InventoryMovementEntity.validateQuantityDelta(quantityDelta);

    if (sourceBranchId)
      InventoryMovementEntity.validateId(sourceBranchId, "Source Branch ID");
    if (sourceVehicleId)
      InventoryMovementEntity.validateId(sourceVehicleId, "Source Vehicle ID");
    if (destinationBranchId)
      InventoryMovementEntity.validateId(
        destinationBranchId,
        "Destination Branch ID",
      );
    if (destinationVehicleId)
      InventoryMovementEntity.validateId(
        destinationVehicleId,
        "Destination Vehicle ID",
      );
    if (performedByUserId)
      InventoryMovementEntity.validateId(
        performedByUserId,
        "Performed By User ID",
      );
    if (referenceId)
      InventoryMovementEntity.validateId(referenceId, "Reference ID");

    // Inter-branch transfer invariant: source and destination cannot be identical
    if (
      (movementType === STOCK_MOVEMENT_TYPES.TRANSFER_IN ||
        movementType === STOCK_MOVEMENT_TYPES.TRANSFER_OUT) &&
      sourceBranchId &&
      destinationBranchId &&
      sourceBranchId === destinationBranchId
    ) {
      throw new ValidationError(
        "Source branch and destination branch cannot be the same for inter-branch transfer",
      );
    }

    // Manual adjustment invariant: justification required
    if (
      (movementType === STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD ||
        movementType === STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT) &&
      (!notes || notes.length < 2)
    ) {
      throw new ValidationError(
        "A descriptive reason or notes is required for manual stock adjustments (min 2 characters)",
      );
    }

    return new InventoryMovementEntity(
      id,
      movementType,
      variantId,
      quantityDelta,
      sourceBranchId,
      sourceVehicleId,
      destinationBranchId,
      destinationVehicleId,
      performedByUserId,
      referenceType,
      referenceId,
      batchNumber,
      notes,
      createdAt,
    );
  }

  /**
   * Reconstitutes an existing movement record from persistent storage
   */
  public static reconstitute(
    primitive: InventoryMovementPrimitive,
  ): InventoryMovementEntity {
    InventoryMovementEntity.validateId(primitive.id, "Movement ID");
    InventoryMovementEntity.validateId(primitive.variantId, "Variant ID");
    InventoryMovementEntity.validateMovementType(primitive.movementType);
    InventoryMovementEntity.validateQuantityDelta(primitive.quantityDelta);

    return new InventoryMovementEntity(
      primitive.id,
      primitive.movementType,
      primitive.variantId,
      primitive.quantityDelta,
      primitive.sourceBranchId,
      primitive.sourceVehicleId,
      primitive.destinationBranchId,
      primitive.destinationVehicleId,
      primitive.performedByUserId,
      primitive.referenceType,
      primitive.referenceId,
      primitive.batchNumber,
      primitive.notes,
      primitive.createdAt,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }

  public get movementType(): StockMovementType {
    return this._movementType;
  }

  public get variantId(): string {
    return this._variantId;
  }

  public get quantityDelta(): number {
    return this._quantityDelta;
  }

  public get sourceBranchId(): string | null {
    return this._sourceBranchId;
  }

  public get sourceVehicleId(): string | null {
    return this._sourceVehicleId;
  }

  public get destinationBranchId(): string | null {
    return this._destinationBranchId;
  }

  public get destinationVehicleId(): string | null {
    return this._destinationVehicleId;
  }

  public get performedByUserId(): string | null {
    return this._performedByUserId;
  }

  public get referenceType(): string | null {
    return this._referenceType;
  }

  public get referenceId(): string | null {
    return this._referenceId;
  }

  public get batchNumber(): string | null {
    return this._batchNumber;
  }

  public get notes(): string | null {
    return this._notes;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  /**
   * Converts the domain entity to its serializable persistence primitive
   */
  public toPrimitives(): InventoryMovementPrimitive {
    return {
      id: this._id,
      movementType: this._movementType,
      variantId: this._variantId,
      quantityDelta: this._quantityDelta,
      sourceBranchId: this._sourceBranchId,
      sourceVehicleId: this._sourceVehicleId,
      destinationBranchId: this._destinationBranchId,
      destinationVehicleId: this._destinationVehicleId,
      performedByUserId: this._performedByUserId,
      referenceType: this._referenceType,
      referenceId: this._referenceId,
      batchNumber: this._batchNumber,
      notes: this._notes,
      createdAt: this._createdAt,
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

  private static validateMovementType(movementType: string): void {
    if (!VALID_MOVEMENT_TYPES.includes(movementType as StockMovementType)) {
      throw new ValidationError(
        `Invalid movement type: ${movementType}. Valid types: ${VALID_MOVEMENT_TYPES.join(", ")}`,
      );
    }
  }

  private static validateQuantityDelta(quantityDelta: number): void {
    if (!Number.isInteger(quantityDelta)) {
      throw new ValidationError(
        `Quantity delta must be an integer. Received: ${quantityDelta}`,
      );
    }
    if (quantityDelta === 0) {
      throw new ValidationError(
        "Quantity delta cannot be zero for an inventory movement",
      );
    }
  }
}
