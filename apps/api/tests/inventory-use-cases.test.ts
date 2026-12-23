import { describe, it, expect, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import { STOCK_MOVEMENT_TYPES } from "@occd/config";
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
import { WarehouseInventoryBalanceEntity } from "../src/modules/inventory/domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../src/modules/inventory/domain/inventory-movement.entity.js";
import {
  WarehouseBalanceFilterOptions,
  InventoryMovementFilterOptions,
  PaginatedResult,
} from "../src/modules/inventory/domain/inventory.types.js";
import { GetWarehouseBalancesUseCase } from "../src/modules/inventory/application/use-cases/get-warehouse-balances.use-case.js";
import { RecordStockAdjustmentUseCase } from "../src/modules/inventory/application/use-cases/record-stock-adjustment.use-case.js";
import { ReceiveStockUseCase } from "../src/modules/inventory/application/use-cases/receive-stock.use-case.js";
import { TransferStockUseCase } from "../src/modules/inventory/application/use-cases/transfer-stock.use-case.js";
import { ListMovementsUseCase } from "../src/modules/inventory/application/use-cases/list-movements.use-case.js";
import { InitializeOpeningBalanceUseCase } from "../src/modules/inventory/application/use-cases/initialize-opening-balance.use-case.js";
import {
  ValidationError,
  NotFoundError,
  BusinessRuleError,
} from "../src/shared/errors/app-error.js";

// ============================================================
// In-Memory Test Doubles for Ports
// ============================================================

class InMemoryWarehouseBalanceRepository implements WarehouseBalanceRepositoryPort {
  public balances = new Map<string, WarehouseInventoryBalanceEntity>();

  private makeKey(branchId: string, variantId: string): string {
    return `${branchId}:${variantId}`;
  }

  clone(): InMemoryWarehouseBalanceRepository {
    const copy = new InMemoryWarehouseBalanceRepository();
    for (const [k, v] of this.balances.entries()) {
      copy.balances.set(
        k,
        WarehouseInventoryBalanceEntity.reconstitute({
          id: v.id,
          branchId: v.branchId,
          variantId: v.variantId,
          quantityOnHand: v.quantityOnHand,
          quantityReserved: v.quantityReserved,
          updatedAt: v.updatedAt,
        }),
      );
    }
    return copy;
  }

  async findByBranchAndVariant(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null> {
    const entity = this.balances.get(this.makeKey(branchId, variantId));
    return entity ? entity : null;
  }

  async findByBranchAndVariantForUpdate(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null> {
    return this.findByBranchAndVariant(branchId, variantId);
  }

  async findManyByBranchAndVariantsForUpdate(
    branchId: string,
    variantIds: string[],
  ): Promise<Map<string, WarehouseInventoryBalanceEntity>> {
    const map = new Map<string, WarehouseInventoryBalanceEntity>();
    for (const variantId of variantIds) {
      const entity = await this.findByBranchAndVariant(branchId, variantId);
      if (entity) {
        map.set(variantId, entity);
      }
    }
    return map;
  }

  async listByBranch(
    branchId: string,
    filter?: WarehouseBalanceFilterOptions,
  ): Promise<PaginatedResult<WarehouseInventoryBalanceEntity>> {
    let items = Array.from(this.balances.values()).filter(
      (b) => b.branchId === branchId,
    );

    if (filter?.variantId) {
      items = items.filter((b) => b.variantId === filter.variantId);
    }
    if (filter?.lowStockOnly) {
      items = items.filter((b) => b.quantityOnHand <= 50);
    }

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 50;
    const total = items.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const paginated = items.slice((page - 1) * limit, page * limit);

    return {
      items: paginated,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async save(
    balance: WarehouseInventoryBalanceEntity,
  ): Promise<WarehouseInventoryBalanceEntity> {
    this.balances.set(
      this.makeKey(balance.branchId, balance.variantId),
      balance,
    );
    return balance;
  }

  async saveBatch(
    balances: WarehouseInventoryBalanceEntity[],
  ): Promise<WarehouseInventoryBalanceEntity[]> {
    for (const b of balances) {
      await this.save(b);
    }
    return balances;
  }
}

class InMemoryInventoryMovementRepository implements InventoryMovementRepositoryPort {
  public movements: InventoryMovementEntity[] = [];

  clone(): InMemoryInventoryMovementRepository {
    const copy = new InMemoryInventoryMovementRepository();
    copy.movements = [...this.movements];
    return copy;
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

  async list(
    filter?: InventoryMovementFilterOptions,
  ): Promise<PaginatedResult<InventoryMovementEntity>> {
    let list = [...this.movements];

    if (filter?.branchId) {
      list = list.filter(
        (m) =>
          m.sourceBranchId === filter.branchId ||
          m.destinationBranchId === filter.branchId,
      );
    }
    if (filter?.variantId) {
      list = list.filter((m) => m.variantId === filter.variantId);
    }
    if (filter?.movementType) {
      list = list.filter((m) => m.movementType === filter.movementType);
    }
    if (filter?.referenceType) {
      list = list.filter((m) => m.referenceType === filter.referenceType);
    }
    if (filter?.referenceId) {
      list = list.filter((m) => m.referenceId === filter.referenceId);
    }
    if (filter?.performedByUserId) {
      list = list.filter(
        (m) => m.performedByUserId === filter.performedByUserId,
      );
    }
    if (filter?.startDate) {
      list = list.filter((m) => m.createdAt >= filter.startDate!);
    }
    if (filter?.endDate) {
      list = list.filter((m) => m.createdAt <= filter.endDate!);
    }

    const page = filter?.page ?? 1;
    const limit = filter?.limit ?? 50;
    const total = list.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const paginated = list.slice((page - 1) * limit, page * limit);

    return {
      items: paginated,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async findById(id: string): Promise<InventoryMovementEntity | null> {
    return this.movements.find((m) => m.id === id) ?? null;
  }
}

class InMemoryInventoryTransactionAdapter implements InventoryTransactionPort {
  constructor(
    private balanceRepo: InMemoryWarehouseBalanceRepository,
    private movementRepo: InMemoryInventoryMovementRepository,
  ) {}

  async runInTransaction<T>(
    work: (uow: InventoryUnitOfWork) => Promise<T>,
  ): Promise<T> {
    const balanceClone = this.balanceRepo.clone();
    const movementClone = this.movementRepo.clone();

    const uow: InventoryUnitOfWork = {
      warehouseBalances: balanceClone,
      movements: movementClone,
    };

    try {
      const result = await work(uow);
      this.balanceRepo.balances = balanceClone.balances;
      this.movementRepo.movements = movementClone.movements;
      return result;
    } catch (error) {
      // rollback (discard clone changes)
      throw error;
    }
  }
}

class InMemoryProductReadAdapter implements ProductReadPort {
  public variants = new Map<string, ProductVariantReadModel>();

  async getVariantById(
    variantId: string,
  ): Promise<ProductVariantReadModel | null> {
    return this.variants.get(variantId) ?? null;
  }

  async getVariantBySku(sku: string): Promise<ProductVariantReadModel | null> {
    for (const v of this.variants.values()) {
      if (v.sku === sku) return v;
    }
    return null;
  }

  async getVariantsByIds(
    variantIds: string[],
  ): Promise<ProductVariantReadModel[]> {
    const list: ProductVariantReadModel[] = [];
    for (const id of variantIds) {
      const v = this.variants.get(id);
      if (v) list.push(v);
    }
    return list;
  }

  async getActiveCatalogVariants(): Promise<ProductVariantReadModel[]> {
    return Array.from(this.variants.values()).filter((v) => v.isActive);
  }
}

class InMemoryBranchReadAdapter implements BranchReadPort {
  public branches = new Map<string, BranchReadModel>();

  async getBranchById(branchId: string): Promise<BranchReadModel | null> {
    return this.branches.get(branchId) ?? null;
  }

  async getBranchesByIds(branchIds: string[]): Promise<BranchReadModel[]> {
    const list: BranchReadModel[] = [];
    for (const id of branchIds) {
      const b = this.branches.get(id);
      if (b) list.push(b);
    }
    return list;
  }

  async listBranches(): Promise<BranchReadModel[]> {
    return Array.from(this.branches.values()).filter((b) => b.isActive);
  }
}

// ============================================================
// Test Suite
// ============================================================

describe("Milestone 3: Inventory Application Use Cases", () => {
  let balanceRepo: InMemoryWarehouseBalanceRepository;
  let movementRepo: InMemoryInventoryMovementRepository;
  let transactionAdapter: InMemoryInventoryTransactionAdapter;
  let productReadPort: InMemoryProductReadAdapter;
  let branchReadPort: InMemoryBranchReadAdapter;

  const branchRobeId = randomUUID();
  const branchGinirId = randomUUID();
  const variantCoke350Id = randomUUID();
  const variantFanta350Id = randomUUID();
  const testUserId = randomUUID();

  beforeEach(() => {
    balanceRepo = new InMemoryWarehouseBalanceRepository();
    movementRepo = new InMemoryInventoryMovementRepository();
    transactionAdapter = new InMemoryInventoryTransactionAdapter(
      balanceRepo,
      movementRepo,
    );
    productReadPort = new InMemoryProductReadAdapter();
    branchReadPort = new InMemoryBranchReadAdapter();

    branchReadPort.branches.set(branchRobeId, {
      id: branchRobeId,
      code: "BALE_ROBE",
      name: "Bale Robe Branch",
      isActive: true,
    });

    branchReadPort.branches.set(branchGinirId, {
      id: branchGinirId,
      code: "GINIR",
      name: "Ginir Branch",
      isActive: true,
    });

    productReadPort.variants.set(variantCoke350Id, {
      variantId: variantCoke350Id,
      productId: randomUUID(),
      productCode: "COCA_COLA",
      productName: "Coca-Cola Original",
      categoryId: randomUUID(),
      categoryCode: "SPARKLING",
      categoryName: "Sparkling Drinks",
      brandId: randomUUID(),
      brandCode: "COCA_COLA_CO",
      brandName: "The Coca-Cola Company",
      sku: "CC-RGB-350",
      variantName: "Coca-Cola 350ml RGB",
      packagingType: "RGB",
      sizeVolume: "350ml",
      unitsPerCrate: 24,
      unitPrice: "25.00",
      isActive: true,
    });

    productReadPort.variants.set(variantFanta350Id, {
      variantId: variantFanta350Id,
      productId: randomUUID(),
      productCode: "FANTA_ORANGE",
      productName: "Fanta Orange",
      categoryId: randomUUID(),
      categoryCode: "SPARKLING",
      categoryName: "Sparkling Drinks",
      brandId: randomUUID(),
      brandCode: "COCA_COLA_CO",
      brandName: "The Coca-Cola Company",
      sku: "FO-RGB-350",
      variantName: "Fanta Orange 350ml RGB",
      packagingType: "RGB",
      sizeVolume: "350ml",
      unitsPerCrate: 24,
      unitPrice: "25.00",
      isActive: true,
    });
  });

  // ------------------------------------------------------------
  // 1. GetWarehouseBalancesUseCase
  // ------------------------------------------------------------
  describe("GetWarehouseBalancesUseCase", () => {
    it("returns paginated balances enriched with catalog metadata and crate breakdown", async () => {
      // Setup balance: 50 bottles = 2 crates (48 units) + 2 units
      const balance = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 50,
        quantityReserved: 10,
      });
      await balanceRepo.save(balance);

      const useCase = new GetWarehouseBalancesUseCase(
        balanceRepo,
        productReadPort,
        branchReadPort,
      );
      const result = await useCase.execute({ branchId: branchRobeId });

      expect(result.total).toBe(1);
      expect(result.items).toHaveLength(1);
      const item = result.items[0]!;
      expect(item.branchId).toBe(branchRobeId);
      expect(item.branchName).toBe("Bale Robe Branch");
      expect(item.variantSku).toBe("CC-RGB-350");
      expect(item.productName).toBe("Coca-Cola Original");
      expect(item.quantityOnHand).toBe(50);
      expect(item.quantityReserved).toBe(10);
      expect(item.availableQuantity).toBe(40);
      expect(item.crates).toBe(2);
      expect(item.looseUnits).toBe(2);
      expect(item.displayQuantity).toBe("2 crates, 2 units");
    });

    it("throws ValidationError if branchId is omitted", async () => {
      const useCase = new GetWarehouseBalancesUseCase(
        balanceRepo,
        productReadPort,
        branchReadPort,
      );
      await expect(useCase.execute({ branchId: "" })).rejects.toThrow(
        ValidationError,
      );
    });

    it("throws NotFoundError if branch does not exist", async () => {
      const useCase = new GetWarehouseBalancesUseCase(
        balanceRepo,
        productReadPort,
        branchReadPort,
      );
      await expect(useCase.execute({ branchId: randomUUID() })).rejects.toThrow(
        NotFoundError,
      );
    });

    it("returns empty items array when branch has no inventory", async () => {
      const useCase = new GetWarehouseBalancesUseCase(
        balanceRepo,
        productReadPort,
        branchReadPort,
      );
      const result = await useCase.execute({ branchId: branchGinirId });

      expect(result.total).toBe(0);
      expect(result.items).toEqual([]);
    });
  });

  // ------------------------------------------------------------
  // 2. RecordStockAdjustmentUseCase
  // ------------------------------------------------------------
  describe("RecordStockAdjustmentUseCase", () => {
    it("adds stock to a non-existent balance (creates balance and logs ADJUSTMENT_ADD)", async () => {
      const useCase = new RecordStockAdjustmentUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      const result = await useCase.execute({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        adjustmentType: "ADJUSTMENT_ADD",
        crates: 2,
        looseUnits: 4, // 2 * 24 + 4 = 52 units
        reason: "Initial physical recount audit",
        notes: "Audited by warehouse lead",
        performedByUserId: testUserId,
      });

      expect(result.balance.quantityOnHand).toBe(52);
      expect(result.balance.crates).toBe(2);
      expect(result.balance.looseUnits).toBe(4);
      expect(result.balance.displayQuantity).toBe("2 crates, 4 units");

      expect(result.movement.movementType).toBe(
        STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD,
      );
      expect(result.movement.quantityDelta).toBe(52);
      expect(result.movement.destinationBranchId).toBe(branchRobeId);
      expect(result.movement.notes).toContain("Initial physical recount audit");
    });

    it("subtracts stock from an existing balance (deducts and logs ADJUSTMENT_SUBTRACT)", async () => {
      // Setup existing balance with 100 units
      const existing = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 100,
        quantityReserved: 0,
      });
      await balanceRepo.save(existing);

      const useCase = new RecordStockAdjustmentUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );
      const result = await useCase.execute({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        adjustmentType: "ADJUSTMENT_SUBTRACT",
        units: 20,
        reason: "Breakage during warehouse handling",
        performedByUserId: testUserId,
      });

      expect(result.balance.quantityOnHand).toBe(80);
      expect(result.movement.movementType).toBe(
        STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT,
      );
      expect(result.movement.quantityDelta).toBe(-20);
      expect(result.movement.sourceBranchId).toBe(branchRobeId);
    });

    it("throws BusinessRuleError when subtracting stock from non-existent balance", async () => {
      const useCase = new RecordStockAdjustmentUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          branchId: branchRobeId,
          variantId: variantCoke350Id,
          adjustmentType: "ADJUSTMENT_SUBTRACT",
          units: 10,
          reason: "Damage write-off",
        }),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("throws BusinessRuleError when deduction exceeds available balance", async () => {
      const existing = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 15,
        quantityReserved: 0,
      });
      await balanceRepo.save(existing);

      const useCase = new RecordStockAdjustmentUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          branchId: branchRobeId,
          variantId: variantCoke350Id,
          adjustmentType: "ADJUSTMENT_SUBTRACT",
          units: 20,
          reason: "Over-deduction attempt",
        }),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("throws BusinessRuleError when deduction violates active reserved quantity", async () => {
      // 50 total, 40 reserved => only 10 available
      const existing = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 50,
        quantityReserved: 40,
      });
      await balanceRepo.save(existing);

      const useCase = new RecordStockAdjustmentUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      // Attempting to deduct 15 (which would drop balance to 35 < 40 reserved)
      await expect(
        useCase.execute({
          branchId: branchRobeId,
          variantId: variantCoke350Id,
          adjustmentType: "ADJUSTMENT_SUBTRACT",
          units: 15,
          reason: "Damage write-off",
        }),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("throws NotFoundError when variant does not exist", async () => {
      const useCase = new RecordStockAdjustmentUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          branchId: branchRobeId,
          variantId: randomUUID(),
          adjustmentType: "ADJUSTMENT_ADD",
          units: 10,
          reason: "Audit correction",
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it("throws BusinessRuleError when branch is inactive", async () => {
      const inactiveBranchId = randomUUID();
      branchReadPort.branches.set(inactiveBranchId, {
        id: inactiveBranchId,
        code: "INACTIVE",
        name: "Closed Branch",
        isActive: false,
      });

      const useCase = new RecordStockAdjustmentUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          branchId: inactiveBranchId,
          variantId: variantCoke350Id,
          adjustmentType: "ADJUSTMENT_ADD",
          units: 10,
          reason: "Audit correction",
        }),
      ).rejects.toThrow(BusinessRuleError);
    });
  });

  // ------------------------------------------------------------
  // 3. ReceiveStockUseCase
  // ------------------------------------------------------------
  describe("ReceiveStockUseCase", () => {
    it("receives multi-item supplier shipment, creates new balances and updates existing balances", async () => {
      // Existing balance for Coke: 24 units
      const existingCoke = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 24,
        quantityReserved: 0,
      });
      await balanceRepo.save(existingCoke);

      const useCase = new ReceiveStockUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      const result = await useCase.execute({
        branchId: branchRobeId,
        supplierReference: "SUP-2026-0909-01",
        notes: "Morning delivery from Brewery Depot",
        items: [
          {
            variantId: variantCoke350Id,
            crates: 5, // 5 * 24 = 120 units
          },
          {
            variantId: variantFanta350Id,
            crates: 3,
            looseUnits: 6, // 3 * 24 + 6 = 78 units
          },
        ],
        performedByUserId: testUserId,
      });

      expect(result.receiptReference).toBe("SUP-2026-0909-01");
      expect(result.itemsCount).toBe(2);
      expect(result.totalUnitsReceived).toBe(120 + 78);
      expect(result.updatedBalances).toHaveLength(2);

      // Coke: 24 + 120 = 144 units (6 crates)
      const cokeBal = result.updatedBalances.find(
        (b) => b.variantId === variantCoke350Id,
      )!;
      expect(cokeBal.quantityOnHand).toBe(144);
      expect(cokeBal.crates).toBe(6);
      expect(cokeBal.looseUnits).toBe(0);

      // Fanta: 0 + 78 = 78 units (3 crates, 6 units)
      const fantaBal = result.updatedBalances.find(
        (b) => b.variantId === variantFanta350Id,
      )!;
      expect(fantaBal.quantityOnHand).toBe(78);
      expect(fantaBal.crates).toBe(3);
      expect(fantaBal.looseUnits).toBe(6);

      // Movements: 2 PURCHASE_RECEIPT movements logged
      expect(result.movements).toHaveLength(2);
      expect(result.movements[0]!.movementType).toBe(
        STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
      );
      expect(result.movements[0]!.destinationBranchId).toBe(branchRobeId);
      expect(result.movements[0]!.notes).toContain("SUP-2026-0909-01");
    });

    it("throws ValidationError when manifest contains no items", async () => {
      const useCase = new ReceiveStockUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          branchId: branchRobeId,
          items: [],
        }),
      ).rejects.toThrow(ValidationError);
    });

    it("throws NotFoundError when variant in manifest does not exist", async () => {
      const useCase = new ReceiveStockUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          branchId: branchRobeId,
          items: [{ variantId: randomUUID(), units: 50 }],
        }),
      ).rejects.toThrow(NotFoundError);
    });
  });

  // ------------------------------------------------------------
  // 4. TransferStockUseCase
  // ------------------------------------------------------------
  describe("TransferStockUseCase", () => {
    it("successfully transfers stock from source branch to destination branch", async () => {
      // Source branch has 100 bottles of Coke
      const sourceBalance = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 100,
        quantityReserved: 0,
      });
      await balanceRepo.save(sourceBalance);

      const useCase = new TransferStockUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      const result = await useCase.execute({
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        notes: "Depot replenishment for Ginir branch",
        items: [
          {
            variantId: variantCoke350Id,
            crates: 2, // 48 units
          },
        ],
        performedByUserId: testUserId,
      });

      expect(result.sourceBranchId).toBe(branchRobeId);
      expect(result.destinationBranchId).toBe(branchGinirId);
      expect(result.totalUnitsTransferred).toBe(48);

      // Verify repository states
      const updatedSource = await balanceRepo.findByBranchAndVariant(
        branchRobeId,
        variantCoke350Id,
      );
      expect(updatedSource!.quantityOnHand).toBe(52); // 100 - 48

      const updatedDest = await balanceRepo.findByBranchAndVariant(
        branchGinirId,
        variantCoke350Id,
      );
      expect(updatedDest!.quantityOnHand).toBe(48); // 0 + 48

      // Verify movements: TRANSFER_OUT on source, TRANSFER_IN on dest
      expect(result.sourceMovements).toHaveLength(1);
      expect(result.sourceMovements[0]!.movementType).toBe(
        STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
      );
      expect(result.sourceMovements[0]!.quantityDelta).toBe(-48);

      expect(result.destinationMovements).toHaveLength(1);
      expect(result.destinationMovements[0]!.movementType).toBe(
        STOCK_MOVEMENT_TYPES.TRANSFER_IN,
      );
      expect(result.destinationMovements[0]!.quantityDelta).toBe(48);
    });

    it("throws ValidationError when source and destination branches are identical", async () => {
      const useCase = new TransferStockUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          sourceBranchId: branchRobeId,
          destinationBranchId: branchRobeId,
          items: [{ variantId: variantCoke350Id, units: 10 }],
        }),
      ).rejects.toThrow(ValidationError);
    });

    it("throws BusinessRuleError when source branch has insufficient available stock", async () => {
      // Source only has 20 units
      const sourceBalance = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 20,
        quantityReserved: 0,
      });
      await balanceRepo.save(sourceBalance);

      const useCase = new TransferStockUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          sourceBranchId: branchRobeId,
          destinationBranchId: branchGinirId,
          items: [{ variantId: variantCoke350Id, units: 50 }],
        }),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("throws BusinessRuleError when transfer violates reserved stock at source", async () => {
      // 50 total, 40 reserved => only 10 available
      const sourceBalance = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 50,
        quantityReserved: 40,
      });
      await balanceRepo.save(sourceBalance);

      const useCase = new TransferStockUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      // Attempting to transfer 20 units (> 10 available)
      await expect(
        useCase.execute({
          sourceBranchId: branchRobeId,
          destinationBranchId: branchGinirId,
          items: [{ variantId: variantCoke350Id, units: 20 }],
        }),
      ).rejects.toThrow(BusinessRuleError);
    });
  });

  // ------------------------------------------------------------
  // 5. ListMovementsUseCase
  // ------------------------------------------------------------
  describe("ListMovementsUseCase", () => {
    it("returns paginated movement audit entries with variant and branch hydration", async () => {
      const m1 = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        variantId: variantCoke350Id,
        quantityDelta: 72, // 3 crates
        destinationBranchId: branchRobeId,
        performedByUserId: testUserId,
        notes: "Supplier receipt",
      });
      const m2 = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT,
        variantId: variantCoke350Id,
        quantityDelta: -2,
        sourceBranchId: branchRobeId,
        performedByUserId: testUserId,
        notes: "Breakage write-off",
      });
      await movementRepo.saveBatch([m1, m2]);

      const useCase = new ListMovementsUseCase(
        movementRepo,
        productReadPort,
        branchReadPort,
      );
      const result = await useCase.execute({ branchId: branchRobeId });

      expect(result.total).toBe(2);
      expect(result.items).toHaveLength(2);

      const item1 = result.items.find(
        (i) => i.movementType === STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
      )!;
      expect(item1.quantityDelta).toBe(72);
      expect(item1.deltaCrates).toBe(3);
      expect(item1.deltaLooseUnits).toBe(0);
      expect(item1.variantSku).toBe("CC-RGB-350");
      expect(item1.destinationBranchName).toBe("Bale Robe Branch");

      const item2 = result.items.find(
        (i) => i.movementType === STOCK_MOVEMENT_TYPES.ADJUSTMENT_SUBTRACT,
      )!;
      expect(item2.quantityDelta).toBe(-2);
      expect(item2.deltaCrates).toBe(0);
      expect(item2.deltaLooseUnits).toBe(-2);
      expect(item2.sourceBranchName).toBe("Bale Robe Branch");
    });

    it("filters movements by movementType", async () => {
      const m1 = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
        variantId: variantCoke350Id,
        quantityDelta: 50,
        destinationBranchId: branchRobeId,
        notes: "Receipt",
      });
      const m2 = InventoryMovementEntity.create({
        movementType: STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
        variantId: variantCoke350Id,
        quantityDelta: -20,
        sourceBranchId: branchRobeId,
        destinationBranchId: branchGinirId,
        notes: "Transfer",
      });
      await movementRepo.saveBatch([m1, m2]);

      const useCase = new ListMovementsUseCase(
        movementRepo,
        productReadPort,
        branchReadPort,
      );
      const result = await useCase.execute({
        movementType: STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
      });

      expect(result.total).toBe(1);
      expect(result.items[0]!.movementType).toBe(
        STOCK_MOVEMENT_TYPES.TRANSFER_OUT,
      );
    });
  });

  // ------------------------------------------------------------
  // 6. InitializeOpeningBalanceUseCase
  // ------------------------------------------------------------
  describe("InitializeOpeningBalanceUseCase", () => {
    it("successfully sets initial opening balances and logs OPENING_BALANCE movements", async () => {
      const useCase = new InitializeOpeningBalanceUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      const result = await useCase.execute({
        branchId: branchRobeId,
        notes: "Branch onboarding count 2026",
        items: [
          {
            variantId: variantCoke350Id,
            crates: 10, // 240 units
          },
          {
            variantId: variantFanta350Id,
            crates: 5,
            looseUnits: 12, // 132 units
          },
        ],
        performedByUserId: testUserId,
      });

      expect(result.branchId).toBe(branchRobeId);
      expect(result.itemsCount).toBe(2);
      expect(result.balances).toHaveLength(2);
      expect(result.movements).toHaveLength(2);

      const cokeBal = result.balances.find(
        (b) => b.variantId === variantCoke350Id,
      )!;
      expect(cokeBal.quantityOnHand).toBe(240);
      expect(cokeBal.crates).toBe(10);
      expect(cokeBal.looseUnits).toBe(0);

      const fantaMovement = result.movements.find(
        (m) => m.variantId === variantFanta350Id,
      )!;
      expect(fantaMovement.movementType).toBe(
        STOCK_MOVEMENT_TYPES.OPENING_BALANCE,
      );
      expect(fantaMovement.quantityDelta).toBe(132);
      expect(fantaMovement.notes).toBe("Branch onboarding count 2026");
    });

    it("throws BusinessRuleError if opening balance has already been established", async () => {
      // Existing balance with 50 units
      const existing = WarehouseInventoryBalanceEntity.create({
        branchId: branchRobeId,
        variantId: variantCoke350Id,
        quantityOnHand: 50,
        quantityReserved: 0,
      });
      await balanceRepo.save(existing);

      const useCase = new InitializeOpeningBalanceUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          branchId: branchRobeId,
          items: [{ variantId: variantCoke350Id, units: 100 }],
        }),
      ).rejects.toThrow(BusinessRuleError);
    });

    it("throws ValidationError when manifest is empty", async () => {
      const useCase = new InitializeOpeningBalanceUseCase(
        transactionAdapter,
        productReadPort,
        branchReadPort,
      );

      await expect(
        useCase.execute({
          branchId: branchRobeId,
          items: [],
        }),
      ).rejects.toThrow(ValidationError);
    });
  });
});
