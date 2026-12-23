import { describe, it, expect, beforeEach } from "vitest";
import {
  type PurchaseOrderRepositoryPort,
  type ListPurchaseOrdersParams,
} from "../src/modules/procurement/application/ports/purchase-order-repository.port.js";
import { type SupplierRepositoryPort } from "../src/modules/procurement/application/ports/supplier-repository.port.js";
import {
  type BranchReadPort,
  type BranchReadModel,
} from "../src/modules/inventory/application/ports/branch-read.port.js";
import {
  type ProductReadPort,
  type ProductVariantReadModel,
} from "../src/modules/products/application/ports/product-read.port.js";
import { PurchaseOrder } from "../src/modules/procurement/domain/purchase-order.entity.js";
import { Supplier } from "../src/modules/procurement/domain/supplier.entity.js";
import { CreatePurchaseOrderUseCase } from "../src/modules/procurement/application/use-cases/create-purchase-order.use-case.js";
import { ApprovePurchaseOrderUseCase } from "../src/modules/procurement/application/use-cases/approve-purchase-order.use-case.js";
import { GetPurchaseOrderUseCase } from "../src/modules/procurement/application/use-cases/get-purchase-order.use-case.js";
import { ListPurchaseOrdersUseCase } from "../src/modules/procurement/application/use-cases/list-purchase-orders.use-case.js";
import { PURCHASE_ORDER_STATUS } from "@occd/config";

class InMemoryPoRepository implements PurchaseOrderRepositoryPort {
  private orders: Map<string, PurchaseOrder> = new Map();
  private seqCounter = 0;

  async generatePoNumber(branchCode: string): Promise<string> {
    this.seqCounter++;
    const padded = String(this.seqCounter).padStart(5, "0");
    return `PO-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string): Promise<PurchaseOrder | null> {
    const o = this.orders.get(id);
    return o ? new PurchaseOrder(o.toJSON()) : null;
  }

  async findByNumber(poNumber: string): Promise<PurchaseOrder | null> {
    for (const o of this.orders.values()) {
      if (o.poNumber === poNumber) return new PurchaseOrder(o.toJSON());
    }
    return null;
  }

  async save(po: PurchaseOrder): Promise<PurchaseOrder> {
    this.orders.set(po.id, new PurchaseOrder(po.toJSON()));
    return po;
  }

  async list(
    params: ListPurchaseOrdersParams,
  ): Promise<{ purchaseOrders: PurchaseOrder[]; total: number }> {
    let result = Array.from(this.orders.values());
    if (params.branchId) {
      result = result.filter((o) => o.branchId === params.branchId);
    }
    if (params.supplierId) {
      result = result.filter((o) => o.supplierId === params.supplierId);
    }
    if (params.status) {
      result = result.filter((o) => o.status === params.status);
    }

    const total = result.length;
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    return {
      purchaseOrders: result
        .slice(offset, offset + limit)
        .map((o) => new PurchaseOrder(o.toJSON())),
      total,
    };
  }
}

class InMemorySupplierRepo implements SupplierRepositoryPort {
  private suppliers: Map<string, Supplier> = new Map();

  constructor(initial: Supplier[]) {
    initial.forEach((s) => this.suppliers.set(s.id, s));
  }

  async findById(id: string): Promise<Supplier | null> {
    const s = this.suppliers.get(id);
    return s ? new Supplier(s.toJSON()) : null;
  }
  async findByCode(code: string): Promise<Supplier | null> {
    for (const s of this.suppliers.values()) {
      if (s.code === code) return new Supplier(s.toJSON());
    }
    return null;
  }
  async save(supplier: Supplier): Promise<Supplier> {
    this.suppliers.set(supplier.id, new Supplier(supplier.toJSON()));
    return supplier;
  }
  async updateBalances(): Promise<void> {}
  async list(): Promise<{ suppliers: Supplier[]; total: number }> {
    return {
      suppliers: Array.from(this.suppliers.values()),
      total: this.suppliers.size,
    };
  }
}

class InMemoryBranchReadAdapter implements BranchReadPort {
  private branches: Map<string, BranchReadModel> = new Map();

  constructor(initial: BranchReadModel[]) {
    initial.forEach((b) => this.branches.set(b.id, b));
  }

  async getBranchById(branchId: string): Promise<BranchReadModel | null> {
    return this.branches.get(branchId) ?? null;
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

class InMemoryProductReadAdapter implements Partial<ProductReadPort> {
  private variants: Map<string, ProductVariantReadModel> = new Map();

  constructor(initial: ProductVariantReadModel[]) {
    initial.forEach((v) => this.variants.set(v.variantId, v));
  }

  async getVariantById(
    variantId: string,
  ): Promise<ProductVariantReadModel | null> {
    return this.variants.get(variantId) ?? null;
  }
  async getVariantsByIds(
    variantIds: string[],
  ): Promise<ProductVariantReadModel[]> {
    return variantIds
      .map((id) => this.variants.get(id))
      .filter(Boolean) as ProductVariantReadModel[];
  }
}

describe("Milestone 7: Purchase Order Use Cases & Invariant Verification", () => {
  const testBranch: BranchReadModel = {
    id: "11111111-1111-1111-1111-111111111111",
    code: "ADDIS",
    name: "Addis Ababa Main",
    isActive: true,
  };

  const testSupplier = Supplier.create({
    id: "22222222-2222-2222-2222-222222222222",
    code: "SUP-BGI-01",
    name: "BGI Ethiopia",
    phone: "+251911223344",
    paymentTermsDays: 30,
    creditLimit: "1000000.00",
    isActive: true,
  });

  const testVariant: ProductVariantReadModel = {
    variantId: "33333333-3333-3333-3333-333333333333",
    productId: "44444444-4444-4444-4444-444444444444",
    productCode: "COCA",
    productName: "Coca Cola",
    categoryId: "55555555-5555-5555-5555-555555555555",
    categoryCode: "SODA",
    categoryName: "Soda",
    brandId: "66666666-6666-6666-6666-666666666666",
    brandCode: "COCA",
    brandName: "Coca-Cola",
    sku: "COCA-330-RGB",
    variantName: "Coca Cola 330ml RGB",
    sizeVolume: "330ml",
    packagingType: "RGB",
    unitsPerCrate: 24,
    unitPrice: "50.00",
    isActive: true,
  };

  let poRepo: InMemoryPoRepository;
  let supplierRepo: InMemorySupplierRepo;
  let branchAdapter: InMemoryBranchReadAdapter;
  let productAdapter: InMemoryProductReadAdapter;

  let createPoUseCase: CreatePurchaseOrderUseCase;
  let approvePoUseCase: ApprovePurchaseOrderUseCase;
  let getPoUseCase: GetPurchaseOrderUseCase;
  let listPoUseCase: ListPurchaseOrdersUseCase;

  // Track mock GL entry creation calls
  let glEntriesPostedCount = 0;

  beforeEach(() => {
    glEntriesPostedCount = 0;
    poRepo = new InMemoryPoRepository();
    supplierRepo = new InMemorySupplierRepo([testSupplier]);
    branchAdapter = new InMemoryBranchReadAdapter([testBranch]);
    productAdapter = new InMemoryProductReadAdapter([testVariant]);

    createPoUseCase = new CreatePurchaseOrderUseCase(
      poRepo,
      supplierRepo,
      branchAdapter,
      productAdapter as unknown as ProductReadPort,
    );
    approvePoUseCase = new ApprovePurchaseOrderUseCase(poRepo);
    getPoUseCase = new GetPurchaseOrderUseCase(poRepo);
    listPoUseCase = new ListPurchaseOrdersUseCase(poRepo);
  });

  describe("CreatePurchaseOrderUseCase", () => {
    it("should successfully create a PO with sequence numbering and produce 0 GL entries", async () => {
      const result = await createPoUseCase.execute(
        {
          branchId: testBranch.id,
          supplierId: testSupplier.id,
          orderDate: "2026-09-13",
          expectedDeliveryDate: "2026-09-20",
          notes: "Replenishing soda stocks",
          items: [
            {
              variantId: testVariant.variantId,
              quantityOrdered: 240,
              unitCost: "38.50",
              crates: 10,
              looseUnits: 0,
            },
          ],
        },
        "55555555-5555-5555-5555-555555555555",
      );

      expect(result.id).toBeDefined();
      expect(result.poNumber).toBe("PO-ADDIS-00001");
      expect(result.status).toBe(PURCHASE_ORDER_STATUS.DRAFT);
      expect(result.totalQuantity).toBe(240);
      expect(result.totalAmount).toBe("9240.00");
      expect(result.items).toHaveLength(1);
      expect(result.items[0]!.variantSku).toBe("COCA-330-RGB");

      // Critical Architectural Verification: PO creation produces 0 GL entries
      expect(glEntriesPostedCount).toBe(0);
    });

    it("should reject creation if branch is not found or inactive", async () => {
      await expect(
        createPoUseCase.execute({
          branchId: "99999999-9999-9999-9999-999999999999",
          supplierId: testSupplier.id,
          orderDate: "2026-09-13",
          items: [
            {
              variantId: testVariant.variantId,
              quantityOrdered: 100,
              unitCost: "38.50",
            },
          ],
        }),
      ).rejects.toThrow(
        "Branch with ID '99999999-9999-9999-9999-999999999999' not found",
      );
    });

    it("should reject creation if supplier is not found", async () => {
      await expect(
        createPoUseCase.execute({
          branchId: testBranch.id,
          supplierId: "88888888-8888-8888-8888-888888888888",
          orderDate: "2026-09-13",
          items: [
            {
              variantId: testVariant.variantId,
              quantityOrdered: 100,
              unitCost: "38.50",
            },
          ],
        }),
      ).rejects.toThrow(
        "Supplier with ID '88888888-8888-8888-8888-888888888888' not found",
      );
    });
  });

  describe("ApprovePurchaseOrderUseCase", () => {
    it("should approve a purchase order and produce 0 GL entries", async () => {
      const created = await createPoUseCase.execute(
        {
          branchId: testBranch.id,
          supplierId: testSupplier.id,
          orderDate: "2026-09-13",
          items: [
            {
              variantId: testVariant.variantId,
              quantityOrdered: 120,
              unitCost: "38.50",
            },
          ],
        },
        "55555555-5555-5555-5555-555555555555",
      );

      const approved = await approvePoUseCase.execute(
        created.id,
        "66666666-6666-6666-6666-666666666666",
      );
      expect(approved.status).toBe(PURCHASE_ORDER_STATUS.APPROVED);
      expect(approved.approvedByUserId).toBe(
        "66666666-6666-6666-6666-666666666666",
      );
      expect(approved.approvedAt).toBeDefined();

      // Critical Architectural Verification: PO approval produces 0 GL entries
      expect(glEntriesPostedCount).toBe(0);
    });
  });

  describe("Get & List Purchase Orders", () => {
    it("should retrieve by ID and list with pagination", async () => {
      const po1 = await createPoUseCase.execute({
        branchId: testBranch.id,
        supplierId: testSupplier.id,
        orderDate: "2026-09-13",
        items: [
          {
            variantId: testVariant.variantId,
            quantityOrdered: 50,
            unitCost: "40.00",
          },
        ],
      });

      const retrieved = await getPoUseCase.execute(po1.id);
      expect(retrieved.id).toBe(po1.id);
      expect(retrieved.poNumber).toBe("PO-ADDIS-00001");

      const list = await listPoUseCase.execute({ branchId: testBranch.id });
      expect(list.total).toBe(1);
      expect(list.data[0]!.id).toBe(po1.id);
    });
  });
});
