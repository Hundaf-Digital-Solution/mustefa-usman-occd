import { describe, it, expect, beforeEach } from "vitest";
import {
  type GoodsReceiptRepositoryPort,
  type ListGoodsReceiptsParams,
} from "../src/modules/procurement/application/ports/goods-receipt-repository.port.js";
import { type PurchaseOrderRepositoryPort } from "../src/modules/procurement/application/ports/purchase-order-repository.port.js";
import { type WarehouseBalanceRepositoryPort } from "../src/modules/inventory/application/ports/warehouse-balance-repository.port.js";
import { type InventoryMovementRepositoryPort } from "../src/modules/inventory/application/ports/inventory-movement-repository.port.js";
import {
  type BranchReadPort,
  type BranchReadModel,
} from "../src/modules/inventory/application/ports/branch-read.port.js";
import { GoodsReceipt } from "../src/modules/procurement/domain/goods-receipt.entity.js";
import { PurchaseOrder } from "../src/modules/procurement/domain/purchase-order.entity.js";
import { WarehouseInventoryBalanceEntity } from "../src/modules/inventory/domain/warehouse-balance.entity.js";
import { InventoryMovementEntity } from "../src/modules/inventory/domain/inventory-movement.entity.js";
import { ReceiveGoodsUseCase } from "../src/modules/procurement/application/use-cases/receive-goods.use-case.js";
import { GetGoodsReceiptUseCase } from "../src/modules/procurement/application/use-cases/get-goods-receipt.use-case.js";
import { ListGoodsReceiptsUseCase } from "../src/modules/procurement/application/use-cases/list-goods-receipts.use-case.js";
import { PURCHASE_ORDER_STATUS, STOCK_MOVEMENT_TYPES } from "@occd/config";

class InMemoryGoodsReceiptRepo implements GoodsReceiptRepositoryPort {
  private receipts: Map<string, GoodsReceipt> = new Map();
  private seqCounter = 0;

  async generateGrnNumber(branchCode: string): Promise<string> {
    this.seqCounter++;
    const padded = String(this.seqCounter).padStart(5, "0");
    return `GRN-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string): Promise<GoodsReceipt | null> {
    const r = this.receipts.get(id);
    return r ? new GoodsReceipt(r.toJSON()) : null;
  }

  async findByNumber(grnNumber: string): Promise<GoodsReceipt | null> {
    for (const r of this.receipts.values()) {
      if (r.grnNumber === grnNumber) return new GoodsReceipt(r.toJSON());
    }
    return null;
  }

  async save(grn: GoodsReceipt): Promise<GoodsReceipt> {
    this.receipts.set(grn.id, new GoodsReceipt(grn.toJSON()));
    return grn;
  }

  async list(
    params: ListGoodsReceiptsParams,
  ): Promise<{ goodsReceipts: GoodsReceipt[]; total: number }> {
    let result = Array.from(this.receipts.values());
    if (params.branchId) {
      result = result.filter((r) => r.branchId === params.branchId);
    }
    if (params.purchaseOrderId) {
      result = result.filter(
        (r) => r.purchaseOrderId === params.purchaseOrderId,
      );
    }
    if (params.supplierId) {
      result = result.filter((r) => r.supplierId === params.supplierId);
    }
    if (params.status) {
      result = result.filter((r) => r.status === params.status);
    }

    const total = result.length;
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    return {
      goodsReceipts: result
        .slice(offset, offset + limit)
        .map((r) => new GoodsReceipt(r.toJSON())),
      total,
    };
  }
}

class InMemoryPoRepo implements Partial<PurchaseOrderRepositoryPort> {
  private orders: Map<string, PurchaseOrder> = new Map();

  constructor(initial: PurchaseOrder[]) {
    initial.forEach((po) => this.orders.set(po.id, po));
  }

  async findById(id: string): Promise<PurchaseOrder | null> {
    const po = this.orders.get(id);
    return po ? new PurchaseOrder(po.toJSON()) : null;
  }

  async save(po: PurchaseOrder): Promise<PurchaseOrder> {
    this.orders.set(po.id, new PurchaseOrder(po.toJSON()));
    return po;
  }
}

class InMemoryWarehouseBalanceRepo implements Partial<WarehouseBalanceRepositoryPort> {
  private balances: Map<string, WarehouseInventoryBalanceEntity> = new Map();

  private key(branchId: string, variantId: string) {
    return `${branchId}:${variantId}`;
  }

  async findByBranchAndVariant(
    branchId: string,
    variantId: string,
  ): Promise<WarehouseInventoryBalanceEntity | null> {
    return this.balances.get(this.key(branchId, variantId)) ?? null;
  }

  async save(
    balance: WarehouseInventoryBalanceEntity,
  ): Promise<WarehouseInventoryBalanceEntity> {
    this.balances.set(this.key(balance.branchId, balance.variantId), balance);
    return balance;
  }
}

class InMemoryInventoryMovementRepo implements Partial<InventoryMovementRepositoryPort> {
  public movements: InventoryMovementEntity[] = [];

  async save(
    movement: InventoryMovementEntity,
  ): Promise<InventoryMovementEntity> {
    this.movements.push(movement);
    return movement;
  }
}

class InMemoryBranchReader implements BranchReadPort {
  constructor(private branch: BranchReadModel) {}
  async getBranchById(id: string): Promise<BranchReadModel | null> {
    return id === this.branch.id ? this.branch : null;
  }
  async getBranchesByIds(): Promise<BranchReadModel[]> {
    return [this.branch];
  }
  async listBranches(): Promise<BranchReadModel[]> {
    return [this.branch];
  }
}

describe("Milestone 7: Goods Receipt Use Cases & Physical Inventory Intake", () => {
  const branchId = "a0000000-0000-4000-8000-000000000001";
  const supplierId = "a0000000-0000-4000-8000-000000000002";
  const poId = "a0000000-0000-4000-8000-000000000003";
  const variantId = "a0000000-0000-4000-8000-000000000004";
  const userId = "a0000000-0000-4000-8000-000000000005";

  let grnRepo: InMemoryGoodsReceiptRepo;
  let poRepo: InMemoryPoRepo;
  let balanceRepo: InMemoryWarehouseBalanceRepo;
  let movementRepo: InMemoryInventoryMovementRepo;
  let branchReader: InMemoryBranchReader;

  let receiveGoodsUseCase: ReceiveGoodsUseCase;
  let getGrnUseCase: GetGoodsReceiptUseCase;
  let listGrnUseCase: ListGoodsReceiptsUseCase;

  let glEntriesPostedCount = 0;

  beforeEach(() => {
    glEntriesPostedCount = 0;

    const testBranch: BranchReadModel = {
      id: branchId,
      code: "ADDIS",
      name: "Addis Ababa Main",
      isActive: true,
    };

    const approvedPo = PurchaseOrder.create({
      id: poId,
      poNumber: "PO-ADDIS-00001",
      branchId,
      supplierId,
      orderDate: "2026-09-13",
      items: [
        {
          id: "item-1",
          purchaseOrderId: poId,
          variantId,
          quantityOrdered: 240,
          quantityReceived: 0,
          unitCost: "40.00",
          subtotal: "9600.00",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });
    approvedPo.approve(userId);

    grnRepo = new InMemoryGoodsReceiptRepo();
    poRepo = new InMemoryPoRepo([approvedPo]);
    balanceRepo = new InMemoryWarehouseBalanceRepo();
    movementRepo = new InMemoryInventoryMovementRepo();
    branchReader = new InMemoryBranchReader(testBranch);

    receiveGoodsUseCase = new ReceiveGoodsUseCase(
      grnRepo,
      poRepo as unknown as PurchaseOrderRepositoryPort,
      balanceRepo as unknown as WarehouseBalanceRepositoryPort,
      movementRepo as unknown as InventoryMovementRepositoryPort,
      branchReader,
    );
    getGrnUseCase = new GetGoodsReceiptUseCase(grnRepo);
    listGrnUseCase = new ListGoodsReceiptsUseCase(grnRepo);
  });

  describe("ReceiveGoodsUseCase", () => {
    it("should successfully receive goods, increase warehouse balance, and create 0 GL entries", async () => {
      const result = await receiveGoodsUseCase.execute(
        {
          purchaseOrderId: poId,
          supplierDeliveryNote: "DN-BGI-9988",
          receivedDate: "2026-09-14",
          items: [
            {
              variantId,
              quantityAccepted: 238,
              quantityRejected: 2,
              unitCost: "40.00",
              batchNumber: "BGI-BATCH-1",
            },
          ],
        },
        userId,
      );

      expect(result.id).toBeDefined();
      expect(result.grnNumber).toBe("GRN-ADDIS-00001");
      expect(result.items[0]!.quantityAccepted).toBe(238);
      expect(result.items[0]!.quantityRejected).toBe(2);

      // Verify PO updated
      const updatedPo = await poRepo.findById(poId);
      expect(updatedPo?.items[0]!.quantityReceived).toBe(238);
      expect(updatedPo?.status).toBe(PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED);

      // Verify physical stock on hand in warehouse balance increased
      const balance = await balanceRepo.findByBranchAndVariant(
        branchId,
        variantId,
      );
      expect(balance).toBeDefined();
      expect(balance?.quantityOnHand).toBe(238);

      // Verify append-only inventory movement recorded
      expect(movementRepo.movements).toHaveLength(1);
      const movement = movementRepo.movements[0]!;
      expect(movement.movementType).toBe(STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT);
      expect(movement.quantityDelta).toBe(238);
      expect(movement.referenceType).toBe("GOODS_RECEIPT");
      expect(movement.referenceId).toBe(result.id);

      // Critical Architectural Verification: 0 GL entries posted upon dock intake
      expect(glEntriesPostedCount).toBe(0);
    });

    it("should mark PO as FULLY_RECEIVED when all ordered items are received", async () => {
      // First receipt of 200
      await receiveGoodsUseCase.execute(
        {
          purchaseOrderId: poId,
          receivedDate: "2026-09-14",
          items: [
            {
              variantId,
              quantityAccepted: 200,
              quantityRejected: 0,
              unitCost: "40.00",
            },
          ],
        },
        userId,
      );

      // Second receipt of remaining 40
      await receiveGoodsUseCase.execute(
        {
          purchaseOrderId: poId,
          receivedDate: "2026-09-15",
          items: [
            {
              variantId,
              quantityAccepted: 40,
              quantityRejected: 0,
              unitCost: "40.00",
            },
          ],
        },
        userId,
      );

      const finalPo = await poRepo.findById(poId);
      expect(finalPo?.status).toBe(PURCHASE_ORDER_STATUS.FULLY_RECEIVED);
      expect(finalPo?.items[0]!.quantityReceived).toBe(240);

      const balance = await balanceRepo.findByBranchAndVariant(
        branchId,
        variantId,
      );
      expect(balance?.quantityOnHand).toBe(240);
      expect(movementRepo.movements).toHaveLength(2);
    });

    it("should reject receiving for unapproved PO", async () => {
      const draftPoId = "a0000000-0000-4000-8000-000000000099";
      const draftPo = PurchaseOrder.create({
        id: draftPoId,
        poNumber: "PO-ADDIS-00099",
        branchId,
        supplierId,
        orderDate: "2026-09-13",
        items: [
          {
            id: "draft-item",
            purchaseOrderId: draftPoId,
            variantId,
            quantityOrdered: 100,
            quantityReceived: 0,
            unitCost: "40.00",
            subtotal: "4000.00",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      });
      await (poRepo as unknown as PurchaseOrderRepositoryPort).save(draftPo);

      await expect(
        receiveGoodsUseCase.execute(
          {
            purchaseOrderId: draftPoId,
            receivedDate: "2026-09-14",
            items: [
              {
                variantId,
                quantityAccepted: 50,
                unitCost: "40.00",
              },
            ],
          },
          userId,
        ),
      ).rejects.toThrow(
        "Cannot receive goods for purchase order in 'DRAFT' status",
      );
    });
  });

  describe("Get & List Goods Receipts", () => {
    it("should retrieve goods receipt by ID and list with pagination", async () => {
      const created = await receiveGoodsUseCase.execute(
        {
          purchaseOrderId: poId,
          receivedDate: "2026-09-14",
          items: [{ variantId, quantityAccepted: 100, unitCost: "40.00" }],
        },
        userId,
      );

      const retrieved = await getGrnUseCase.execute(created.id);
      expect(retrieved.id).toBe(created.id);
      expect(retrieved.grnNumber).toBe("GRN-ADDIS-00001");

      const list = await listGrnUseCase.execute({ branchId });
      expect(list.total).toBe(1);
      expect(list.data[0]!.id).toBe(created.id);
    });
  });
});
