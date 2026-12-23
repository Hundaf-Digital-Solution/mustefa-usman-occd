import { randomUUID } from "node:crypto";
import { VEHICLE_RETURN_TYPE, type VehicleReturnType } from "@occd/config";
import { ValidationError } from "../../../shared/errors/app-error.js";
import {
  VehicleReturnDocumentPrimitive,
  VehicleReturnLinePrimitive,
} from "./fleet.types.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VALID_RETURN_TYPES = Object.values(VEHICLE_RETURN_TYPE);

export interface CreateVehicleReturnLineProps {
  id?: string;
  returnDocumentId: string;
  variantId: string;
  returnType: VehicleReturnType;
  crates: number;
  looseUnits: number;
  totalUnits?: number;
  unitsPerCrate?: number;
  batchNumber?: string | null;
  createdAt?: Date;
}

/**
 * Vehicle Return Line Domain Entity
 */
export class VehicleReturnLineEntity {
  private constructor(
    private readonly _id: string,
    private readonly _returnDocumentId: string,
    private readonly _variantId: string,
    private readonly _returnType: VehicleReturnType,
    private readonly _crates: number,
    private readonly _looseUnits: number,
    private readonly _totalUnits: number,
    private readonly _batchNumber: string | null,
    private readonly _createdAt: Date,
  ) {}

  public static create(
    props: CreateVehicleReturnLineProps,
  ): VehicleReturnLineEntity {
    const id = props.id || randomUUID();
    const returnDocumentId = props.returnDocumentId?.trim();
    const variantId = props.variantId?.trim();
    const returnType = props.returnType;
    const crates = props.crates;
    const looseUnits = props.looseUnits;
    const batchNumber = props.batchNumber ? props.batchNumber.trim() : null;
    const createdAt = props.createdAt ?? new Date();

    VehicleReturnLineEntity.validateId(id, "Return Line ID");
    VehicleReturnLineEntity.validateId(returnDocumentId, "Return Document ID");
    VehicleReturnLineEntity.validateId(variantId, "Variant ID");
    VehicleReturnLineEntity.validateReturnType(returnType);
    VehicleReturnLineEntity.validateQuantities(crates, looseUnits);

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

    return new VehicleReturnLineEntity(
      id,
      returnDocumentId,
      variantId,
      returnType,
      crates,
      looseUnits,
      totalUnits,
      batchNumber,
      createdAt,
    );
  }

  public static reconstitute(
    primitive: VehicleReturnLinePrimitive,
  ): VehicleReturnLineEntity {
    VehicleReturnLineEntity.validateId(primitive.id, "Return Line ID");
    VehicleReturnLineEntity.validateId(
      primitive.returnDocumentId,
      "Return Document ID",
    );
    VehicleReturnLineEntity.validateId(primitive.variantId, "Variant ID");
    VehicleReturnLineEntity.validateReturnType(primitive.returnType);
    VehicleReturnLineEntity.validateQuantities(
      primitive.crates,
      primitive.looseUnits,
    );

    if (!Number.isInteger(primitive.totalUnits) || primitive.totalUnits <= 0) {
      throw new ValidationError(
        `Line total units must be a positive integer. Received: ${primitive.totalUnits}`,
      );
    }

    return new VehicleReturnLineEntity(
      primitive.id,
      primitive.returnDocumentId,
      primitive.variantId,
      primitive.returnType,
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

  public get returnDocumentId(): string {
    return this._returnDocumentId;
  }

  public get variantId(): string {
    return this._variantId;
  }

  public get returnType(): VehicleReturnType {
    return this._returnType;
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

  public toPrimitives(): VehicleReturnLinePrimitive {
    return {
      id: this._id,
      returnDocumentId: this._returnDocumentId,
      variantId: this._variantId,
      returnType: this._returnType,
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

  private static validateReturnType(
    returnType: VehicleReturnType | undefined | null,
  ): void {
    if (!returnType || !VALID_RETURN_TYPES.includes(returnType)) {
      throw new ValidationError(
        `Invalid return type: ${returnType}. Expected one of: ${VALID_RETURN_TYPES.join(", ")}`,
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
        "Return line cannot have zero crates and zero loose units.",
      );
    }
  }
}

export interface CreateVehicleReturnDocumentProps {
  id?: string;
  documentNumber: string;
  branchId: string;
  vehicleId: string;
  driverId: string;
  status?: string;
  totalSaleableUnits?: number;
  totalDamagedUnits?: number;
  receivedByUserId: string;
  notes?: string | null;
  lines?: VehicleReturnLineEntity[];
  createdAt?: Date;
}

/**
 * Vehicle Return Document Aggregate Root
 *
 * Manages inventory returns from vehicle back to warehouse and logs breakage.
 * Enforces business invariants: separate tracking of saleable vs damaged stock,
 * mandatory lines, and valid foreign key references.
 */
export class VehicleReturnDocumentEntity {
  private constructor(
    private readonly _id: string,
    private readonly _documentNumber: string,
    private readonly _branchId: string,
    private readonly _vehicleId: string,
    private readonly _driverId: string,
    private readonly _status: string,
    private readonly _totalSaleableUnits: number,
    private readonly _totalDamagedUnits: number,
    private readonly _receivedByUserId: string,
    private readonly _notes: string | null,
    private readonly _lines: VehicleReturnLineEntity[],
    private readonly _createdAt: Date,
  ) {}

  public static create(
    props: CreateVehicleReturnDocumentProps,
  ): VehicleReturnDocumentEntity {
    const id = props.id || randomUUID();
    const documentNumber = props.documentNumber?.trim();
    const branchId = props.branchId?.trim();
    const vehicleId = props.vehicleId?.trim();
    const driverId = props.driverId?.trim();
    const status = props.status ?? "CONFIRMED";
    const receivedByUserId = props.receivedByUserId?.trim();
    const notes = props.notes ? props.notes.trim() : null;
    const lines = props.lines ?? [];
    const createdAt = props.createdAt ?? new Date();

    VehicleReturnDocumentEntity.validateId(id, "Return Document ID");
    VehicleReturnDocumentEntity.validateDocumentNumber(documentNumber);
    VehicleReturnDocumentEntity.validateId(branchId, "Branch ID");
    VehicleReturnDocumentEntity.validateId(vehicleId, "Vehicle ID");
    VehicleReturnDocumentEntity.validateId(driverId, "Driver ID");
    VehicleReturnDocumentEntity.validateId(
      receivedByUserId,
      "Received By User ID",
    );

    if (lines.length === 0) {
      throw new ValidationError(
        "Vehicle return document must contain at least one line.",
      );
    }

    const calculatedSaleable = lines
      .filter((l) => l.returnType === VEHICLE_RETURN_TYPE.SALEABLE)
      .reduce((sum, l) => sum + l.totalUnits, 0);

    const calculatedDamaged = lines
      .filter((l) => l.returnType === VEHICLE_RETURN_TYPE.DAMAGED)
      .reduce((sum, l) => sum + l.totalUnits, 0);

    return new VehicleReturnDocumentEntity(
      id,
      documentNumber,
      branchId,
      vehicleId,
      driverId,
      status,
      props.totalSaleableUnits ?? calculatedSaleable,
      props.totalDamagedUnits ?? calculatedDamaged,
      receivedByUserId,
      notes,
      lines,
      createdAt,
    );
  }

  public static reconstitute(
    primitive: VehicleReturnDocumentPrimitive,
  ): VehicleReturnDocumentEntity {
    VehicleReturnDocumentEntity.validateId(primitive.id, "Return Document ID");
    VehicleReturnDocumentEntity.validateDocumentNumber(
      primitive.documentNumber,
    );
    VehicleReturnDocumentEntity.validateId(primitive.branchId, "Branch ID");
    VehicleReturnDocumentEntity.validateId(primitive.vehicleId, "Vehicle ID");
    VehicleReturnDocumentEntity.validateId(primitive.driverId, "Driver ID");
    VehicleReturnDocumentEntity.validateId(
      primitive.receivedByUserId,
      "Received By User ID",
    );

    const lines = (primitive.lines ?? []).map((l) =>
      VehicleReturnLineEntity.reconstitute(l),
    );

    return new VehicleReturnDocumentEntity(
      primitive.id,
      primitive.documentNumber,
      primitive.branchId,
      primitive.vehicleId,
      primitive.driverId,
      primitive.status,
      primitive.totalSaleableUnits,
      primitive.totalDamagedUnits,
      primitive.receivedByUserId,
      primitive.notes,
      lines,
      primitive.createdAt,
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

  public get status(): string {
    return this._status;
  }

  public get totalSaleableUnits(): number {
    return this._totalSaleableUnits;
  }

  public get totalDamagedUnits(): number {
    return this._totalDamagedUnits;
  }

  public get totalUnits(): number {
    return this._totalSaleableUnits + this._totalDamagedUnits;
  }

  public get receivedByUserId(): string {
    return this._receivedByUserId;
  }

  public get notes(): string | null {
    return this._notes;
  }

  public get lines(): ReadonlyArray<VehicleReturnLineEntity> {
    return this._lines;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public toPrimitives(): VehicleReturnDocumentPrimitive {
    return {
      id: this._id,
      documentNumber: this._documentNumber,
      branchId: this._branchId,
      vehicleId: this._vehicleId,
      driverId: this._driverId,
      status: this._status,
      totalSaleableUnits: this._totalSaleableUnits,
      totalDamagedUnits: this._totalDamagedUnits,
      receivedByUserId: this._receivedByUserId,
      notes: this._notes,
      lines: this._lines.map((l) => l.toPrimitives()),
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
}
