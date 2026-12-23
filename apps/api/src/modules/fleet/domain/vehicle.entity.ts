import { randomUUID } from "node:crypto";
import { VEHICLE_STATUS, type VehicleStatus } from "@occd/config";
import {
  ValidationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";
import { VehiclePrimitive } from "./fleet.types.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VALID_VEHICLE_STATUSES = Object.values(VEHICLE_STATUS);

export interface CreateVehicleProps {
  id?: string;
  branchId: string;
  code: string;
  plateNumber: string;
  model?: string | null;
  capacityCrates: number;
  status?: VehicleStatus;
  isActive?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UpdateVehicleDetailsProps {
  code?: string;
  plateNumber?: string;
  model?: string | null;
  capacityCrates?: number;
}

/**
 * Vehicle Domain Entity
 *
 * Represents a distribution fleet delivery truck or vehicle assigned to a branch.
 * Enforces business invariants: valid capacity limits, operational status transitions,
 * active loading constraints, and zero-stock guards before maintenance/retirement.
 */
export class VehicleEntity {
  private constructor(
    private readonly _id: string,
    private readonly _branchId: string,
    private _code: string,
    private _plateNumber: string,
    private _model: string | null,
    private _capacityCrates: number,
    private _status: VehicleStatus,
    private _isActive: boolean,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  /**
   * Factory method to construct a new Vehicle with validation
   */
  public static create(props: CreateVehicleProps): VehicleEntity {
    const id = props.id || randomUUID();
    const branchId = props.branchId?.trim();
    const code = props.code?.trim().toUpperCase();
    const plateNumber = props.plateNumber?.trim().toUpperCase();
    const model =
      props.model !== undefined && props.model !== null
        ? props.model.trim()
        : null;
    const capacityCrates = props.capacityCrates;
    const status = props.status ?? VEHICLE_STATUS.ACTIVE;
    const isActive = props.isActive ?? true;
    const createdAt = props.createdAt ?? new Date();
    const updatedAt = props.updatedAt ?? new Date();

    VehicleEntity.validateId(id, "Vehicle ID");
    VehicleEntity.validateId(branchId, "Branch ID");
    VehicleEntity.validateCode(code);
    VehicleEntity.validatePlateNumber(plateNumber);
    VehicleEntity.validateCapacityCrates(capacityCrates);
    VehicleEntity.validateStatus(status);

    return new VehicleEntity(
      id,
      branchId,
      code,
      plateNumber,
      model,
      capacityCrates,
      status,
      isActive,
      createdAt,
      updatedAt,
    );
  }

  /**
   * Reconstitutes an existing entity from persistence
   */
  public static reconstitute(primitive: VehiclePrimitive): VehicleEntity {
    VehicleEntity.validateId(primitive.id, "Vehicle ID");
    VehicleEntity.validateId(primitive.branchId, "Branch ID");
    VehicleEntity.validateCode(primitive.code);
    VehicleEntity.validatePlateNumber(primitive.plateNumber);
    VehicleEntity.validateCapacityCrates(primitive.capacityCrates);
    VehicleEntity.validateStatus(primitive.status);

    return new VehicleEntity(
      primitive.id,
      primitive.branchId,
      primitive.code,
      primitive.plateNumber,
      primitive.model,
      primitive.capacityCrates,
      primitive.status,
      primitive.isActive,
      primitive.createdAt,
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

  public get code(): string {
    return this._code;
  }

  public get plateNumber(): string {
    return this._plateNumber;
  }

  public get model(): string | null {
    return this._model;
  }

  public get capacityCrates(): number {
    return this._capacityCrates;
  }

  public get status(): VehicleStatus {
    return this._status;
  }

  public get isActive(): boolean {
    return this._isActive;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  /**
   * Updates vehicle profile details
   */
  public updateDetails(props: UpdateVehicleDetailsProps): void {
    if (props.code !== undefined) {
      const trimmed = props.code.trim().toUpperCase();
      VehicleEntity.validateCode(trimmed);
      this._code = trimmed;
    }
    if (props.plateNumber !== undefined) {
      const trimmed = props.plateNumber.trim().toUpperCase();
      VehicleEntity.validatePlateNumber(trimmed);
      this._plateNumber = trimmed;
    }
    if (props.model !== undefined) {
      this._model = props.model !== null ? props.model.trim() : null;
    }
    if (props.capacityCrates !== undefined) {
      VehicleEntity.validateCapacityCrates(props.capacityCrates);
      this._capacityCrates = props.capacityCrates;
    }
    this._updatedAt = new Date();
  }

  /**
   * Transitions vehicle status.
   * Moving to MAINTENANCE or RETIRED requires vehicle to have zero inventory on hand.
   */
  public changeStatus(
    newStatus: VehicleStatus,
    currentOnHandUnits: number = 0,
  ): void {
    VehicleEntity.validateStatus(newStatus);

    if (this._status === newStatus) {
      return;
    }

    if (
      (newStatus === VEHICLE_STATUS.MAINTENANCE ||
        newStatus === VEHICLE_STATUS.RETIRED) &&
      currentOnHandUnits > 0
    ) {
      throw new BusinessRuleError(
        `Cannot transition vehicle (${this._code}) to ${newStatus} while it holds positive mobile inventory (${currentOnHandUnits} base units). Stock must be returned to warehouse first.`,
      );
    }

    this._status = newStatus;
    this._updatedAt = new Date();
  }

  /**
   * Deactivates vehicle.
   * Requires vehicle to have zero inventory on hand.
   */
  public deactivate(currentOnHandUnits: number = 0): void {
    if (currentOnHandUnits > 0) {
      throw new BusinessRuleError(
        `Cannot deactivate vehicle (${this._code}) while it holds positive mobile inventory (${currentOnHandUnits} base units). Stock must be returned to warehouse first.`,
      );
    }
    this._isActive = false;
    this._updatedAt = new Date();
  }

  /**
   * Activates vehicle.
   */
  public activate(): void {
    this._isActive = true;
    this._updatedAt = new Date();
  }

  /**
   * Validates if vehicle is eligible for stock loading.
   */
  public validateCanBeLoaded(): void {
    if (!this._isActive) {
      throw new BusinessRuleError(
        `Vehicle (${this._code}) is inactive and cannot be loaded with inventory.`,
      );
    }
    if (this._status !== VEHICLE_STATUS.ACTIVE) {
      throw new BusinessRuleError(
        `Vehicle (${this._code}) is currently in status '${this._status}' and cannot be loaded. Must be ACTIVE.`,
      );
    }
  }

  /**
   * Validates if vehicle physical crate capacity is exceeded.
   */
  public validateCrateCapacity(requestedCrates: number): void {
    if (!Number.isInteger(requestedCrates) || requestedCrates <= 0) {
      throw new ValidationError(
        `Requested crate load must be a positive integer. Received: ${requestedCrates}`,
      );
    }
    if (requestedCrates > this._capacityCrates) {
      throw new BusinessRuleError(
        `Loading payload of ${requestedCrates} crates exceeds maximum vehicle capacity (${this._capacityCrates} crates) for vehicle ${this._code}.`,
      );
    }
  }

  /**
   * Serializes entity to persistence primitive
   */
  public toPrimitives(): VehiclePrimitive {
    return {
      id: this._id,
      branchId: this._branchId,
      code: this._code,
      plateNumber: this._plateNumber,
      model: this._model,
      capacityCrates: this._capacityCrates,
      status: this._status,
      isActive: this._isActive,
      createdAt: this._createdAt,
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

  private static validateCode(code: string | undefined | null): void {
    if (!code || code.trim().length === 0) {
      throw new ValidationError(
        "Vehicle code is required and cannot be empty.",
      );
    }
    if (code.length > 50) {
      throw new ValidationError(
        `Vehicle code cannot exceed 50 characters. Received: ${code}`,
      );
    }
  }

  private static validatePlateNumber(
    plateNumber: string | undefined | null,
  ): void {
    if (!plateNumber || plateNumber.trim().length === 0) {
      throw new ValidationError(
        "Vehicle plate number is required and cannot be empty.",
      );
    }
    if (plateNumber.length > 50) {
      throw new ValidationError(
        `Vehicle plate number cannot exceed 50 characters. Received: ${plateNumber}`,
      );
    }
  }

  private static validateCapacityCrates(
    capacityCrates: number | undefined | null,
  ): void {
    if (
      capacityCrates === undefined ||
      capacityCrates === null ||
      !Number.isInteger(capacityCrates) ||
      capacityCrates <= 0 ||
      capacityCrates > 2000
    ) {
      throw new ValidationError(
        `Vehicle crate capacity must be an integer between 1 and 2,000 crates. Received: ${capacityCrates}`,
      );
    }
  }

  private static validateStatus(
    status: VehicleStatus | undefined | null,
  ): void {
    if (!status || !VALID_VEHICLE_STATUSES.includes(status)) {
      throw new ValidationError(
        `Invalid vehicle status: ${status}. Expected one of: ${VALID_VEHICLE_STATUSES.join(", ")}`,
      );
    }
  }
}
