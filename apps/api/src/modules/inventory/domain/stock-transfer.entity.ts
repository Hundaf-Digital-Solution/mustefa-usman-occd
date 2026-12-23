import { randomUUID } from "node:crypto";
import { type StockTransferStatus, STOCK_TRANSFER_STATUS } from "@occd/config";
import {
  ValidationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface StockTransferItemProps {
  id?: string;
  transferId?: string;
  variantId: string;
  quantityRequested: number;
  quantityDispatched?: number;
  quantityReceived?: number;
  quantityDamaged?: number;
  batchNumber?: string | null;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class StockTransferItemEntity {
  private constructor(
    private readonly _id: string,
    private _transferId: string,
    private readonly _variantId: string,
    private _quantityRequested: number,
    private _quantityDispatched: number,
    private _quantityReceived: number,
    private _quantityDamaged: number,
    private _batchNumber: string | null,
    private _notes: string | null,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  public static create(props: StockTransferItemProps): StockTransferItemEntity {
    const id = props.id || randomUUID();
    const transferId = props.transferId || "";
    const variantId = props.variantId?.trim();

    if (!variantId || !UUID_REGEX.test(variantId)) {
      throw new ValidationError("Invalid product variant ID for transfer item");
    }

    if (!props.quantityRequested || props.quantityRequested <= 0) {
      throw new ValidationError("Requested quantity must be greater than zero");
    }

    return new StockTransferItemEntity(
      id,
      transferId,
      variantId,
      props.quantityRequested,
      props.quantityDispatched ?? 0,
      props.quantityReceived ?? 0,
      props.quantityDamaged ?? 0,
      props.batchNumber?.trim() || null,
      props.notes?.trim() || null,
      props.createdAt ?? new Date(),
      props.updatedAt ?? new Date(),
    );
  }

  public get id(): string {
    return this._id;
  }
  public get transferId(): string {
    return this._transferId;
  }
  public set transferId(id: string) {
    this._transferId = id;
  }
  public get variantId(): string {
    return this._variantId;
  }
  public get quantityRequested(): number {
    return this._quantityRequested;
  }
  public get quantityDispatched(): number {
    return this._quantityDispatched;
  }
  public get quantityReceived(): number {
    return this._quantityReceived;
  }
  public get quantityDamaged(): number {
    return this._quantityDamaged;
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
  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public dispatch(quantity: number, batchNumber?: string | null): void {
    if (quantity <= 0) {
      throw new ValidationError(
        "Dispatched quantity must be greater than zero",
      );
    }
    this._quantityDispatched = quantity;
    if (batchNumber !== undefined) {
      this._batchNumber = batchNumber?.trim() || null;
    }
    this._updatedAt = new Date();
  }

  public receive(
    quantityReceived: number,
    quantityDamaged: number = 0,
    notes?: string | null,
  ): void {
    if (quantityReceived < 0) {
      throw new ValidationError("Received quantity cannot be negative");
    }
    if (quantityDamaged < 0) {
      throw new ValidationError("Damaged quantity cannot be negative");
    }
    if (quantityReceived + quantityDamaged > this._quantityDispatched) {
      throw new BusinessRuleError(
        `Total accounted units (${quantityReceived} received + ${quantityDamaged} damaged = ${
          quantityReceived + quantityDamaged
        }) cannot exceed dispatched units (${this._quantityDispatched})`,
      );
    }
    this._quantityReceived = quantityReceived;
    this._quantityDamaged = quantityDamaged;
    if (notes !== undefined) {
      this._notes = notes?.trim() || null;
    }
    this._updatedAt = new Date();
  }
}

export interface CreateStockTransferProps {
  id?: string;
  transferNumber: string;
  sourceBranchId: string;
  destinationBranchId: string;
  status?: StockTransferStatus;
  vehicleId?: string | null;
  driverId?: string | null;
  notes?: string | null;
  requestedByUserId?: string | null;
  approvedByUserId?: string | null;
  dispatchedByUserId?: string | null;
  receivedByUserId?: string | null;
  requestedAt?: Date | null;
  approvedAt?: Date | null;
  dispatchedAt?: Date | null;
  receivedAt?: Date | null;
  items: StockTransferItemProps[];
  createdAt?: Date;
  updatedAt?: Date;
}

export class StockTransferEntity {
  private constructor(
    private readonly _id: string,
    private readonly _transferNumber: string,
    private readonly _sourceBranchId: string,
    private readonly _destinationBranchId: string,
    private _status: StockTransferStatus,
    private _vehicleId: string | null,
    private _driverId: string | null,
    private _notes: string | null,
    private _requestedByUserId: string | null,
    private _approvedByUserId: string | null,
    private _dispatchedByUserId: string | null,
    private _receivedByUserId: string | null,
    private _requestedAt: Date | null,
    private _approvedAt: Date | null,
    private _dispatchedAt: Date | null,
    private _receivedAt: Date | null,
    private _items: StockTransferItemEntity[],
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  public static create(props: CreateStockTransferProps): StockTransferEntity {
    const id = props.id || randomUUID();
    const transferNumber = props.transferNumber?.trim();
    const sourceBranchId = props.sourceBranchId?.trim();
    const destinationBranchId = props.destinationBranchId?.trim();

    if (!transferNumber) {
      throw new ValidationError("Transfer number is required");
    }
    if (!sourceBranchId || !UUID_REGEX.test(sourceBranchId)) {
      throw new ValidationError("Invalid source branch ID");
    }
    if (!destinationBranchId || !UUID_REGEX.test(destinationBranchId)) {
      throw new ValidationError("Invalid destination branch ID");
    }
    if (sourceBranchId === destinationBranchId) {
      throw new ValidationError(
        "Source and destination branches cannot be the same",
      );
    }
    if (!Array.isArray(props.items) || props.items.length === 0) {
      throw new ValidationError(
        "Stock transfer must contain at least one item",
      );
    }

    const items = props.items.map((itemProps) => {
      const item = StockTransferItemEntity.create(itemProps);
      item.transferId = id;
      return item;
    });

    const status = props.status ?? STOCK_TRANSFER_STATUS.REQUESTED;
    const requestedAt =
      status === STOCK_TRANSFER_STATUS.REQUESTED
        ? (props.requestedAt ?? new Date())
        : (props.requestedAt ?? null);

    return new StockTransferEntity(
      id,
      transferNumber,
      sourceBranchId,
      destinationBranchId,
      status,
      props.vehicleId?.trim() || null,
      props.driverId?.trim() || null,
      props.notes?.trim() || null,
      props.requestedByUserId?.trim() || null,
      props.approvedByUserId?.trim() || null,
      props.dispatchedByUserId?.trim() || null,
      props.receivedByUserId?.trim() || null,
      requestedAt,
      props.approvedAt ?? null,
      props.dispatchedAt ?? null,
      props.receivedAt ?? null,
      items,
      props.createdAt ?? new Date(),
      props.updatedAt ?? new Date(),
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }
  public get transferNumber(): string {
    return this._transferNumber;
  }
  public get sourceBranchId(): string {
    return this._sourceBranchId;
  }
  public get destinationBranchId(): string {
    return this._destinationBranchId;
  }
  public get status(): StockTransferStatus {
    return this._status;
  }
  public get vehicleId(): string | null {
    return this._vehicleId;
  }
  public get driverId(): string | null {
    return this._driverId;
  }
  public get notes(): string | null {
    return this._notes;
  }
  public get requestedByUserId(): string | null {
    return this._requestedByUserId;
  }
  public get approvedByUserId(): string | null {
    return this._approvedByUserId;
  }
  public get dispatchedByUserId(): string | null {
    return this._dispatchedByUserId;
  }
  public get receivedByUserId(): string | null {
    return this._receivedByUserId;
  }
  public get requestedAt(): Date | null {
    return this._requestedAt;
  }
  public get approvedAt(): Date | null {
    return this._approvedAt;
  }
  public get dispatchedAt(): Date | null {
    return this._dispatchedAt;
  }
  public get receivedAt(): Date | null {
    return this._receivedAt;
  }
  public get items(): StockTransferItemEntity[] {
    return [...this._items];
  }
  public get createdAt(): Date {
    return this._createdAt;
  }
  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public get totalRequestedUnits(): number {
    return this._items.reduce((sum, item) => sum + item.quantityRequested, 0);
  }

  public get totalDispatchedUnits(): number {
    return this._items.reduce((sum, item) => sum + item.quantityDispatched, 0);
  }

  public get totalReceivedUnits(): number {
    return this._items.reduce((sum, item) => sum + item.quantityReceived, 0);
  }

  public get totalDamagedUnits(): number {
    return this._items.reduce((sum, item) => sum + item.quantityDamaged, 0);
  }

  // State Transition Methods

  public approve(userId: string, notes?: string | null): void {
    if (this._status !== STOCK_TRANSFER_STATUS.REQUESTED) {
      throw new BusinessRuleError(
        `Cannot approve transfer in status ${this._status}. Must be in REQUESTED status.`,
      );
    }
    this._status = STOCK_TRANSFER_STATUS.APPROVED;
    this._approvedByUserId = userId;
    this._approvedAt = new Date();
    if (notes) {
      this._notes = this._notes
        ? `${this._notes} | Approval note: ${notes}`
        : notes;
    }
    this._updatedAt = new Date();
  }

  public dispatch(params: {
    userId: string;
    vehicleId?: string | null;
    driverId?: string | null;
    dispatchedItems?: {
      variantId: string;
      quantityDispatched: number;
      batchNumber?: string | null;
    }[];
    notes?: string | null;
  }): void {
    if (
      this._status !== STOCK_TRANSFER_STATUS.APPROVED &&
      this._status !== STOCK_TRANSFER_STATUS.REQUESTED
    ) {
      throw new BusinessRuleError(
        `Cannot dispatch transfer in status ${this._status}. Must be in APPROVED or REQUESTED status.`,
      );
    }

    if (params.dispatchedItems && params.dispatchedItems.length > 0) {
      const dispatchedMap = new Map(
        params.dispatchedItems.map((d) => [d.variantId, d]),
      );
      for (const item of this._items) {
        const d = dispatchedMap.get(item.variantId);
        if (d) {
          item.dispatch(d.quantityDispatched, d.batchNumber);
        } else {
          // Default to requested
          item.dispatch(item.quantityRequested);
        }
      }
    } else {
      // Default: dispatch exactly the requested amounts
      for (const item of this._items) {
        item.dispatch(item.quantityRequested);
      }
    }

    this._status = STOCK_TRANSFER_STATUS.IN_TRANSIT;
    this._dispatchedByUserId = params.userId;
    this._dispatchedAt = new Date();
    if (params.vehicleId) this._vehicleId = params.vehicleId;
    if (params.driverId) this._driverId = params.driverId;
    if (params.notes) {
      this._notes = this._notes
        ? `${this._notes} | Dispatch note: ${params.notes}`
        : params.notes;
    }
    this._updatedAt = new Date();
  }

  public receive(params: {
    userId: string;
    receivedItems: {
      variantId: string;
      quantityReceived: number;
      quantityDamaged?: number;
      notes?: string | null;
    }[];
    notes?: string | null;
  }): void {
    if (this._status !== STOCK_TRANSFER_STATUS.IN_TRANSIT) {
      throw new BusinessRuleError(
        `Cannot receive transfer in status ${this._status}. Transfer must be IN_TRANSIT.`,
      );
    }

    const receivedMap = new Map(
      params.receivedItems.map((r) => [r.variantId, r]),
    );

    for (const item of this._items) {
      const r = receivedMap.get(item.variantId);
      if (!r) {
        throw new ValidationError(
          `Missing receiving quantities for variant ${item.variantId} in transfer manifest`,
        );
      }
      item.receive(r.quantityReceived, r.quantityDamaged ?? 0, r.notes);
    }

    this._status = STOCK_TRANSFER_STATUS.RECEIVED;
    this._receivedByUserId = params.userId;
    this._receivedAt = new Date();
    if (params.notes) {
      this._notes = this._notes
        ? `${this._notes} | Receiving note: ${params.notes}`
        : params.notes;
    }
    this._updatedAt = new Date();
  }

  public cancel(userId: string, reason: string): void {
    if (
      this._status === STOCK_TRANSFER_STATUS.IN_TRANSIT ||
      this._status === STOCK_TRANSFER_STATUS.RECEIVED
    ) {
      throw new BusinessRuleError(
        `Cannot cancel transfer in status ${this._status}. Once dispatched or received, transfer is locked.`,
      );
    }

    if (this._status === STOCK_TRANSFER_STATUS.CANCELLED) {
      throw new BusinessRuleError("Transfer is already cancelled");
    }

    this._status = STOCK_TRANSFER_STATUS.CANCELLED;
    this._notes = this._notes
      ? `${this._notes} | Cancelled by ${userId}: ${reason}`
      : `Cancelled by ${userId}: ${reason}`;
    this._updatedAt = new Date();
  }
}
