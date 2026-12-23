import { describe, it, expect, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import { STOCK_MOVEMENT_TYPES, STOCK_TRANSFER_STATUS } from "@occd/config";
import { StockTransferEntity } from "../src/modules/inventory/domain/stock-transfer.entity.js";
import { WarehouseInventoryBalanceEntity } from "../src/modules/inventory/domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../src/modules/inventory/domain/inventory-movement.entity.js";
import { StockTransferRepositoryPort } from "../src/modules/inventory/application/ports/stock-transfer-repository.port.js";
import { WarehouseBalanceRepositoryPort } from "../src/modules/inventory/application/ports/warehouse-balance-repository.port.js";
import { InventoryMovementRepositoryPort } from "../src/modules/inventory/application/ports/inventory-movement-repository.port.js";
import {
  InventoryTransactionPort,
  InventoryUnitOfWork,
} from "../src/modules/inventory/application/ports/inventory-transaction.port.js";
import {
  ProductReadPort,
  ProductVariantReadModel,
} from "../src/modules/products/application/ports/product-read.port.js";
import {
  BranchReadPort,
  BranchReadModel,
} from "../src/modules/inventory/application/ports/branch-read.port.js";
import { CreateStockTransferUseCase } from "../src/modules/inventory/application/use-cases/create-stock-transfer.use-case.js";
import { ApproveStockTransferUseCase } from "../src/modules/inventory/application/use-cases/approve-stock-transfer.use-case.js";
import { DispatchStockTransferUseCase } from "../src/modules/inventory/application/use-cases/dispatch-stock-transfer.use-case.js";
import { ReceiveStockTransferUseCase } from "../src/modules/inventory/application/use-cases/receive-stock-transfer.use-case.js";
import { CancelStockTransferUseCase } from "../src/modules/inventory/application/use-cases/cancel-stock-transfer.use-case.js";
import { ListStockTransfersUseCase } from "../src/modules/inventory/application/use-cases/list-stock-transfers.use-case.js";
import { GetStockTransferByIdUseCase } from "../src/modules/inventory/application/use-cases/get-stock-transfer-by-id.use-case.js";
import {
  ValidationError,
  NotFoundError,
  BusinessRuleError,
} from "../src/shared/errors/app-error.js";
import { StockTransferDto, StockTransferItemDto } from "@occd/contracts";

// ============================================================
// Test In-Memory Repository Implementations
// ============================================================

class InMemoryStockTransferRepository implements StockTransferRepositoryPort {
  public transfers = new Map<string, StockTransferEntity>();
  private sequence = 1;

  async generateTransferNumber(branchCode: string): Promise<string> {
    const padded = String(this.sequence++).padStart(5, "0");
    return `TRF-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string): Promise<StockTransferEntity | null> {
    const t = this.transfers.get(id);
    return t ? this.clone(t) : null;
  }

  async findByTransferNumber(
    transferNumber: string,
  ): Promise<StockTransferEntity | null> {
    for (const t of this.transfers.values()) {
      if (t.transferNumber === transferNumber.trim()) {
        return this.clone(t);
      }
    }
    return null;
  }

  async save(transfer: StockTransferEntity): Promise<StockTransferEntity> {
    const cloned = this.clone(transfer);
    this.transfers.set(cloned.id, cloned);
    return this.clone(cloned);
  }

  async findByIdWithDetails(id: string): Promise<StockTransferDto | null> {
    const t = this.transfers.get(id);
    if (!t) return null;

    const items: StockTransferItemDto[] = t.items.map((i) => ({
      id: i.id,
      transferId: t.id,
      variantId: i.variantId,
      variantSku: `SKU-${i.variantId.substring(0, 8)}`,
      variantName: "Beverage Variant",
      productName: "Soft Drink",
      unitsPerCrate: 24,
      quantityRequested: i.quantityRequested,
      quantityDispatched: i.quantityDispatched,
      quantityReceived: i.quantityReceived,
      quantityDamaged: i.quantityDamaged,
      batchNumber: i.batchNumber,
      notes: i.notes,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
    }));

    return {
      id: t.id,
      transferNumber: t.transferNumber,
      sourceBranchId: t.sourceBranchId,
      sourceBranchName: "Bale Robe Central Hub",
      destinationBranchId: t.destinationBranchId,
      destinationBranchName: "Ginir Branch",
      status: t.status,
      vehicleId: t.vehicleId,
      vehiclePlateNumber: "ET-3-12345",
      driverId: t.driverId,
      driverName: "Ahmed Driver",
      notes: t.notes,
      requestedByUserId: t.requestedByUserId,
      requestedByUserName: "Branch Admin",
      approvedByUserId: t.approvedByUserId,
      approvedByUserName: "Super Admin",
      dispatchedByUserId: t.dispatchedByUserId,
      dispatchedByUserName: "Warehouse Manager",
      receivedByUserId: t.receivedByUserId,
      receivedByUserName: "Ginir Receiver",
      requestedAt: t.requestedAt,
      approvedAt: t.approvedAt,
      dispatchedAt: t.dispatchedAt,
      receivedAt: t.receivedAt,
      items,
      totalRequestedUnits: t.totalRequestedUnits,
      totalDispatchedUnits: t.totalDispatchedUnits,
      totalReceivedUnits: t.totalReceivedUnits,
      totalDamagedUnits: t.totalDamagedUnits,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    };
  }

  async list(
    filters: any,
  ): Promise<{ transfers: StockTransferDto[]; total: number }> {
    const list: StockTransferDto[] = [];
    for (const t of this.transfers.values()) {
      if (filters.status && t.status !== filters.status) continue;
      if (filters.sourceBranchId && t.sourceBranchId !== filters.sourceBranchId)
        continue;
      if (
        filters.destinationBranchId &&
        t.destinationBranchId !== filters.destinationBranchId
      )
        continue;
      const details = await this.findByIdWithDetails(t.id);
      if (details) list.push(details);
    }
    return { transfers: list, total: list.length };
  }

  private clone(t: StockTransferEntity): StockTransferEntity {
    return StockTransferEntity.create({
      id: t.id,
      transferNumber: t.transferNumber,
      sourceBranchId: t.sourceBranchId,
      destinationBranchId: t.destinationBranchId,
      status: t.status,
      vehicleId: t.vehicleId,
      driverId: t.driverId,
      notes: t.notes,
      requestedByUserId: t.requestedByUserId,
      approvedByUserId: t.approvedByUserId,
      dispatchedByUserId: t.dispatchedByUserId,
      receivedByUserId: t.receivedByUserId,
      requestedAt: t.requestedAt,
      approvedAt: t.approvedAt,
      dispatchedAt: t.dispatchedAt,
      receivedAt: t.receivedAt,
      items: t.items.map((i) => ({
        id: i.id,
        transferId: i.transferId,
        variantId: i.variantId,
        quantityRequested: i.quantityRequested,
        quantityDispatched: i.quantityDispatched,
        quantityReceived: i.quantityReceived,
        quantityDamaged: i.quantityDamaged,
        batchNumber: i.batchNumber,
        notes: i.notes,
        createdAt: i.createdAt,
        updatedAt: i.updatedAt,
      })),
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    });
  }
}

class InMemoryWarehouseBalanceRepository implements WarehouseBalanceRepositoryPort {
  public balances = new Map<string, WarehouseInventoryBalanceEntity>();

  private makeKey(branchId: string, variantId: string): string {
    return `${branchId}:${variantId}`;
  }

  async findByBranchAndVariant(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null> {
    const b = this.balances.get(this.makeKey(branchId, variantId));
    return b ? this.clone(b) : null;
  }

  async findByBranchAndVariantForUpdate(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null> {
    return this.findByBranchAndVariant(branchId, variantId);
  }

  async listByBranch(branchId: string, filter?: any): Promise<any> {
    const items = Array.from(this.balances.values()).filter(
      (b) => b.branchId === branchId,
    );
    return {
      items,
      total: items.length,
      page: filter?.page ?? 1,
      limit: filter?.limit ?? 50,
      totalPages: 1,
    };
  }

  async findManyByBranchAndVariantsForUpdate(
    branchId: string,
    variantIds: string[],
  ): Promise<Map<string, WarehouseInventoryBalanceEntity>> {
    const res = new Map<string, WarehouseInventoryBalanceEntity>();
    for (const vid of variantIds) {
      const b = this.balances.get(this.makeKey(branchId, vid));
      if (b) res.set(vid, this.clone(b));
    }
    return res;
  }

  async save(
    balance: WarehouseInventoryBalanceEntity,
  ): Promise<WarehouseInventoryBalanceEntity> {
    const key = this.makeKey(balance.branchId, balance.variantId);
    this.balances.set(key, this.clone(balance));
    return this.clone(balance);
  }

  async saveBatch(
    balances: WarehouseInventoryBalanceEntity[],
  ): Promise<WarehouseInventoryBalanceEntity[]> {
    const saved: WarehouseInventoryBalanceEntity[] = [];
    for (const b of balances) {
      saved.push(await this.save(b));
    }
    return saved;
  }

  async list(): Promise<any> {
    return {
      items: Array.from(this.balances.values()),
      total: this.balances.size,
    };
  }

  private clone(
    b: WarehouseInventoryBalanceEntity,
  ): WarehouseInventoryBalanceEntity {
    return WarehouseInventoryBalanceEntity.reconstitute({
      id: b.id,
      branchId: b.branchId,
      variantId: b.variantId,
      quantityOnHand: b.quantityOnHand,
      quantityReserved: b.quantityReserved,
      updatedAt: b.updatedAt,
    });
  }
}

class InMemoryMovementRepository implements InventoryMovementRepositoryPort {
  public movements: InventoryMovementEntity[] = [];

  async findById(id: string): Promise<InventoryMovementEntity | null> {
    return this.movements.find((m) => m.id === id) ?? null;
  }

  async save(
    movement: InventoryMovementEntity,
  ): Promise<InventoryMovementEntity> {
    this.movements.push(movement);
    return movement;
  }

  async saveBatch(
    movements: InventoryMovementEntity[],
  ): Promise<InventoryMovementEntity[]> {
    this.movements.push(...movements);
    return movements;
  }

  async list(): Promise<any> {
    return { items: this.movements, total: this.movements.length };
  }
}

class FakeTransactionAdapter implements InventoryTransactionPort {
  constructor(
    private readonly balanceRepo: InMemoryWarehouseBalanceRepository,
    private readonly movementRepo: InMemoryMovementRepository,
    private readonly transferRepo: InMemoryStockTransferRepository,
  ) {}

  async runInTransaction<T>(
    work: (uow: InventoryUnitOfWork) => Promise<T>,
  ): Promise<T> {
    const uow: InventoryUnitOfWork = {
      warehouseBalances: this.balanceRepo,
      movements: this.movementRepo,
      stockTransfers: this.transferRepo,
    };
    return await work(uow);
  }
}

class FakeBranchReadAdapter implements BranchReadPort {
  public branches = new Map<string, BranchReadModel>();

  async getBranchById(id: string): Promise<BranchReadModel | null> {
    return this.branches.get(id) ?? null;
  }

  async getBranchesByIds(branchIds: string[]): Promise<BranchReadModel[]> {
    return branchIds
      .map((id) => this.branches.get(id))
      .filter(Boolean) as BranchReadModel[];
  }

  async listBranches(): Promise<BranchReadModel[]> {
    return Array.from(this.branches.values());
  }
}

class FakeProductReadAdapter implements ProductReadPort {
  public variants = new Map<string, ProductVariantReadModel>();

  async getVariantById(id: string): Promise<ProductVariantReadModel | null> {
    return this.variants.get(id) ?? null;
  }

  async getVariantsByIds(ids: string[]): Promise<ProductVariantReadModel[]> {
    const result: ProductVariantReadModel[] = [];
    for (const id of ids) {
      const v = this.variants.get(id);
      if (v) result.push(v);
    }
    return result;
  }

  async getVariantBySku(sku: string): Promise<ProductVariantReadModel | null> {
    return (
      Array.from(this.variants.values()).find((v) => v.sku === sku) ?? null
    );
  }

  async getActiveCatalogVariants(): Promise<ProductVariantReadModel[]> {
    return Array.from(this.variants.values()).filter((v) => v.isActive);
  }
}

// ============================================================
// Test Suites
// ============================================================

describe("Milestone 2: Multi-Branch Transfers & In-Transit Isolation", () => {
  let transferRepo: InMemoryStockTransferRepository;
  let balanceRepo: InMemoryWarehouseBalanceRepository;
  let movementRepo: InMemoryMovementRepository;
  let transactionAdapter: FakeTransactionAdapter;
  let branchReadPort: FakeBranchReadAdapter;
  let productReadPort: FakeProductReadAdapter;

  const branchRobeId = randomUUID();
  const branchGinirId = randomUUID();
  const variantCokeId = randomUUID();
  const variantFantaId = randomUUID();
  const testUserId = randomUUID();

  beforeEach(() => {
    transferRepo = new InMemoryStockTransferRepository();
    balanceRepo = new InMemoryWarehouseBalanceRepository();
    movementRepo = new InMemoryMovementRepository();
    transactionAdapter = new FakeTransactionAdapter(
      balanceRepo,
      movementRepo,
      transferRepo,
    );
    branchReadPort = new FakeBranchReadAdapter();
    productReadPort = new FakeProductReadAdapter();

    branchReadPort.branches.set(branchRobeId, {
      id: branchRobeId,
      code: "BALE_ROBE",
      name: "Bale Robe Central Hub",
      isActive: true,
    });

    branchReadPort.branches.set(branchGinirId, {
      id: branchGinirId,
      code: "GINIR",
      name: "Ginir Branch",
      isActive: true,
    });

    productReadPort.variants.set(variantCokeId, {
      variantId: variantCokeId,
      productId: randomUUID(),
      productCode: "COKE",
      productName: "Coca-Cola",
      categoryId: randomUUID(),
      categoryCode: "SODA",
      categoryName: "Soda",
      brandId: randomUUID(),
      brandCode: "COCA_COLA",
      brandName: "Coca-Cola",
      sku: "CC-RGB-300",
      variantName: "300ml RGB",
      packagingType: "RGB",
      sizeVolume: "300ml",
      unitsPerCrate: 24,
      unitPrice: "25.00",
      isActive: true,
    });

    productReadPort.variants.set(variantFantaId, {
      variantId: variantFantaId,
      productId: randomUUID(),
      productCode: "FANTA",
      productName: "Fanta Orange",
      categoryId: randomUUID(),
      categoryCode: "SODA",
      categoryName: "Soda",
      brandId: randomUUID(),
      brandCode: "FANTA",
      brandName: "Fanta",
      sku: "FA-RGB-300",
      variantName: "300ml RGB",
      packagingType: "RGB",
      sizeVolume: "300ml",
      unitsPerCrate: 24,
      unitPrice: "25.00",
      isActive: true,
    });
  });

  describe("StockTransferEntity (Domain Invariants)", () => {
    it("creates transfer with valid items and calculates total quantities", () => {
      const transfer = StockTransferEntity.create({
        transferNumber: "TRF-BALE_ROBE-00001",
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        items: [
          { variantId: variantCokeId, quantityRequested: 240 },
          { variantId: variantFantaId, quantityRequested: 120 },
        ],
      });

      expect(transfer.status).toBe(STOCK_TRANSFER_STATUS.REQUESTED);
      expect(transfer.totalRequestedUnits).toBe(360);
      expect(transfer.totalDispatchedUnits).toBe(0);
      expect(transfer.totalReceivedUnits).toBe(0);
      expect(transfer.totalDamagedUnits).toBe(0);
    });

    it("throws ValidationError when source and destination branches are identical", () => {
      expect(() =>
        StockTransferEntity.create({
          transferNumber: "TRF-001",
          sourceBranchId: branchRobeId,
          destinationBranchId: branchRobeId,
          items: [{ variantId: variantCokeId, quantityRequested: 24 }],
        }),
      ).toThrow(ValidationError);
    });

    it("throws BusinessRuleError when receiving more units than dispatched", () => {
      const transfer = StockTransferEntity.create({
        transferNumber: "TRF-001",
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        status: STOCK_TRANSFER_STATUS.APPROVED,
        items: [{ variantId: variantCokeId, quantityRequested: 100 }],
      });

      transfer.dispatch({ userId: testUserId });
      expect(transfer.status).toBe(STOCK_TRANSFER_STATUS.IN_TRANSIT);

      // Try receiving 90 good + 20 damaged = 110 (exceeds 100 dispatched)
      expect(() =>
        transfer.receive({
          userId: testUserId,
          receivedItems: [
            {
              variantId: variantCokeId,
              quantityReceived: 90,
              quantityDamaged: 20,
            },
          ],
        }),
      ).toThrow(BusinessRuleError);
    });

    it("prevents cancelling an IN_TRANSIT transfer", () => {
      const transfer = StockTransferEntity.create({
        transferNumber: "TRF-001",
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        status: STOCK_TRANSFER_STATUS.APPROVED,
        items: [{ variantId: variantCokeId, quantityRequested: 100 }],
      });

      transfer.dispatch({ userId: testUserId });
      expect(transfer.status).toBe(STOCK_TRANSFER_STATUS.IN_TRANSIT);

      expect(() => transfer.cancel(testUserId, "Wrong destination")).toThrow(
        BusinessRuleError,
      );
    });
  });

  describe("End-to-End Inter-Branch Workflow: Bale Robe -> In-Transit -> Ginir Receiving with Breakage", () => {
    it("completes full transfer lifecycle with exact stock isolation and transit breakage logging", async () => {
      // 1. Initial State: Bale Robe has 10,000 Coke and 5,000 Fanta. Ginir has 0 of both.
      const initialRobeCoke = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCokeId,
        quantityOnHand: 10000,
        quantityReserved: 0,
      });
      const initialRobeFanta = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantFantaId,
        quantityOnHand: 5000,
        quantityReserved: 0,
      });
      await balanceRepo.save(initialRobeCoke);
      await balanceRepo.save(initialRobeFanta);

      // 2. Step 1: Create Stock Transfer Request from Bale Robe to Ginir
      // Requesting 200 crates of Coke (4,800 bottles) and 100 crates of Fanta (2,400 bottles)
      const createUseCase = new CreateStockTransferUseCase(
        transferRepo,
        productReadPort,
        branchReadPort,
      );

      const created = await createUseCase.execute({
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        notes: "Bi-weekly depot replenishment shipment for Ginir branch",
        submitDirectly: true,
        items: [
          { variantId: variantCokeId, crates: 200 },
          { variantId: variantFantaId, crates: 100 },
        ],
        performedByUserId: testUserId,
      });

      expect(created.transferNumber).toMatch(/^TRF-BALE_ROBE-\d{5}$/);
      expect(created.status).toBe(STOCK_TRANSFER_STATUS.REQUESTED);
      expect(created.totalRequestedUnits).toBe(7200); // 4800 + 2400

      // 3. Step 2: Branch Manager Approves the Transfer
      const approveUseCase = new ApproveStockTransferUseCase(transferRepo);
      const approved = await approveUseCase.execute({
        transferId: created.id,
        performedByUserId: testUserId,
        notes: "Approved for morning convoy dispatch",
      });

      expect(approved.status).toBe(STOCK_TRANSFER_STATUS.APPROVED);

      // 4. Step 3: Dispatch Transfer onto Truck (IN_TRANSIT Isolation)
      const dispatchUseCase = new DispatchStockTransferUseCase(
        transferRepo,
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      const vehicleId = randomUUID();
      const driverId = randomUUID();

      const dispatched = await dispatchUseCase.execute({
        transferId: created.id,
        performedByUserId: testUserId,
        vehicleId,
        driverId,
        notes: "Loaded on Isuzu NPR plate 3-12345",
      });

      expect(dispatched.status).toBe(STOCK_TRANSFER_STATUS.IN_TRANSIT);
      expect(dispatched.totalDispatchedUnits).toBe(7200);

      // VERIFY CRITICAL INVARIANT: In-Transit Isolation!
      // Source branch (Bale Robe) stock MUST be deducted:
      const robeCokeAfterDispatch = await balanceRepo.findByBranchAndVariant(
        branchRobeId,
        variantCokeId,
      );
      const robeFantaAfterDispatch = await balanceRepo.findByBranchAndVariant(
        branchRobeId,
        variantFantaId,
      );
      expect(robeCokeAfterDispatch!.quantityOnHand).toBe(5200); // 10000 - 4800
      expect(robeFantaAfterDispatch!.quantityOnHand).toBe(2600); // 5000 - 2400

      // Destination branch (Ginir) stock MUST STILL BE 0! Stock is isolated in transit!
      const ginirCokeDuringTransit = await balanceRepo.findByBranchAndVariant(
        branchGinirId,
        variantCokeId,
      );
      const ginirFantaDuringTransit = await balanceRepo.findByBranchAndVariant(
        branchGinirId,
        variantFantaId,
      );
      expect(ginirCokeDuringTransit).toBeNull();
      expect(ginirFantaDuringTransit).toBeNull();

      // Verify TRANSFER_OUT audit movement logged at source branch
      const outMovements = movementRepo.movements.filter(
        (m) => m.movementType === STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
      );
      expect(outMovements).toHaveLength(2);
      expect(
        outMovements.find((m) => m.variantId === variantCokeId)!.quantityDelta,
      ).toBe(-4800);
      expect(
        outMovements.find((m) => m.variantId === variantFantaId)!.quantityDelta,
      ).toBe(-2400);

      // 5. Step 4: Truck Arrives at Ginir Branch & Receives Shipment with Transit Breakage
      // Out of 200 crates of Coke (4800 bottles):
      // - 198 crates received in good condition (4752 bottles)
      // - 2 crates damaged/broken in transit (48 bottles)
      // Out of 100 crates of Fanta (2400 bottles):
      // - 100 crates received in good condition (2400 bottles, 0 breakage)
      const receiveUseCase = new ReceiveStockTransferUseCase(
        transferRepo,
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      const received = await receiveUseCase.execute({
        transferId: created.id,
        performedByUserId: testUserId,
        notes:
          "Delivered to Ginir central warehouse. 2 crates Coke RGB shattered in rough road section.",
        items: [
          {
            variantId: variantCokeId,
            receivedCrates: 198,
            damagedCrates: 2,
            notes:
              "2 crates shattered in transit due to rough unpaved mountain pass",
          },
          {
            variantId: variantFantaId,
            receivedCrates: 100,
            damagedCrates: 0,
          },
        ],
      });

      expect(received.status).toBe(STOCK_TRANSFER_STATUS.RECEIVED);
      expect(received.totalReceivedUnits).toBe(7152); // 4752 + 2400
      expect(received.totalDamagedUnits).toBe(48); // 48 broken bottles

      // VERIFY DESTINATION STOCK POSTING:
      // Ginir warehouse now contains exactly the net good stock!
      const ginirCokeFinal = await balanceRepo.findByBranchAndVariant(
        branchGinirId,
        variantCokeId,
      );
      const ginirFantaFinal = await balanceRepo.findByBranchAndVariant(
        branchGinirId,
        variantFantaId,
      );
      expect(ginirCokeFinal!.quantityOnHand).toBe(4752);
      expect(ginirFantaFinal!.quantityOnHand).toBe(2400);

      // VERIFY TRANSFER_IN AND RETURN_DAMAGE AUDIT MOVEMENTS:
      const inMovements = movementRepo.movements.filter(
        (m) => m.movementType === STOCK_MOVEMENT_TYPES.TRANSFER_IN,
      );
      expect(inMovements).toHaveLength(2);
      expect(
        inMovements.find((m) => m.variantId === variantCokeId)!.quantityDelta,
      ).toBe(4752);
      expect(
        inMovements.find((m) => m.variantId === variantFantaId)!.quantityDelta,
      ).toBe(2400);

      // Transit damage movement recorded for the 48 broken bottles:
      const damageMovements = movementRepo.movements.filter(
        (m) => m.movementType === STOCK_MOVEMENT_TYPES.RETURN_DAMAGE,
      );
      expect(damageMovements).toHaveLength(1);
      expect(damageMovements[0]!.quantityDelta).toBe(-48);
      expect(damageMovements[0]!.variantId).toBe(variantCokeId);
      expect(damageMovements[0]!.notes).toContain(
        "Transit breakage for CC-RGB-300 logged on transfer",
      );
    });

    it("fails to dispatch when source warehouse has insufficient available balance", async () => {
      // Source only has 50 units
      const lowStockBalance = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCokeId,
        quantityOnHand: 50,
        quantityReserved: 0,
      });
      await balanceRepo.save(lowStockBalance);

      const createUseCase = new CreateStockTransferUseCase(
        transferRepo,
        productReadPort,
        branchReadPort,
      );
      const approveUseCase = new ApproveStockTransferUseCase(transferRepo);
      const dispatchUseCase = new DispatchStockTransferUseCase(
        transferRepo,
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      const transfer = await createUseCase.execute({
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        items: [{ variantId: variantCokeId, units: 100 }], // Needs 100, only has 50
      });

      await approveUseCase.execute({
        transferId: transfer.id,
        performedByUserId: testUserId,
      });

      await expect(
        dispatchUseCase.execute({
          transferId: transfer.id,
          performedByUserId: testUserId,
        }),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("allows cancelling a requested transfer", async () => {
      const createUseCase = new CreateStockTransferUseCase(
        transferRepo,
        productReadPort,
        branchReadPort,
      );
      const cancelUseCase = new CancelStockTransferUseCase(transferRepo);

      const transfer = await createUseCase.execute({
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        items: [{ variantId: variantCokeId, units: 24 }],
      });

      const cancelled = await cancelUseCase.execute({
        transferId: transfer.id,
        performedByUserId: testUserId,
        reason: "Cancelled due to road blockage on Robe-Ginir route",
      });

      expect(cancelled.status).toBe(STOCK_TRANSFER_STATUS.CANCELLED);
      expect(cancelled.notes).toContain("Cancelled due to road blockage");
    });
  });

  describe("Query Use Cases (List & GetById)", () => {
    it("lists transfers with status filter and pagination", async () => {
      const createUseCase = new CreateStockTransferUseCase(
        transferRepo,
        productReadPort,
        branchReadPort,
      );
      const listUseCase = new ListStockTransfersUseCase(transferRepo);
      const getByIdUseCase = new GetStockTransferByIdUseCase(transferRepo);

      const t1 = await createUseCase.execute({
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        items: [{ variantId: variantCokeId, units: 24 }],
      });

      const listResult = await listUseCase.execute({
        sourceBranchId: branchRobeId,
        page: 1,
        limit: 10,
      });

      expect(listResult.total).toBe(1);
      expect(listResult.items[0]!.id).toBe(t1.id);

      const byId = await getByIdUseCase.execute(t1.id);
      expect(byId.transferNumber).toBe(t1.transferNumber);
      expect(byId.sourceBranchName).toBe("Bale Robe Central Hub");
    });

    it("throws NotFoundError when transfer ID does not exist", async () => {
      const getByIdUseCase = new GetStockTransferByIdUseCase(transferRepo);
      await expect(getByIdUseCase.execute(randomUUID())).rejects.toThrow(
        NotFoundError,
      );
    });
  });
});
