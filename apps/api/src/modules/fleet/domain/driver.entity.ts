import { randomUUID } from "node:crypto";
import { VEHICLE_STATUS, type VehicleStatus } from "@occd/config";
import {
  ValidationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";
import { DriverPrimitive } from "./fleet.types.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CreateDriverProps {
  id?: string;
  userId: string;
  branchId: string;
  assignedVehicleId?: string | null;
  licenseNumber: string;
  licenseExpiry?: Date | null;
  isActive?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface VehicleAssignmentCandidate {
  id: string;
  branchId: string;
  status: VehicleStatus;
  isActive: boolean;
}

/**
 * Driver Domain Entity
 *
 * Represents a registered delivery driver linked to an authentication user.
 * Enforces business invariants: same-branch vehicle assignments, active driver/vehicle status,
 * non-expired driver licenses, and unassignment capabilities.
 */
export class DriverEntity {
  private constructor(
    private readonly _id: string,
    private readonly _userId: string,
    private readonly _branchId: string,
    private _assignedVehicleId: string | null,
    private _licenseNumber: string,
    private _licenseExpiry: Date | null,
    private _isActive: boolean,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  /**
   * Factory method to construct a new Driver entity with validation
   */
  public static create(props: CreateDriverProps): DriverEntity {
    const id = props.id || randomUUID();
    const userId = props.userId?.trim();
    const branchId = props.branchId?.trim();
    const assignedVehicleId = props.assignedVehicleId
      ? props.assignedVehicleId.trim()
      : null;
    const licenseNumber = props.licenseNumber?.trim();
    const licenseExpiry = props.licenseExpiry ?? null;
    const isActive = props.isActive ?? true;
    const createdAt = props.createdAt ?? new Date();
    const updatedAt = props.updatedAt ?? new Date();

    DriverEntity.validateId(id, "Driver ID");
    DriverEntity.validateId(userId, "User ID");
    DriverEntity.validateId(branchId, "Branch ID");
    if (assignedVehicleId) {
      DriverEntity.validateId(assignedVehicleId, "Assigned Vehicle ID");
    }
    DriverEntity.validateLicenseNumber(licenseNumber);

    return new DriverEntity(
      id,
      userId,
      branchId,
      assignedVehicleId,
      licenseNumber,
      licenseExpiry,
      isActive,
      createdAt,
      updatedAt,
    );
  }

  /**
   * Reconstitutes an existing Driver entity from persistence
   */
  public static reconstitute(primitive: DriverPrimitive): DriverEntity {
    DriverEntity.validateId(primitive.id, "Driver ID");
    DriverEntity.validateId(primitive.userId, "User ID");
    DriverEntity.validateId(primitive.branchId, "Branch ID");
    if (primitive.assignedVehicleId) {
      DriverEntity.validateId(
        primitive.assignedVehicleId,
        "Assigned Vehicle ID",
      );
    }
    DriverEntity.validateLicenseNumber(primitive.licenseNumber);

    return new DriverEntity(
      primitive.id,
      primitive.userId,
      primitive.branchId,
      primitive.assignedVehicleId,
      primitive.licenseNumber,
      primitive.licenseExpiry,
      primitive.isActive,
      primitive.createdAt,
      primitive.updatedAt,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }

  public get userId(): string {
    return this._userId;
  }

  public get branchId(): string {
    return this._branchId;
  }

  public get assignedVehicleId(): string | null {
    return this._assignedVehicleId;
  }

  public get licenseNumber(): string {
    return this._licenseNumber;
  }

  public get licenseExpiry(): Date | null {
    return this._licenseExpiry;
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
   * Assigns a vehicle to the driver.
   * Enforces:
   * 1. Driver must be active
   * 2. Driver license must not be expired
   * 3. Vehicle must belong to the exact same branch
   * 4. Vehicle must be active and in ACTIVE operational status
   */
  public assignVehicle(
    vehicle: VehicleAssignmentCandidate,
    currentDate: Date = new Date(),
  ): void {
    if (!this._isActive) {
      throw new BusinessRuleError(
        "Cannot assign a vehicle to an inactive driver.",
      );
    }

    if (
      this._licenseExpiry !== null &&
      this._licenseExpiry.getTime() < currentDate.getTime()
    ) {
      throw new BusinessRuleError(
        `Cannot assign vehicle to driver with expired license (expired on ${this._licenseExpiry.toISOString().split("T")[0]}).`,
      );
    }

    if (vehicle.branchId !== this._branchId) {
      throw new BusinessRuleError(
        `Cannot assign vehicle belonging to branch ${vehicle.branchId} to driver belonging to branch ${this._branchId}. Vehicle and driver must belong to the same branch.`,
      );
    }

    if (!vehicle.isActive || vehicle.status !== VEHICLE_STATUS.ACTIVE) {
      throw new BusinessRuleError(
        `Cannot assign vehicle ${vehicle.id} because it is not active or not in ACTIVE status (current: ${vehicle.status}).`,
      );
    }

    this._assignedVehicleId = vehicle.id;
    this._updatedAt = new Date();
  }

  /**
   * Unassigns the current vehicle from this driver.
   */
  public unassignVehicle(): void {
    this._assignedVehicleId = null;
    this._updatedAt = new Date();
  }

  /**
   * Updates driver license details
   */
  public updateLicense(
    licenseNumber: string,
    licenseExpiry: Date | null,
  ): void {
    const trimmed = licenseNumber.trim();
    DriverEntity.validateLicenseNumber(trimmed);
    this._licenseNumber = trimmed;
    this._licenseExpiry = licenseExpiry;
    this._updatedAt = new Date();
  }

  /**
   * Deactivates driver profile
   */
  public deactivate(hasMobileStock: boolean = false): void {
    if (hasMobileStock) {
      throw new BusinessRuleError(
        "Cannot deactivate driver while their assigned vehicle holds mobile inventory. Reconcile or return inventory first.",
      );
    }
    this._isActive = false;
    this._updatedAt = new Date();
  }

  /**
   * Activates driver profile
   */
  public activate(): void {
    this._isActive = true;
    this._updatedAt = new Date();
  }

  /**
   * Serializes entity to persistence primitive
   */
  public toPrimitives(): DriverPrimitive {
    return {
      id: this._id,
      userId: this._userId,
      branchId: this._branchId,
      assignedVehicleId: this._assignedVehicleId,
      licenseNumber: this._licenseNumber,
      licenseExpiry: this._licenseExpiry,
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

  private static validateLicenseNumber(
    licenseNumber: string | undefined | null,
  ): void {
    if (!licenseNumber || licenseNumber.trim().length === 0) {
      throw new ValidationError(
        "Driver license number is required and cannot be empty.",
      );
    }
    if (licenseNumber.length > 50) {
      throw new ValidationError(
        `Driver license number cannot exceed 50 characters. Received: ${licenseNumber}`,
      );
    }
  }
}
