import { describe, it, expect, beforeEach } from "vitest";
import { Money } from "@occd/contracts";
import { type ProductVariantReadModel } from "../src/modules/products/application/ports/product-read.port.js";
import { PURCHASE_INVOICE_STATUS, JOURNAL_SOURCE_MODULES } from "@occd/config";
import { PurchaseInvoice } from "../src/modules/procurement/domain/purchase-invoice.entity.js";
import {
  type PurchaseInvoiceRepositoryPort,
  type ListPurchaseInvoicesParams,
} from "../src/modules/procurement/application/ports/purchase-invoice-repository.port.js";
import { type SupplierRepositoryPort } from "../src/modules/procurement/application/ports/supplier-repository.port.js";
import { type GoodsReceiptRepositoryPort } from "../src/modules/procurement/application/ports/goods-receipt-repository.port.js";
import { type InventoryValuationRepositoryPort } from "../src/modules/procurement/application/ports/inventory-valuation-repository.port.js";
import {
  type BranchReadPort,
  type BranchReadModel,
} from "../src/modules/inventory/application/ports/branch-read.port.js";
import { type ProductReadPort } from "../src/modules/products/application/ports/product-read.port.js";
import { type AccountRepositoryPort } from "../src/modules/finance/application/ports/account.repository.port.js";
import { Supplier } from "../src/modules/procurement/domain/supplier.entity.js";
import { GoodsReceipt } from "../src/modules/procurement/domain/goods-receipt.entity.js";
import { InventoryValuation } from "../src/modules/procurement/domain/inventory-valuation.entity.js";
import { Account } from "../src/modules/finance/domain/account.entity.js";
import { PostPurchaseInvoiceUseCase } from "../src/modules/procurement/application/use-cases/post-purchase-invoice.use-case.js";
import { GetPurchaseInvoiceUseCase } from "../src/modules/procurement/application/use-cases/get-purchase-invoice.use-case.js";
import { ListPurchaseInvoicesUseCase } from "../src/modules/procurement/application/use-cases/list-purchase-invoices.use-case.js";
import { type DatabaseInstance } from "../src/infrastructure/database/client.js";

// ==========================================
// In-Memory Test Doubles
// ==========================================

class InMemoryInvoiceRepo implements PurchaseInvoiceRepositoryPort {
  public invoices: Map<string, PurchaseInvoice> = new Map();
  private seq = 0;

  async generateInvoiceNumber(branchCode: string): Promise<string> {
    this.seq += 1;
    const padded = String(this.seq).padStart(5, "0");
    return `PINV-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string): Promise<PurchaseInvoice | null> {
    return this.invoices.get(id) ?? null;
  }

  async findByNumber(invoiceNumber: string): Promise<PurchaseInvoice | null> {
    for (const inv of this.invoices.values()) {
      if (inv.invoiceNumber === invoiceNumber) return inv;
    }
    return null;
  }

  async findBySupplierInvoiceNumber(
    supplierId: string,
    supplierInvoiceNumber: string,
  ): Promise<PurchaseInvoice | null> {
    for (const inv of this.invoices.values()) {
      if (
        inv.supplierId === supplierId &&
        inv.supplierInvoiceNumber === supplierInvoiceNumber
      ) {
        return inv;
      }
    }
    return null;
  }

  async findByGoodsReceiptId(
    goodsReceiptId: string,
  ): Promise<PurchaseInvoice | null> {
    for (const inv of this.invoices.values()) {
      if (inv.goodsReceiptId === goodsReceiptId) return inv;
    }
    return null;
  }

  async save(invoice: PurchaseInvoice): Promise<PurchaseInvoice> {
    this.invoices.set(invoice.id, invoice);
    return invoice;
  }

  async list(
    params: ListPurchaseInvoicesParams,
  ): Promise<{ invoices: PurchaseInvoice[]; total: number }> {
    let result = Array.from(this.invoices.values());
    if (params.branchId) {
      result = result.filter((i) => i.branchId === params.branchId);
    }
    if (params.supplierId) {
      result = result.filter((i) => i.supplierId === params.supplierId);
    }
    return { invoices: result, total: result.length };
  }
}

class InMemorySupplierRepo implements Partial<SupplierRepositoryPort> {
  public suppliers: Map<string, Supplier> = new Map();

  constructor(initial: Supplier[] = []) {
    initial.forEach((s) => this.suppliers.set(s.id, s));
  }

  async findById(id: string): Promise<Supplier | null> {
    return this.suppliers.get(id) ?? null;
  }

  async updateBalances(
    id: string,
    payableDeltaMinor: bigint,
    advanceDeltaMinor: bigint,
  ): Promise<void> {
    const s = this.suppliers.get(id);
    if (!s) return;
    if (payableDeltaMinor > 0n) {
      s.recordPayable(Money.fromMinorUnits(payableDeltaMinor));
    }
    if (advanceDeltaMinor > 0n) {
      s.recordAdvance(Money.fromMinorUnits(advanceDeltaMinor));
    }
  }

  async save(supplier: Supplier): Promise<Supplier> {
    this.suppliers.set(supplier.id, supplier);
    return supplier;
  }
}

class InMemoryGoodsReceiptRepo implements Partial<GoodsReceiptRepositoryPort> {
  public receipts: Map<string, GoodsReceipt> = new Map();

  constructor(initial: GoodsReceipt[] = []) {
    for (const gr of initial) {
      this.receipts.set(gr.id, gr);
    }
  }

  async findById(id: string): Promise<GoodsReceipt | null> {
    return this.receipts.get(id) ?? null;
  }
}

class InMemoryValuationRepo implements InventoryValuationRepositoryPort {
  public valuations: Map<string, InventoryValuation> = new Map();

  private makeKey(branchId: string, variantId: string): string {
    return `${branchId}:${variantId}`;
  }

  async findByBranchAndVariant(
    branchId: string,
    variantId: string,
  ): Promise<InventoryValuation | null> {
    return this.valuations.get(this.makeKey(branchId, variantId)) ?? null;
  }

  async findByBranchAndVariantForUpdate(
    branchId: string,
    variantId: string,
  ): Promise<InventoryValuation | null> {
    return this.valuations.get(this.makeKey(branchId, variantId)) ?? null;
  }

  async save(valuation: InventoryValuation): Promise<InventoryValuation> {
    this.valuations.set(
      this.makeKey(valuation.branchId, valuation.variantId),
      valuation,
    );
    return valuation;
  }

  async listByBranch(branchId: string): Promise<InventoryValuation[]> {
    return Array.from(this.valuations.values()).filter(
      (v) => v.branchId === branchId,
    );
  }
}

class InMemoryBranchReadAdapter implements BranchReadPort {
  constructor(private branch: BranchReadModel) {}
  async getBranchById(id: string) {
    return id === this.branch.id ? this.branch : null;
  }
  async getBranchesByIds(branchIds: string[]) {
    return branchIds.includes(this.branch.id) ? [this.branch] : [];
  }
  async listBranches() {
    return [this.branch];
  }
}

class InMemoryProductReadAdapter implements Partial<ProductReadPort> {
  constructor(private variants: ProductVariantReadModel[]) {}
  async getVariantsByIds(ids: string[]) {
    return ids
      .map((id) => this.variants.find((v) => v.variantId === id))
      .filter(Boolean) as ProductVariantReadModel[];
  }
}

class InMemoryAccountRepo implements Partial<AccountRepositoryPort> {
  public accounts: Map<string, Account> = new Map();

  async findByCode(code: string): Promise<Account | null> {
    for (const acc of this.accounts.values()) {
      if (acc.code === code) return acc;
    }
    return null;
  }

  async findById(id: string): Promise<Account | null> {
    return this.accounts.get(id) ?? null;
  }

  async save(account: Account): Promise<Account> {
    this.accounts.set(account.id, account);
    return account;
  }

  async updateBalance(): Promise<void> {}
}

describe("Milestone 7 - Slice 8: Purchase Invoice Processing & GL Posting Use Cases", () => {
  const branchId = "11111111-1111-4111-8111-111111111111";
  const supplierId = "22222222-2222-4222-8222-222222222222";
  const grnId = "33333333-3333-4333-8333-333333333333";
  const variantId1 = "44444444-4444-4444-8444-444444444444";
  const variantId2 = "55555555-5555-4555-8555-555555555555";
  const userId = "66666666-6666-4666-8666-666666666666";

  const testBranch: BranchReadModel = {
    id: branchId,
    code: "ADDIS",
    name: "Addis Ababa Main",
    isActive: true,
  };

  const testSupplier = Supplier.create({
    id: supplierId,
    code: "SUP-BGI-01",
    name: "BGI Ethiopia",
    phone: "+251911223344",
    paymentTermsDays: 30,
    creditLimit: "1000000.00",
    isActive: true,
  });

  const testVariants: ProductVariantReadModel[] = [
    {
      variantId: variantId1,
      productId: "p1",
      productCode: "COCA",
      productName: "Coca Cola",
      categoryId: "c1",
      categoryCode: "SODA",
      categoryName: "Soda",
      brandId: "b1",
      brandCode: "COCA",
      brandName: "Coca-Cola",
      sku: "COCA-330-RGB",
      variantName: "Coca Cola 330ml RGB",
      packagingType: "RGB",
      sizeVolume: "330ml",
      unitsPerCrate: 24,
      unitPrice: "50.00",
      isActive: true,
    },
    {
      variantId: variantId2,
      productId: "p2",
      productCode: "SPRITE",
      productName: "Sprite",
      categoryId: "c1",
      categoryCode: "SODA",
      categoryName: "Soda",
      brandId: "b1",
      brandCode: "COCA",
      brandName: "Coca-Cola",
      sku: "SPRITE-330-RGB",
      variantName: "Sprite 330ml RGB",
      packagingType: "RGB",
      sizeVolume: "330ml",
      unitsPerCrate: 24,
      unitPrice: "50.00",
      isActive: true,
    },
  ];

  const testGrn = GoodsReceipt.create({
    id: grnId,
    grnNumber: "GRN-ADDIS-00001",
    purchaseOrderId: "po-1",
    supplierId,
    branchId,
    receivedDate: "2026-09-13",
    items: [
      {
        id: "gi-1",
        goodsReceiptId: grnId,
        variantId: variantId1,
        quantityAccepted: 100,
        quantityRejected: 0,
        unitCost: "40.00",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "gi-2",
        goodsReceiptId: grnId,
        variantId: variantId2,
        quantityAccepted: 100,
        quantityRejected: 0,
        unitCost: "30.00",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  });

  let invoiceRepo: InMemoryInvoiceRepo;
  let supplierRepo: InMemorySupplierRepo;
  let grnRepo: InMemoryGoodsReceiptRepo;
  let valuationRepo: InMemoryValuationRepo;
  let branchAdapter: InMemoryBranchReadAdapter;
  let productAdapter: InMemoryProductReadAdapter;
  let accountRepo: InMemoryAccountRepo;

  let postedJournals: any[] = [];
  let postJournalUseCaseMock: any;

  // Mock DB instance that just runs the callback immediately
  const mockDb = {
    transaction: async (cb: any) => cb({}),
  } as unknown as DatabaseInstance;

  let postInvoiceUseCase: PostPurchaseInvoiceUseCase;
  let getInvoiceUseCase: GetPurchaseInvoiceUseCase;
  let listInvoicesUseCase: ListPurchaseInvoicesUseCase;

  beforeEach(() => {
    postedJournals = [];
    invoiceRepo = new InMemoryInvoiceRepo();
    supplierRepo = new InMemorySupplierRepo([testSupplier]);
    grnRepo = new InMemoryGoodsReceiptRepo([testGrn]);
    valuationRepo = new InMemoryValuationRepo();
    branchAdapter = new InMemoryBranchReadAdapter(testBranch);
    productAdapter = new InMemoryProductReadAdapter(testVariants);
    accountRepo = new InMemoryAccountRepo();

    postJournalUseCaseMock = {
      execute: async (input: any) => {
        postedJournals.push(input);
        return {
          id: "77777777-7777-4777-8777-777777777777",
          entryNumber: "JRN-ADDIS-00001",
          ...input,
        };
      },
    };

    postInvoiceUseCase = new PostPurchaseInvoiceUseCase(
      mockDb,
      invoiceRepo,
      supplierRepo as unknown as SupplierRepositoryPort,
      grnRepo as unknown as GoodsReceiptRepositoryPort,
      valuationRepo,
      branchAdapter,
      productAdapter as unknown as ProductReadPort,
      postJournalUseCaseMock,
      accountRepo as unknown as AccountRepositoryPort,
    );

    getInvoiceUseCase = new GetPurchaseInvoiceUseCase(invoiceRepo);
    listInvoicesUseCase = new ListPurchaseInvoicesUseCase(invoiceRepo);
  });

  it("should post purchase invoice with landed costs, capitalize inventory, update AVCO, and post balanced GL journal", async () => {
    const result = await postInvoiceUseCase.execute(
      {
        branchId,
        supplierId,
        goodsReceiptId: grnId,
        supplierInvoiceNumber: "INV-BGI-9988",
        invoiceDate: "2026-09-13",
        dueDate: "2026-10-13",
        freightAmount: "500.00",
        items: [
          { variantId: variantId1, quantity: 100, unitCost: "40.00" }, // base: 4000.00
          { variantId: variantId2, quantity: 100, unitCost: "30.00" }, // base: 3000.00
        ],
      },
      userId,
    );

    // 1. Invoice verification
    expect(result.id).toBeDefined();
    expect(result.invoiceNumber).toBe("PINV-ADDIS-00001");
    expect(result.supplierInvoiceNumber).toBe("INV-BGI-9988");
    expect(result.subtotalAmount).toBe("7000.00");
    expect(result.freightAmount).toBe("500.00");
    expect(result.totalAmount).toBe("7500.00");
    expect(result.paymentStatus).toBe(PURCHASE_INVOICE_STATUS.UNPAID);
    expect(result.journalEntryId).toBe("77777777-7777-4777-8777-777777777777");
    expect(result.items).toHaveLength(2);

    // Verify freight allocation without penny leakage: 285.71 + 214.29 = 500.00
    expect(result.items[0]!.allocatedFreight).toBe("285.71");
    expect(result.items[1]!.allocatedFreight).toBe("214.29");
    expect(result.items[0]!.landedUnitCost).toBe("42.8571");
    expect(result.items[1]!.landedUnitCost).toBe("32.1429");
    expect(result.items[0]!.lineTotal).toBe("4285.71");
    expect(result.items[1]!.lineTotal).toBe("3214.29");

    // 2. Authoritative Double-Entry GL Verification
    expect(postedJournals).toHaveLength(1);
    const journal = postedJournals[0];
    expect(journal.sourceModule).toBe(JOURNAL_SOURCE_MODULES.PROCUREMENT);
    expect(journal.sourceReference).toBe("PINV-ADDIS-00001");

    // Must have Debit 1040 (Merchandise Inventory) and Credit 2010 (Accounts Payable)
    expect(journal.lines).toHaveLength(2);
    const debitLine = journal.lines.find(
      (l: any) => l.debitAmount === "7500.00",
    );
    const creditLine = journal.lines.find(
      (l: any) => l.creditAmount === "7500.00",
    );

    expect(debitLine).toBeDefined();
    expect(creditLine).toBeDefined();
    expect(debitLine.creditAmount).toBe("0.00");
    expect(creditLine.debitAmount).toBe("0.00");

    // 3. AVCO & Inventory Valuation Verification
    const val1 = await valuationRepo.findByBranchAndVariant(
      branchId,
      variantId1,
    );
    const val2 = await valuationRepo.findByBranchAndVariant(
      branchId,
      variantId2,
    );

    expect(val1).not.toBeNull();
    expect(val1?.quantityOnHand).toBe(100);
    expect(val1?.totalCostValue).toBe("4285.71");
    expect(val1?.averageUnitCost).toBe("42.8571");

    expect(val2).not.toBeNull();
    expect(val2?.quantityOnHand).toBe(100);
    expect(val2?.totalCostValue).toBe("3214.29");
    expect(val2?.averageUnitCost).toBe("32.1429");

    // 4. Supplier Subledger Balance Verification
    const updatedSupplier = await supplierRepo.findById(supplierId);
    // Initial 0.00 + 7500.00 = 7500.00
    expect(updatedSupplier?.currentPayableBalance).toBe("7500.00");
  });

  it("should reject posting with duplicate supplier invoice number", async () => {
    await postInvoiceUseCase.execute(
      {
        branchId,
        supplierId,
        supplierInvoiceNumber: "INV-DUP-001",
        invoiceDate: "2026-09-13",
        dueDate: "2026-10-13",
        items: [{ variantId: variantId1, quantity: 50, unitCost: "40.00" }],
      },
      userId,
    );

    await expect(
      postInvoiceUseCase.execute(
        {
          branchId,
          supplierId,
          supplierInvoiceNumber: "INV-DUP-001", // Duplicate
          invoiceDate: "2026-09-13",
          dueDate: "2026-10-13",
          items: [{ variantId: variantId1, quantity: 50, unitCost: "40.00" }],
        },
        userId,
      ),
    ).rejects.toThrow("has already been processed");
  });

  it("should reject double-billing against the same goods receipt", async () => {
    await postInvoiceUseCase.execute(
      {
        branchId,
        supplierId,
        goodsReceiptId: grnId,
        supplierInvoiceNumber: "INV-FIRST-001",
        invoiceDate: "2026-09-13",
        dueDate: "2026-10-13",
        items: [{ variantId: variantId1, quantity: 100, unitCost: "40.00" }],
      },
      userId,
    );

    await expect(
      postInvoiceUseCase.execute(
        {
          branchId,
          supplierId,
          goodsReceiptId: grnId, // Reusing billed GRN
          supplierInvoiceNumber: "INV-SECOND-002",
          invoiceDate: "2026-09-13",
          dueDate: "2026-10-13",
          items: [{ variantId: variantId1, quantity: 100, unitCost: "40.00" }],
        },
        userId,
      ),
    ).rejects.toThrow("has already been billed");
  });

  it("should retrieve purchase invoice by ID and list by branch", async () => {
    const created = await postInvoiceUseCase.execute(
      {
        branchId,
        supplierId,
        supplierInvoiceNumber: "INV-BGI-LIST-1",
        invoiceDate: "2026-09-13",
        dueDate: "2026-10-13",
        items: [{ variantId: variantId1, quantity: 50, unitCost: "40.00" }],
      },
      userId,
    );

    const retrieved = await getInvoiceUseCase.execute(created.id);
    expect(retrieved.id).toBe(created.id);
    expect(retrieved.invoiceNumber).toBe("PINV-ADDIS-00001");

    const list = await listInvoicesUseCase.execute({ branchId });
    expect(list.total).toBe(1);
    expect(list.data[0]!.id).toBe(created.id);
  });
});
