import { randomUUID } from "node:crypto";
import { STOCK_SESSION_STATUS, type StockSessionStatus } from "@occd/config";
import {
  ValidationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface DailyStockSessionItemProps {
  id?: string;
  sessionId?: string;
  variantId: string;
  morningLoadedUnits?: number;
  topUpUnits?: number;
  soldUnits?: number;
  returnedSaleableUnits?: number;
  returnedDamagedUnits?: number;
  stockDiscrepancyUnits?: number;
  notes?: string | null;
}

export class DailyStockSessionItemEntity {
  private constructor(
    private readonly _id: string,
    private _sessionId: string,
    private readonly _variantId: string,
    private _morningLoadedUnits: number,
    private _topUpUnits: number,
    private _soldUnits: number,
    private _returnedSaleableUnits: number,
    private _returnedDamagedUnits: number,
    private _stockDiscrepancyUnits: number,
    private _notes: string | null,
  ) {}

  public static create(
    props: DailyStockSessionItemProps,
  ): DailyStockSessionItemEntity {
    const id = props.id || randomUUID();
    const sessionId = props.sessionId || "";
    const variantId = props.variantId?.trim();

    if (!variantId || !UUID_REGEX.test(variantId)) {
      throw new ValidationError(
        "Invalid product variant ID for stock session item",
      );
    }

    return new DailyStockSessionItemEntity(
      id,
      sessionId,
      variantId,
      Math.max(0, props.morningLoadedUnits ?? 0),
      Math.max(0, props.topUpUnits ?? 0),
      Math.max(0, props.soldUnits ?? 0),
      Math.max(0, props.returnedSaleableUnits ?? 0),
      Math.max(0, props.returnedDamagedUnits ?? 0),
      props.stockDiscrepancyUnits ?? 0,
      props.notes?.trim() || null,
    );
  }

  public get id(): string {
    return this._id;
  }
  public get sessionId(): string {
    return this._sessionId;
  }
  public set sessionId(id: string) {
    if (!id || !UUID_REGEX.test(id)) {
      throw new ValidationError("Invalid session ID for session item");
    }
    this._sessionId = id;
  }
  public get variantId(): string {
    return this._variantId;
  }
  public get morningLoadedUnits(): number {
    return this._morningLoadedUnits;
  }
  public get topUpUnits(): number {
    return this._topUpUnits;
  }
  public get soldUnits(): number {
    return this._soldUnits;
  }
  public get returnedSaleableUnits(): number {
    return this._returnedSaleableUnits;
  }
  public get returnedDamagedUnits(): number {
    return this._returnedDamagedUnits;
  }
  public get stockDiscrepancyUnits(): number {
    return this._stockDiscrepancyUnits;
  }
  public get notes(): string | null {
    return this._notes;
  }

  public addMorningLoadedUnits(units: number): void {
    if (units < 0)
      throw new ValidationError("Morning loaded units cannot be negative");
    this._morningLoadedUnits += units;
  }

  public addTopUpUnits(units: number): void {
    if (units < 0) throw new ValidationError("Top up units cannot be negative");
    this._topUpUnits += units;
  }

  public addSoldUnits(units: number): void {
    if (units < 0) throw new ValidationError("Sold units cannot be negative");
    this._soldUnits += units;
  }

  public setReturnsAndReconcile(
    saleableUnits: number,
    damagedUnits: number,
    notes?: string,
  ): void {
    if (saleableUnits < 0 || damagedUnits < 0) {
      throw new ValidationError("Returned units cannot be negative");
    }
    this._returnedSaleableUnits = saleableUnits;
    this._returnedDamagedUnits = damagedUnits;
    if (notes) this._notes = notes;

    const totalAvailable = this._morningLoadedUnits + this._topUpUnits;
    const expectedRemaining = totalAvailable - this._soldUnits;
    const actualRemaining =
      this._returnedSaleableUnits + this._returnedDamagedUnits;
    this._stockDiscrepancyUnits = actualRemaining - expectedRemaining;
  }
}

export interface DailyStockSessionProps {
  id?: string;
  sessionNumber: string;
  sessionDate: string;
  branchId: string;
  vehicleId: string;
  driverId: string;
  status?: StockSessionStatus;
  openingLoadingDocumentId?: string | null;
  totalMorningLoadedCrates?: number;
  totalMorningLoadedUnits?: number;
  totalTopUpCrates?: number;
  totalTopUpUnits?: number;
  totalSoldCrates?: number;
  totalSoldUnits?: number;
  totalSalesAmount?: number;
  totalReturnedSaleableCrates?: number;
  totalReturnedSaleableUnits?: number;
  totalReturnedDamagedCrates?: number;
  totalReturnedDamagedUnits?: number;
  expectedEmptiesBottles?: number;
  returnedEmptiesBottles?: number;
  emptiesDiscrepancyBottles?: number;
  stockDiscrepancyUnits?: number;
  cashCollected?: number;
  bankCollected?: number;
  telebirrCollected?: number;
  notes?: string | null;
  openedByUserId: string;
  closedByUserId?: string | null;
  openedAt?: Date;
  closedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
  items?: DailyStockSessionItemEntity[];
}

export class DailyStockSessionEntity {
  private constructor(
    private readonly _id: string,
    private readonly _sessionNumber: string,
    private readonly _sessionDate: string,
    private readonly _branchId: string,
    private readonly _vehicleId: string,
    private readonly _driverId: string,
    private _status: StockSessionStatus,
    private _openingLoadingDocumentId: string | null,
    private _totalMorningLoadedCrates: number,
    private _totalMorningLoadedUnits: number,
    private _totalTopUpCrates: number,
    private _totalTopUpUnits: number,
    private _totalSoldCrates: number,
    private _totalSoldUnits: number,
    private _totalSalesAmount: number,
    private _totalReturnedSaleableCrates: number,
    private _totalReturnedSaleableUnits: number,
    private _totalReturnedDamagedCrates: number,
    private _totalReturnedDamagedUnits: number,
    private _expectedEmptiesBottles: number,
    private _returnedEmptiesBottles: number,
    private _emptiesDiscrepancyBottles: number,
    private _stockDiscrepancyUnits: number,
    private _cashCollected: number,
    private _bankCollected: number,
    private _telebirrCollected: number,
    private _notes: string | null,
    private readonly _openedByUserId: string,
    private _closedByUserId: string | null,
    private readonly _openedAt: Date,
    private _closedAt: Date | null,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
    private _items: DailyStockSessionItemEntity[],
  ) {}

  public static create(props: DailyStockSessionProps): DailyStockSessionEntity {
    const id = props.id || randomUUID();
    const sessionNumber = props.sessionNumber?.trim();
    const sessionDate = props.sessionDate?.trim();
    const branchId = props.branchId?.trim();
    const vehicleId = props.vehicleId?.trim();
    const driverId = props.driverId?.trim();
    const openedByUserId = props.openedByUserId?.trim();

    if (!sessionNumber) {
      throw new ValidationError("Session number is required");
    }
    if (!sessionDate || !/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
      throw new ValidationError("Session date must be formatted as YYYY-MM-DD");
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
    if (!openedByUserId || !UUID_REGEX.test(openedByUserId)) {
      throw new ValidationError("Invalid opener user ID");
    }

    const items = (props.items ?? []).map((item) => {
      item.sessionId = id;
      return item;
    });

    return new DailyStockSessionEntity(
      id,
      sessionNumber,
      sessionDate,
      branchId,
      vehicleId,
      driverId,
      props.status ?? STOCK_SESSION_STATUS.OPEN,
      props.openingLoadingDocumentId ?? null,
      props.totalMorningLoadedCrates ?? 0,
      props.totalMorningLoadedUnits ?? 0,
      props.totalTopUpCrates ?? 0,
      props.totalTopUpUnits ?? 0,
      props.totalSoldCrates ?? 0,
      props.totalSoldUnits ?? 0,
      props.totalSalesAmount ?? 0,
      props.totalReturnedSaleableCrates ?? 0,
      props.totalReturnedSaleableUnits ?? 0,
      props.totalReturnedDamagedCrates ?? 0,
      props.totalReturnedDamagedUnits ?? 0,
      props.expectedEmptiesBottles ?? 0,
      props.returnedEmptiesBottles ?? 0,
      props.emptiesDiscrepancyBottles ?? 0,
      props.stockDiscrepancyUnits ?? 0,
      props.cashCollected ?? 0,
      props.bankCollected ?? 0,
      props.telebirrCollected ?? 0,
      props.notes?.trim() || null,
      openedByUserId,
      props.closedByUserId ?? null,
      props.openedAt ?? new Date(),
      props.closedAt ?? null,
      props.createdAt ?? new Date(),
      props.updatedAt ?? new Date(),
      items,
    );
  }

  // Getters
  public get id(): string {
    return this._id;
  }
  public get sessionNumber(): string {
    return this._sessionNumber;
  }
  public get sessionDate(): string {
    return this._sessionDate;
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
  public get status(): StockSessionStatus {
    return this._status;
  }
  public get openingLoadingDocumentId(): string | null {
    return this._openingLoadingDocumentId;
  }
  public get totalMorningLoadedCrates(): number {
    return this._totalMorningLoadedCrates;
  }
  public get totalMorningLoadedUnits(): number {
    return this._totalMorningLoadedUnits;
  }
  public get totalTopUpCrates(): number {
    return this._totalTopUpCrates;
  }
  public get totalTopUpUnits(): number {
    return this._totalTopUpUnits;
  }
  public get totalSoldCrates(): number {
    return this._totalSoldCrates;
  }
  public get totalSoldUnits(): number {
    return this._totalSoldUnits;
  }
  public get totalSalesAmount(): number {
    return this._totalSalesAmount;
  }
  public get totalReturnedSaleableCrates(): number {
    return this._totalReturnedSaleableCrates;
  }
  public get totalReturnedSaleableUnits(): number {
    return this._totalReturnedSaleableUnits;
  }
  public get totalReturnedDamagedCrates(): number {
    return this._totalReturnedDamagedCrates;
  }
  public get totalReturnedDamagedUnits(): number {
    return this._totalReturnedDamagedUnits;
  }
  public get expectedEmptiesBottles(): number {
    return this._expectedEmptiesBottles;
  }
  public get returnedEmptiesBottles(): number {
    return this._returnedEmptiesBottles;
  }
  public get emptiesDiscrepancyBottles(): number {
    return this._emptiesDiscrepancyBottles;
  }
  public get stockDiscrepancyUnits(): number {
    return this._stockDiscrepancyUnits;
  }
  public get cashCollected(): number {
    return this._cashCollected;
  }
  public get bankCollected(): number {
    return this._bankCollected;
  }
  public get telebirrCollected(): number {
    return this._telebirrCollected;
  }
  public get notes(): string | null {
    return this._notes;
  }
  public get openedByUserId(): string {
    return this._openedByUserId;
  }
  public get closedByUserId(): string | null {
    return this._closedByUserId;
  }
  public get openedAt(): Date {
    return this._openedAt;
  }
  public get closedAt(): Date | null {
    return this._closedAt;
  }
  public get createdAt(): Date {
    return this._createdAt;
  }
  public get updatedAt(): Date {
    return this._updatedAt;
  }
  public get items(): DailyStockSessionItemEntity[] {
    return [...this._items];
  }

  public setOpeningLoading(
    loadingDocId: string,
    crates: number,
    units: number,
  ): void {
    if (this._status !== STOCK_SESSION_STATUS.OPEN) {
      throw new BusinessRuleError(
        "Cannot modify loading document for a non-open stock session",
      );
    }
    this._openingLoadingDocumentId = loadingDocId;
    this._totalMorningLoadedCrates = crates;
    this._totalMorningLoadedUnits = units;
    this._updatedAt = new Date();
  }

  public addTopUpAllocation(
    crates: number,
    units: number,
    itemTopUps: { variantId: string; units: number }[],
  ): void {
    if (this._status !== STOCK_SESSION_STATUS.OPEN) {
      throw new BusinessRuleError(
        "Cannot add top-up allocation to a non-open stock session",
      );
    }
    this._totalTopUpCrates += crates;
    this._totalTopUpUnits += units;

    for (const topUp of itemTopUps) {
      let line = this._items.find((i) => i.variantId === topUp.variantId);
      if (!line) {
        line = DailyStockSessionItemEntity.create({
          sessionId: this._id,
          variantId: topUp.variantId,
          topUpUnits: topUp.units,
        });
        this._items.push(line);
      } else {
        line.addTopUpUnits(topUp.units);
      }
    }
    this._updatedAt = new Date();
  }

  public recordSalesProgress(params: {
    soldCrates: number;
    soldUnits: number;
    salesAmount: number;
    expectedEmptiesBottles?: number;
    cashCollected?: number;
    bankCollected?: number;
    telebirrCollected?: number;
    itemSales?: { variantId: string; soldUnits: number }[];
  }): void {
    if (this._status !== STOCK_SESSION_STATUS.OPEN) {
      throw new BusinessRuleError(
        "Cannot record sales on a non-open stock session",
      );
    }
    this._totalSoldCrates += Math.max(0, params.soldCrates);
    this._totalSoldUnits += Math.max(0, params.soldUnits);
    this._totalSalesAmount += Math.max(0, params.salesAmount);
    if (params.expectedEmptiesBottles !== undefined) {
      this._expectedEmptiesBottles += Math.max(
        0,
        params.expectedEmptiesBottles,
      );
    }
    if (params.cashCollected !== undefined) {
      this._cashCollected += Math.max(0, params.cashCollected);
    }
    if (params.bankCollected !== undefined) {
      this._bankCollected += Math.max(0, params.bankCollected);
    }
    if (params.telebirrCollected !== undefined) {
      this._telebirrCollected += Math.max(0, params.telebirrCollected);
    }

    if (params.itemSales) {
      for (const sale of params.itemSales) {
        let line = this._items.find((i) => i.variantId === sale.variantId);
        if (!line) {
          line = DailyStockSessionItemEntity.create({
            sessionId: this._id,
            variantId: sale.variantId,
            soldUnits: sale.soldUnits,
          });
          this._items.push(line);
        } else {
          line.addSoldUnits(sale.soldUnits);
        }
      }
    }
    this._updatedAt = new Date();
  }

  public closeAndReconcile(params: {
    closedByUserId: string;
    returnedSaleableCrates: number;
    returnedSaleableUnits: number;
    returnedDamagedCrates: number;
    returnedDamagedUnits: number;
    returnedEmptiesBottles: number;
    itemReturns: {
      variantId: string;
      returnedSaleableUnits: number;
      returnedDamagedUnits: number;
      notes?: string;
    }[];
    cashHandedIn?: number;
    notes?: string;
  }): void {
    if (this._status !== STOCK_SESSION_STATUS.OPEN) {
      throw new BusinessRuleError(
        `Cannot close session with status ${this._status}`,
      );
    }
    if (!params.closedByUserId || !UUID_REGEX.test(params.closedByUserId)) {
      throw new ValidationError("Invalid closed by user ID");
    }

    this._totalReturnedSaleableCrates = Math.max(
      0,
      params.returnedSaleableCrates,
    );
    this._totalReturnedSaleableUnits = Math.max(
      0,
      params.returnedSaleableUnits,
    );
    this._totalReturnedDamagedCrates = Math.max(
      0,
      params.returnedDamagedCrates,
    );
    this._totalReturnedDamagedUnits = Math.max(0, params.returnedDamagedUnits);
    this._returnedEmptiesBottles = Math.max(0, params.returnedEmptiesBottles);

    // Apply returns per variant and compute discrepancy per variant
    for (const ret of params.itemReturns) {
      let line = this._items.find((i) => i.variantId === ret.variantId);
      if (!line) {
        line = DailyStockSessionItemEntity.create({
          sessionId: this._id,
          variantId: ret.variantId,
          returnedSaleableUnits: ret.returnedSaleableUnits,
          returnedDamagedUnits: ret.returnedDamagedUnits,
          notes: ret.notes,
        });
        this._items.push(line);
      }
      line.setReturnsAndReconcile(
        ret.returnedSaleableUnits,
        ret.returnedDamagedUnits,
        ret.notes,
      );
    }

    // Compute total session stock discrepancy
    this._stockDiscrepancyUnits = this._items.reduce(
      (sum, item) => sum + item.stockDiscrepancyUnits,
      0,
    );

    // Expected empties = total sold units (for returnable RGB products)
    // Empties discrepancy = returned empties - expected empties (negative = shortfall/deposit owed, positive = extra empties returned)
    this._emptiesDiscrepancyBottles =
      this._returnedEmptiesBottles - this._expectedEmptiesBottles;

    if (params.cashHandedIn !== undefined && params.cashHandedIn > 0) {
      this._cashCollected = params.cashHandedIn;
    }
    if (params.notes) {
      this._notes = params.notes;
    }

    this._closedByUserId = params.closedByUserId;
    this._closedAt = new Date();
    this._status = STOCK_SESSION_STATUS.CLOSED;
    this._updatedAt = new Date();
  }

  public cancel(userId: string, reason?: string): void {
    if (this._status !== STOCK_SESSION_STATUS.OPEN) {
      throw new BusinessRuleError(
        `Cannot cancel session in status ${this._status}`,
      );
    }
    this._status = STOCK_SESSION_STATUS.CANCELLED;
    this._closedByUserId = userId;
    this._closedAt = new Date();
    if (reason) {
      this._notes = this._notes
        ? `${this._notes} | Cancelled: ${reason}`
        : `Cancelled: ${reason}`;
    }
    this._updatedAt = new Date();
  }
}
