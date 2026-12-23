import { randomUUID } from "node:crypto";
import {
  STOCK_ALLOCATION_STATUS,
  type StockAllocationStatus,
} from "@occd/config";
import {
  ValidationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface StockAllocationLineProps {
  id?: string;
  requestId?: string;
  variantId: string;
  requestedCrates: number;
  requestedLooseUnits?: number;
  requestedTotalUnits?: number;
  approvedTotalUnits?: number | null;
  unitsPerCrate?: number;
}

export class StockAllocationLineEntity {
  private constructor(
    private readonly _id: string,
    private _requestId: string,
    private readonly _variantId: string,
    private readonly _requestedCrates: number,
    private readonly _requestedLooseUnits: number,
    private readonly _requestedTotalUnits: number,
    private _approvedTotalUnits: number | null,
  ) {}

  public static create(
    props: StockAllocationLineProps,
  ): StockAllocationLineEntity {
    const id = props.id || randomUUID();
    const requestId = props.requestId || "";
    const variantId = props.variantId?.trim();
    const requestedCrates = Math.max(0, props.requestedCrates ?? 0);
    const requestedLooseUnits = Math.max(0, props.requestedLooseUnits ?? 0);

    if (!variantId || !UUID_REGEX.test(variantId)) {
      throw new ValidationError(
        "Invalid product variant ID for stock allocation line",
      );
    }

    let requestedTotalUnits = props.requestedTotalUnits;
    if (requestedTotalUnits === undefined) {
      if (props.unitsPerCrate === undefined) {
        throw new ValidationError(
          "Either requestedTotalUnits or unitsPerCrate must be provided",
        );
      }
      requestedTotalUnits =
        requestedCrates * props.unitsPerCrate + requestedLooseUnits;
    }

    if (requestedTotalUnits <= 0) {
      throw new ValidationError("Requested units must be greater than zero");
    }

    return new StockAllocationLineEntity(
      id,
      requestId,
      variantId,
      requestedCrates,
      requestedLooseUnits,
      requestedTotalUnits,
      props.approvedTotalUnits ?? null,
    );
  }

  public get id(): string {
    return this._id;
  }
  public get requestId(): string {
    return this._requestId;
  }
  public set requestId(id: string) {
    if (!id || !UUID_REGEX.test(id)) {
      throw new ValidationError("Invalid request ID for stock allocation line");
    }
    this._requestId = id;
  }
  public get variantId(): string {
    return this._variantId;
  }
  public get requestedCrates(): number {
    return this._requestedCrates;
  }
  public get requestedLooseUnits(): number {
    return this._requestedLooseUnits;
  }
  public get requestedTotalUnits(): number {
    return this._requestedTotalUnits;
  }
  public get approvedTotalUnits(): number | null {
    return this._approvedTotalUnits;
  }

  public approve(approvedUnits: number): void {
    if (approvedUnits < 0) {
      throw new ValidationError("Approved units cannot be negative");
    }
    this._approvedTotalUnits = approvedUnits;
  }
}

export interface StockAllocationRequestProps {
  id?: string;
  requestNumber: string;
  sessionId: string;
  branchId: string;
  vehicleId: string;
  driverId: string;
  status?: StockAllocationStatus;
  loadingDocumentId?: string | null;
  totalCrates?: number;
  totalUnits?: number;
  requestedByUserId: string;
  reviewedByUserId?: string | null;
  reviewedAt?: Date | null;
  rejectionReason?: string | null;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  lines?: StockAllocationLineEntity[];
}

export class StockAllocationRequestEntity {
  private constructor(
    private readonly _id: string,
    private readonly _requestNumber: string,
    private readonly _sessionId: string,
    private readonly _branchId: string,
    private readonly _vehicleId: string,
    private readonly _driverId: string,
    private _status: StockAllocationStatus,
    private _loadingDocumentId: string | null,
    private _totalCrates: number,
    private _totalUnits: number,
    private readonly _requestedByUserId: string,
    private _reviewedByUserId: string | null,
    private _reviewedAt: Date | null,
    private _rejectionReason: string | null,
    private _notes: string | null,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
    private _lines: StockAllocationLineEntity[],
  ) {}

  public static create(
    props: StockAllocationRequestProps,
  ): StockAllocationRequestEntity {
    const id = props.id || randomUUID();
    const requestNumber = props.requestNumber?.trim();
    const sessionId = props.sessionId?.trim();
    const branchId = props.branchId?.trim();
    const vehicleId = props.vehicleId?.trim();
    const driverId = props.driverId?.trim();
    const requestedByUserId = props.requestedByUserId?.trim();

    if (!requestNumber) {
      throw new ValidationError("Request number is required");
    }
    if (!sessionId || !UUID_REGEX.test(sessionId)) {
      throw new ValidationError("Invalid session ID");
    }
    if (!branchId || !UUID_REGEX.test(branchId)) {
      throw new ValidationError("Invalid branch ID");
    }
    if (!vehicleId || !UUID_REGEX.test(vehicleId)) {
      throw new ValidationError("Invalid vehicle ID");
    }
    if (!driverId || !UUID_REGEX.test(driverId)) {
      throw new ValidationError("Invalid driver ID");
    }
    if (!requestedByUserId || !UUID_REGEX.test(requestedByUserId)) {
      throw new ValidationError("Invalid requested-by user ID");
    }

    const lines = (props.lines ?? []).map((line) => {
      line.requestId = id;
      return line;
    });

    if (lines.length === 0) {
      throw new ValidationError(
        "Stock allocation request must contain at least one line item",
      );
    }

    const totalCrates =
      props.totalCrates ?? lines.reduce((sum, l) => sum + l.requestedCrates, 0);
    const totalUnits =
      props.totalUnits ??
      lines.reduce((sum, l) => sum + l.requestedTotalUnits, 0);

    return new StockAllocationRequestEntity(
      id,
      requestNumber,
      sessionId,
      branchId,
      vehicleId,
      driverId,
      props.status ?? STOCK_ALLOCATION_STATUS.REQUESTED,
      props.loadingDocumentId ?? null,
      totalCrates,
      totalUnits,
      requestedByUserId,
      props.reviewedByUserId ?? null,
      props.reviewedAt ?? null,
      props.rejectionReason ?? null,
      props.notes?.trim() || null,
      props.createdAt ?? new Date(),
      props.updatedAt ?? new Date(),
      lines,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }
  public get requestNumber(): string {
    return this._requestNumber;
  }
  public get sessionId(): string {
    return this._sessionId;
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
  public get status(): StockAllocationStatus {
    return this._status;
  }
  public get loadingDocumentId(): string | null {
    return this._loadingDocumentId;
  }
  public get totalCrates(): number {
    return this._totalCrates;
  }
  public get totalUnits(): number {
    return this._totalUnits;
  }
  public get requestedByUserId(): string {
    return this._requestedByUserId;
  }
  public get reviewedByUserId(): string | null {
    return this._reviewedByUserId;
  }
  public get reviewedAt(): Date | null {
    return this._reviewedAt;
  }
  public get rejectionReason(): string | null {
    return this._rejectionReason;
  }
  public get notes(): string | null {
    return this._notes;
  }
  public get createdAt(): Date {
    return this._createdAt;
  }
  public get updatedAt(): Date {
    return this._updatedAt;
  }
  public get lines(): StockAllocationLineEntity[] {
    return [...this._lines];
  }

  public approve(
    reviewerUserId: string,
    approvedAllocations?: { variantId: string; approvedUnits: number }[],
    notes?: string,
  ): void {
    if (this._status !== STOCK_ALLOCATION_STATUS.REQUESTED) {
      throw new BusinessRuleError(
        `Cannot approve stock allocation with status ${this._status}`,
      );
    }
    if (!reviewerUserId || !UUID_REGEX.test(reviewerUserId)) {
      throw new ValidationError("Invalid reviewer user ID");
    }

    if (approvedAllocations && approvedAllocations.length > 0) {
      for (const alloc of approvedAllocations) {
        const line = this._lines.find((l) => l.variantId === alloc.variantId);
        if (line) {
          line.approve(alloc.approvedUnits);
        }
      }
    } else {
      // Default to approving requested units
      for (const line of this._lines) {
        line.approve(line.requestedTotalUnits);
      }
    }

    this._reviewedByUserId = reviewerUserId;
    this._reviewedAt = new Date();
    this._status = STOCK_ALLOCATION_STATUS.APPROVED;
    if (notes) this._notes = notes;
    this._updatedAt = new Date();
  }

  public reject(reviewerUserId: string, rejectionReason: string): void {
    if (this._status !== STOCK_ALLOCATION_STATUS.REQUESTED) {
      throw new BusinessRuleError(
        `Cannot reject stock allocation with status ${this._status}`,
      );
    }
    if (!reviewerUserId || !UUID_REGEX.test(reviewerUserId)) {
      throw new ValidationError("Invalid reviewer user ID");
    }
    if (!rejectionReason || rejectionReason.trim().length === 0) {
      throw new ValidationError("Rejection reason is required");
    }

    this._reviewedByUserId = reviewerUserId;
    this._reviewedAt = new Date();
    this._rejectionReason = rejectionReason.trim();
    this._status = STOCK_ALLOCATION_STATUS.REJECTED;
    this._updatedAt = new Date();
  }

  public dispatch(loadingDocumentId: string): void {
    if (this._status !== STOCK_ALLOCATION_STATUS.APPROVED) {
      throw new BusinessRuleError(
        `Cannot dispatch stock allocation with status ${this._status}. Must be APPROVED first.`,
      );
    }
    if (!loadingDocumentId || !UUID_REGEX.test(loadingDocumentId)) {
      throw new ValidationError("Invalid loading document ID");
    }

    this._loadingDocumentId = loadingDocumentId;
    this._status = STOCK_ALLOCATION_STATUS.DISPATCHED;
    this._updatedAt = new Date();
  }

  public cancel(_userId: string, reason?: string): void {
    if (
      this._status !== STOCK_ALLOCATION_STATUS.REQUESTED &&
      this._status !== STOCK_ALLOCATION_STATUS.APPROVED
    ) {
      throw new BusinessRuleError(
        `Cannot cancel stock allocation with status ${this._status}`,
      );
    }

    this._status = STOCK_ALLOCATION_STATUS.CANCELLED;
    if (reason) {
      this._notes = this._notes
        ? `${this._notes} | Cancelled: ${reason}`
        : `Cancelled: ${reason}`;
    }
    this._updatedAt = new Date();
  }
}
