import { randomUUID } from "node:crypto";
import {
  VEHICLE_LOADING_STATUS,
  type VehicleLoadingStatus,
} from "@occd/config";
import {
  ValidationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";
import {
  VehicleLoadingDocumentPrimitive,
  VehicleLoadingLinePrimitive,
} from "./fleet.types.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VALID_LOADING_STATUSES = Object.values(VEHICLE_LOADING_STATUS);

export interface CreateVehicleLoadingLineProps {
  id?: string;
  loadingDocumentId: string;
  variantId: string;
  crates: number;
  looseUnits: number;
  totalUnits?: number;
  unitsPerCrate?: number;
  batchNumber?: string | null;
  createdAt?: Date;
}

/**
 * Vehicle Loading Line Domain Entity
 */
export class VehicleLoadingLineEntity {
  private constructor(
    private readonly _id: string,
    private readonly _loadingDocumentId: string,
    private readonly _variantId: string,
    private readonly _crates: number,
    private readonly _looseUnits: number,
    private readonly _totalUnits: number,
    private readonly _batchNumber: string | null,
    private readonly _createdAt: Date,
  ) {}

  public static create(
    props: CreateVehicleLoadingLineProps,
  ): VehicleLoadingLineEntity {
    const id = props.id || randomUUID();
    const loadingDocumentId = props.loadingDocumentId?.trim();
    const variantId = props.variantId?.trim();
    const crates = props.crates;
    const looseUnits = props.looseUnits;
    const batchNumber = props.batchNumber ? props.batchNumber.trim() : null;
    const createdAt = props.createdAt ?? new Date();

    VehicleLoadingLineEntity.validateId(id, "Line ID");
    VehicleLoadingLineEntity.validateId(
      loadingDocumentId,
      "Loading Document ID",
    );
    VehicleLoadingLineEntity.validateId(variantId, "Variant ID");
    VehicleLoadingLineEntity.validateQuantities(crates, looseUnits);

    let totalUnits = props.totalUnits;
    if (totalUnits === undefined) {
      if (props.unitsPerCrate === undefined) {
        throw new ValidationError(
          "Either totalUnits or unitsPerCrate must be provided to calculate line total units.",
        );
      }
      totalUnits = crates * props.unitsPerCrate + looseUnits;
    }

    if (!Number.isInteger(totalUnits) || totalUnits <= 0) {
      throw new ValidationError(
        `Line total units must be a positive integer. Received: ${totalUnits}`,
      );
    }

    return new VehicleLoadingLineEntity(
      id,
      loadingDocumentId,
      variantId,
      crates,
      looseUnits,
      totalUnits,
      batchNumber,
      createdAt,
    );
  }

  public static reconstitute(
    primitive: VehicleLoadingLinePrimitive,
  ): VehicleLoadingLineEntity {
    VehicleLoadingLineEntity.validateId(primitive.id, "Line ID");
    VehicleLoadingLineEntity.validateId(
      primitive.loadingDocumentId,
      "Loading Document ID",
    );
    VehicleLoadingLineEntity.validateId(primitive.variantId, "Variant ID");
    VehicleLoadingLineEntity.validateQuantities(
      primitive.crates,
      primitive.looseUnits,
    );

    if (!Number.isInteger(primitive.totalUnits) || primitive.totalUnits <= 0) {
      throw new ValidationError(
        `Line total units must be a positive integer. Received: ${primitive.totalUnits}`,
      );
    }

    return new VehicleLoadingLineEntity(
      primitive.id,
      primitive.loadingDocumentId,
      primitive.variantId,
      primitive.crates,
      primitive.looseUnits,
      primitive.totalUnits,
      primitive.batchNumber,
      primitive.createdAt,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }

  public get loadingDocumentId(): string {
    return this._loadingDocumentId;
  }

  public get variantId(): string {
    return this._variantId;
  }

  public get crates(): number {
    return this._crates;
  }

  public get looseUnits(): number {
    return this._looseUnits;
  }

  public get totalUnits(): number {
    return this._totalUnits;
  }

  public get batchNumber(): string | null {
    return this._batchNumber;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public toPrimitives(): VehicleLoadingLinePrimitive {
    return {
      id: this._id,
      loadingDocumentId: this._loadingDocumentId,
      variantId: this._variantId,
      crates: this._crates,
      looseUnits: this._looseUnits,
      totalUnits: this._totalUnits,
      batchNumber: this._batchNumber,
      createdAt: this._createdAt,
    };
  }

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

  private static validateQuantities(crates: number, looseUnits: number): void {
    if (!Number.isInteger(crates) || crates < 0) {
      throw new ValidationError(
        `Crates must be a non-negative integer. Received: ${crates}`,
      );
    }
    if (!Number.isInteger(looseUnits) || looseUnits < 0) {
      throw new ValidationError(
        `Loose units must be a non-negative integer. Received: ${looseUnits}`,
      );
    }
    if (crates === 0 && looseUnits === 0) {
      throw new ValidationError(
        "Loading line cannot have zero crates and zero loose units.",
      );
    }
  }
}

export interface CreateVehicleLoadingDocumentProps {
  id?: string;
  documentNumber: string;
  branchId: string;
  vehicleId: string;
  driverId: string;
  status?: VehicleLoadingStatus;
  totalCrates?: number;
  totalBaseUnits?: number;
  loadedByUserId: string;
  confirmedByUserId?: string | null;
  confirmedAt?: Date | null;
  notes?: string | null;
  lines?: VehicleLoadingLineEntity[];
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Vehicle Loading Document Aggregate Root
 *
 * Manages inventory dispatch from warehouse to mobile vehicle.
 * Enforces business invariants: DRAFT -> CONFIRMED / CANCELLED state machine,
 * non-empty line collections, capacity validation, and immutability once confirmed.
 */
export class VehicleLoadingDocumentEntity {
  private constructor(
    private readonly _id: string,
    private readonly _documentNumber: string,
    private readonly _branchId: string,
    private readonly _vehicleId: string,
    private readonly _driverId: string,
    private _status: VehicleLoadingStatus,
    private _totalCrates: number,
    private _totalBaseUnits: number,
    private readonly _loadedByUserId: string,
    private _confirmedByUserId: string | null,
    private _confirmedAt: Date | null,
    private _notes: string | null,
    private _lines: VehicleLoadingLineEntity[],
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  public static create(
    props: CreateVehicleLoadingDocumentProps,
  ): VehicleLoadingDocumentEntity {
    const id = props.id || randomUUID();
    const documentNumber = props.documentNumber?.trim();
    const branchId = props.branchId?.trim();
    const vehicleId = props.vehicleId?.trim();
    const driverId = props.driverId?.trim();
    const status = props.status ?? VEHICLE_LOADING_STATUS.DRAFT;
    const loadedByUserId = props.loadedByUserId?.trim();
    const confirmedByUserId = props.confirmedByUserId
      ? props.confirmedByUserId.trim()
      : null;
    const confirmedAt = props.confirmedAt ?? null;
    const notes = props.notes ? props.notes.trim() : null;
    const lines = props.lines ?? [];
    const createdAt = props.createdAt ?? new Date();
    const updatedAt = props.updatedAt ?? new Date();

    VehicleLoadingDocumentEntity.validateId(id, "Document ID");
    VehicleLoadingDocumentEntity.validateDocumentNumber(documentNumber);
    VehicleLoadingDocumentEntity.validateId(branchId, "Branch ID");
    VehicleLoadingDocumentEntity.validateId(vehicleId, "Vehicle ID");
    VehicleLoadingDocumentEntity.validateId(driverId, "Driver ID");
    VehicleLoadingDocumentEntity.validateId(
      loadedByUserId,
      "Loaded By User ID",
    );
    if (confirmedByUserId) {
      VehicleLoadingDocumentEntity.validateId(
        confirmedByUserId,
        "Confirmed By User ID",
      );
    }
    VehicleLoadingDocumentEntity.validateStatus(status);

    const calculatedTotalCrates = lines.reduce(
      (sum, line) => sum + line.crates,
      0,
    );
    const calculatedTotalUnits = lines.reduce(
      (sum, line) => sum + line.totalUnits,
      0,
    );

    return new VehicleLoadingDocumentEntity(
      id,
      documentNumber,
      branchId,
      vehicleId,
      driverId,
      status,
      props.totalCrates ?? calculatedTotalCrates,
      props.totalBaseUnits ?? calculatedTotalUnits,
      loadedByUserId,
      confirmedByUserId,
      confirmedAt,
      notes,
      lines,
      createdAt,
      updatedAt,
    );
  }

  public static reconstitute(
    primitive: VehicleLoadingDocumentPrimitive,
  ): VehicleLoadingDocumentEntity {
    VehicleLoadingDocumentEntity.validateId(primitive.id, "Document ID");
    VehicleLoadingDocumentEntity.validateDocumentNumber(
      primitive.documentNumber,
    );
    VehicleLoadingDocumentEntity.validateId(primitive.branchId, "Branch ID");
    VehicleLoadingDocumentEntity.validateId(primitive.vehicleId, "Vehicle ID");
    VehicleLoadingDocumentEntity.validateId(primitive.driverId, "Driver ID");
    VehicleLoadingDocumentEntity.validateId(
      primitive.loadedByUserId,
      "Loaded By User ID",
    );
    if (primitive.confirmedByUserId) {
      VehicleLoadingDocumentEntity.validateId(
        primitive.confirmedByUserId,
        "Confirmed By User ID",
      );
    }
    VehicleLoadingDocumentEntity.validateStatus(primitive.status);

    const lines = (primitive.lines ?? []).map((line) =>
      VehicleLoadingLineEntity.reconstitute(line),
    );

    return new VehicleLoadingDocumentEntity(
      primitive.id,
      primitive.documentNumber,
      primitive.branchId,
      primitive.vehicleId,
      primitive.driverId,
      primitive.status,
      primitive.totalCrates,
      primitive.totalBaseUnits,
      primitive.loadedByUserId,
      primitive.confirmedByUserId,
      primitive.confirmedAt,
      primitive.notes,
      lines,
      primitive.createdAt,
      primitive.updatedAt,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }

  public get documentNumber(): string {
    return this._documentNumber;
  }

  public get branchId(): string {
    return this._branchId;
  }

  public get vehicleId(): string {
    return this._vehicleId;
  }

  public get driverId(): string {
    return this._driverId;
  }

  public get status(): VehicleLoadingStatus {
    return this._status;
  }

  public get totalCrates(): number {
    return this._totalCrates;
  }

  public get totalBaseUnits(): number {
    return this._totalBaseUnits;
  }

  public get loadedByUserId(): string {
    return this._loadedByUserId;
  }

  public get confirmedByUserId(): string | null {
    return this._confirmedByUserId;
  }

  public get confirmedAt(): Date | null {
    return this._confirmedAt;
  }

  public get notes(): string | null {
    return this._notes;
  }

  public get lines(): ReadonlyArray<VehicleLoadingLineEntity> {
    return this._lines;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  /**
   * Appends or replaces lines in draft state
   */
  public setLines(lines: VehicleLoadingLineEntity[]): void {
    this.ensureDraft();
    if (lines.length === 0) {
      throw new ValidationError(
        "Loading document must have at least one line.",
      );
    }
    this._lines = [...lines];
    this._totalCrates = this._lines.reduce((sum, line) => sum + line.crates, 0);
    this._totalBaseUnits = this._lines.reduce(
      (sum, line) => sum + line.totalUnits,
      0,
    );
    this._updatedAt = new Date();
  }

  /**
   * Confirms the vehicle loading document.
   * Enforces:
   * 1. Must be in DRAFT status
   * 2. Must contain at least one line item
   * 3. Total crates cannot exceed vehicle capacity (if provided)
   */
  public confirm(
    confirmedByUserId: string,
    vehicleCapacityCrates?: number,
  ): void {
    this.ensureDraft();

    VehicleLoadingDocumentEntity.validateId(
      confirmedByUserId,
      "Confirmed By User ID",
    );

    if (this._lines.length === 0) {
      throw new BusinessRuleError(
        "Cannot confirm a loading document with zero lines.",
      );
    }

    if (
      vehicleCapacityCrates !== undefined &&
      this._totalCrates > vehicleCapacityCrates
    ) {
      throw new BusinessRuleError(
        `Cannot confirm loading document: total crates (${this._totalCrates}) exceeds vehicle capacity (${vehicleCapacityCrates} crates).`,
      );
    }

    this._status = VEHICLE_LOADING_STATUS.CONFIRMED;
    this._confirmedByUserId = confirmedByUserId.trim();
    this._confirmedAt = new Date();
    this._updatedAt = new Date();
  }

  /**
   * Cancels the loading document.
   * Only documents in DRAFT status can be cancelled.
   */
  public cancel(): void {
    this.ensureDraft();
    this._status = VEHICLE_LOADING_STATUS.CANCELLED;
    this._updatedAt = new Date();
  }

  /**
   * Converts entity to serializable persistence primitive
   */
  public toPrimitives(): VehicleLoadingDocumentPrimitive {
    return {
      id: this._id,
      documentNumber: this._documentNumber,
      branchId: this._branchId,
      vehicleId: this._vehicleId,
      driverId: this._driverId,
      status: this._status,
      totalCrates: this._totalCrates,
      totalBaseUnits: this._totalBaseUnits,
      loadedByUserId: this._loadedByUserId,
      confirmedByUserId: this._confirmedByUserId,
      confirmedAt: this._confirmedAt,
      notes: this._notes,
      lines: this._lines.map((l) => l.toPrimitives()),
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  private ensureDraft(): void {
    if (this._status !== VEHICLE_LOADING_STATUS.DRAFT) {
      throw new BusinessRuleError(
        `Cannot modify or transition loading document (${this._documentNumber}) in status '${this._status}'. Only DRAFT documents can be modified.`,
      );
    }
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

  private static validateDocumentNumber(
    documentNumber: string | undefined | null,
  ): void {
    if (!documentNumber || documentNumber.trim().length === 0) {
      throw new ValidationError(
        "Document number is required and cannot be empty.",
      );
    }
    if (documentNumber.length > 50) {
      throw new ValidationError(
        `Document number cannot exceed 50 characters. Received: ${documentNumber}`,
      );
    }
  }

  private static validateStatus(
    status: VehicleLoadingStatus | undefined | null,
  ): void {
    if (!status || !VALID_LOADING_STATUSES.includes(status)) {
      throw new ValidationError(
        `Invalid loading status: ${status}. Expected one of: ${VALID_LOADING_STATUSES.join(", ")}`,
      );
    }
  }
}
