import { describe, it, expect, beforeEach } from "vitest";
import { Money } from "@occd/contracts";
import { PURCHASE_INVOICE_STATUS, SUPPLIER_ADVANCE_STATUS } from "@occd/config";
import { Supplier } from "../src/modules/procurement/domain/supplier.entity.js";
import { PurchaseInvoice } from "../src/modules/procurement/domain/purchase-invoice.entity.js";
import { SupplierPayment } from "../src/modules/procurement/domain/supplier-payment.entity.js";
import { SupplierAdvance } from "../src/modules/procurement/domain/supplier-advance.entity.js";
import { Account } from "../src/modules/finance/domain/account.entity.js";
import {
  type SupplierPaymentRepositoryPort,
  type ListSupplierPaymentsParams,
} from "../src/modules/procurement/application/ports/supplier-payment-repository.port.js";
import {
  type SupplierAdvanceRepositoryPort,
  type SaveSupplierAdvanceApplicationParams,
} from "../src/modules/procurement/application/ports/supplier-advance-repository.port.js";
import { type SupplierRepositoryPort } from "../src/modules/procurement/application/ports/supplier-repository.port.js";
import { type PurchaseInvoiceRepositoryPort } from "../src/modules/procurement/application/ports/purchase-invoice-repository.port.js";
import { type FinancialAccountRepositoryPort } from "../src/modules/finance/application/ports/financial-account.repository.port.js";
import { type FinancialAccount } from "../src/modules/finance/domain/financial-account.entity.js";
import {
  type BranchReadPort,
  type BranchReadModel,
} from "../src/modules/inventory/application/ports/branch-read.port.js";
import { type AccountRepositoryPort } from "../src/modules/finance/application/ports/account.repository.port.js";
import { RecordSupplierPaymentUseCase } from "../src/modules/procurement/application/use-cases/record-supplier-payment.use-case.js";
import { RecordSupplierAdvanceUseCase } from "../src/modules/procurement/application/use-cases/record-supplier-advance.use-case.js";
import { ApplySupplierAdvanceUseCase } from "../src/modules/procurement/application/use-cases/apply-supplier-advance.use-case.js";
import { type DatabaseInstance } from "../src/infrastructure/database/client.js";

// ==========================================
// In-Memory Test Doubles
// ==========================================

class InMemoryPaymentRepo implements SupplierPaymentRepositoryPort {
  public payments: Map<string, SupplierPayment> = new Map();
  private seq = 0;

  async generatePaymentNumber(branchCode: string): Promise<string> {
    this.seq += 1;
    return `SPAY-${branchCode.toUpperCase()}-${String(this.seq).padStart(5, "0")}`;
  }

  async findById(id: string): Promise<SupplierPayment | null> {
    return this.payments.get(id) ?? null;
  }

  async findByNumber(paymentNumber: string): Promise<SupplierPayment | null> {
    for (const p of this.payments.values()) {
      if (p.paymentNumber === paymentNumber) return p;
    }
    return null;
  }

  async save(payment: SupplierPayment): Promise<SupplierPayment> {
    this.payments.set(payment.id, payment);
    return payment;
  }

  async list(
    params: ListSupplierPaymentsParams,
  ): Promise<{ payments: SupplierPayment[]; total: number }> {
    let list = Array.from(this.payments.values());
    if (params.branchId)
      list = list.filter((p) => p.branchId === params.branchId);
    if (params.supplierId)
      list = list.filter((p) => p.supplierId === params.supplierId);
    return { payments: list, total: list.length };
  }
}

class InMemoryAdvanceRepo implements SupplierAdvanceRepositoryPort {
  public advances: Map<string, SupplierAdvance> = new Map();
  public applications: SaveSupplierAdvanceApplicationParams[] = [];
  private seq = 0;

  async generateAdvanceNumber(branchCode: string): Promise<string> {
    this.seq += 1;
    return `SADV-${branchCode.toUpperCase()}-${String(this.seq).padStart(5, "0")}`;
  }

  async findById(id: string): Promise<SupplierAdvance | null> {
    return this.advances.get(id) ?? null;
  }

  async save(advance: SupplierAdvance): Promise<SupplierAdvance> {
    this.advances.set(advance.id, advance);
    return advance;
  }

  async saveApplication(
    app: SaveSupplierAdvanceApplicationParams,
  ): Promise<void> {
    this.applications.push(app);
  }

  async listActiveBySupplier(supplierId: string): Promise<SupplierAdvance[]> {
    return Array.from(this.advances.values()).filter(
      (a) =>
        a.supplierId === supplierId &&
        a.status === SUPPLIER_ADVANCE_STATUS.ACTIVE,
    );
  }
}

class InMemoryInvoiceRepo implements Partial<PurchaseInvoiceRepositoryPort> {
  public invoices: Map<string, PurchaseInvoice> = new Map();

  constructor(initial: PurchaseInvoice[] = []) {
    initial.forEach((i) => this.invoices.set(i.id, i));
  }

  async findById(id: string): Promise<PurchaseInvoice | null> {
    return this.invoices.get(id) ?? null;
  }

  async save(invoice: PurchaseInvoice): Promise<PurchaseInvoice> {
    this.invoices.set(invoice.id, invoice);
    return invoice;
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
    if (payableDeltaMinor !== 0n) {
      if (payableDeltaMinor > 0n) {
        s.recordPayable(Money.fromMinorUnits(payableDeltaMinor));
      } else {
        s.settlePayable(Money.fromMinorUnits(-payableDeltaMinor));
      }
    }
    if (advanceDeltaMinor !== 0n) {
      if (advanceDeltaMinor > 0n) {
        s.recordAdvance(Money.fromMinorUnits(advanceDeltaMinor));
      } else {
        s.consumeAdvance(Money.fromMinorUnits(-advanceDeltaMinor));
      }
    }
  }

  async save(supplier: Supplier): Promise<Supplier> {
    this.suppliers.set(supplier.id, supplier);
    return supplier;
  }
}

class InMemoryFinancialAccountRepo implements Partial<FinancialAccountRepositoryPort> {
  public accounts: Map<string, any> = new Map();

  constructor(initial: any[] = []) {
    initial.forEach((a) => this.accounts.set(a.id, { ...a }));
  }

  async findById(id: string): Promise<FinancialAccount | null> {
    return this.accounts.get(id) ?? null;
  }

  async findByIdForUpdate(id: string): Promise<FinancialAccount | null> {
    return this.accounts.get(id) ?? null;
  }

  async updateBalance(id: string, newBalance: Money): Promise<void> {
    const a = this.accounts.get(id);
    if (a) {
      a.currentBalance = newBalance.toFixed(2);
    }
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

describe("Milestone 7 - Slice 9: Supplier Settlement & Advance Management Use Cases", () => {
  const branchId = "11111111-1111-4111-8111-111111111111";
  const supplierId = "22222222-2222-4222-8222-222222222222";
  const finAccountId = "33333333-3333-4333-8333-333333333333";
  const glAccountId = "44444444-4444-4444-8444-444444444444";
  const userId = "55555555-5555-4555-8555-555555555555";
  const invoiceId = "66666666-6666-4666-8666-666666666666";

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

  const testFinancialAccount = {
    id: finAccountId,
    branchId,
    name: "CBE Main Operating",
    accountType: "BANK",
    glAccountId,
    currentBalance: "100000.00",
    isActive: true,
  };

  const buildTestInvoice = () =>
    PurchaseInvoice.create({
      id: invoiceId,
      invoiceNumber: "PINV-ADDIS-00001",
      supplierInvoiceNumber: "INV-BGI-01",
      supplierId,
      branchId,
      invoiceDate: "2026-09-13",
      dueDate: "2026-10-13",
      subtotalAmount: "10000.00",
      freightAmount: "0.00",
      totalAmount: "10000.00",
      items: [
        {
          id: "88888888-8888-4888-8888-888888888888",
          purchaseInvoiceId: invoiceId,
          variantId: "99999999-9999-4999-8999-999999999999",
          quantity: 250,
          unitCost: "40.00",
          allocatedFreight: "0.00",
          landedUnitCost: "40.0000",
          lineTotal: "10000.00",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

  let paymentRepo: InMemoryPaymentRepo;
  let advanceRepo: InMemoryAdvanceRepo;
  let invoiceRepo: InMemoryInvoiceRepo;
  let supplierRepo: InMemorySupplierRepo;
  let financialAccountRepo: InMemoryFinancialAccountRepo;
  let branchAdapter: InMemoryBranchReadAdapter;
  let accountRepo: InMemoryAccountRepo;

  let postedJournals: any[] = [];
  let postJournalUseCaseMock: any;

  const mockDb = {
    transaction: async (cb: any) => cb({}),
  } as unknown as DatabaseInstance;

  let recordPaymentUseCase: RecordSupplierPaymentUseCase;
  let recordAdvanceUseCase: RecordSupplierAdvanceUseCase;
  let applyAdvanceUseCase: ApplySupplierAdvanceUseCase;

  beforeEach(() => {
    postedJournals = [];
    paymentRepo = new InMemoryPaymentRepo();
    advanceRepo = new InMemoryAdvanceRepo();
    invoiceRepo = new InMemoryInvoiceRepo([buildTestInvoice()]);
    // Seed supplier with 10,000.00 payable balance
    const s = Supplier.create(testSupplier.toJSON());
    s.recordPayable(Money.fromDecimal("10000.00"));
    supplierRepo = new InMemorySupplierRepo([s]);

    financialAccountRepo = new InMemoryFinancialAccountRepo([
      testFinancialAccount,
    ]);
    branchAdapter = new InMemoryBranchReadAdapter(testBranch);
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

    recordPaymentUseCase = new RecordSupplierPaymentUseCase(
      mockDb,
      paymentRepo,
      supplierRepo as unknown as SupplierRepositoryPort,
      invoiceRepo as unknown as PurchaseInvoiceRepositoryPort,
      financialAccountRepo as unknown as FinancialAccountRepositoryPort,
      branchAdapter,
      postJournalUseCaseMock,
      accountRepo as unknown as AccountRepositoryPort,
    );

    recordAdvanceUseCase = new RecordSupplierAdvanceUseCase(
      mockDb,
      advanceRepo,
      paymentRepo,
      supplierRepo as unknown as SupplierRepositoryPort,
      financialAccountRepo as unknown as FinancialAccountRepositoryPort,
      branchAdapter,
      postJournalUseCaseMock,
      accountRepo as unknown as AccountRepositoryPort,
    );

    applyAdvanceUseCase = new ApplySupplierAdvanceUseCase(
      mockDb,
      advanceRepo,
      invoiceRepo as unknown as PurchaseInvoiceRepositoryPort,
      supplierRepo as unknown as SupplierRepositoryPort,
      postJournalUseCaseMock,
      accountRepo as unknown as AccountRepositoryPort,
    );
  });

  describe("1. RecordSupplierPaymentUseCase", () => {
    it("should settle invoice payable, reduce financial account balance, and post double-entry GL journal", async () => {
      const result = await recordPaymentUseCase.execute(
        {
          supplierId,
          branchId,
          financialAccountId: finAccountId,
          amount: "4000.00",
          paymentMethod: "BANK_TRANSFER",
          transactionReference: "TX-CBE-8899",
          paymentDate: "2026-09-14",
          allocations: [{ invoiceId, amount: "4000.00" }],
        },
        userId,
      );

      // Verify payment aggregate
      expect(result.id).toBeDefined();
      expect(result.paymentNumber).toBe("SPAY-ADDIS-00001");
      expect(result.amount).toBe("4000.00");

      // Verify financial account deducted: 100,000.00 - 4,000.00 = 96,000.00
      const finAcc = await financialAccountRepo.findById(finAccountId);
      expect(finAcc?.currentBalance).toBe("96000.00");

      // Verify invoice updated: 10,000.00 - 4,000.00 = 6,000.00 remaining
      const inv = await invoiceRepo.findById(invoiceId);
      expect(inv?.paidAmount).toBe("4000.00");
      expect(inv?.outstandingAmount).toBe("6000.00");
      expect(inv?.paymentStatus).toBe(PURCHASE_INVOICE_STATUS.PARTIAL);

      // Verify supplier subledger: 10,000.00 - 4,000.00 = 6,000.00
      const sup = await supplierRepo.findById(supplierId);
      expect(sup?.currentPayableBalance).toBe("6000.00");

      // Verify GL Journal: Debit 2010 (AP) / Credit Financial GL Account
      expect(postedJournals).toHaveLength(1);
      const journal = postedJournals[0];
      expect(journal.lines).toHaveLength(2);
      expect(journal.lines[0].debitAmount).toBe("4000.00");
      expect(journal.lines[0].creditAmount).toBe("0.00");
      expect(journal.lines[1].accountId).toBe(glAccountId);
      expect(journal.lines[1].creditAmount).toBe("4000.00");
      expect(journal.lines[1].debitAmount).toBe("0.00");
    });

    it("should reject payment exceeding financial account balance", async () => {
      await expect(
        recordPaymentUseCase.execute(
          {
            supplierId,
            branchId,
            financialAccountId: finAccountId,
            amount: "100000.01", // Exceeds 100,000.00
            paymentMethod: "BANK_TRANSFER",
            paymentDate: "2026-09-14",
          },
          userId,
        ),
      ).rejects.toThrow("Insufficient funds in financial account");
    });
  });

  describe("2. RecordSupplierAdvanceUseCase", () => {
    it("should record advance prepayment, increase advance balance, and post Debit 1035 / Credit Cash", async () => {
      const result = await recordAdvanceUseCase.execute(
        {
          supplierId,
          branchId,
          financialAccountId: finAccountId,
          amount: "15000.00",
          paymentMethod: "BANK_TRANSFER",
          transactionReference: "ADV-DEP-1122",
          paymentDate: "2026-09-14",
        },
        userId,
      );

      // Verify advance record
      expect(result.id).toBeDefined();
      expect(result.advanceNumber).toBe("SADV-ADDIS-00001");
      expect(result.initialAmount).toBe("15000.00");
      expect(result.consumedAmount).toBe("0.00");
      expect(result.remainingAmount).toBe("15000.00");
      expect(result.status).toBe(SUPPLIER_ADVANCE_STATUS.ACTIVE);

      // Verify financial account deducted: 100,000.00 - 15,000.00 = 85,000.00
      const finAcc = await financialAccountRepo.findById(finAccountId);
      expect(finAcc?.currentBalance).toBe("85000.00");

      // Verify supplier subledger advance balance increased
      const sup = await supplierRepo.findById(supplierId);
      expect(sup?.advanceBalance).toBe("15000.00");

      // Verify GL Journal: Debit 1035 (Supplier Advance) / Credit Financial Account
      expect(postedJournals).toHaveLength(1);
      const journal = postedJournals[0];
      expect(journal.lines[0].debitAmount).toBe("15000.00");
      expect(journal.lines[1].accountId).toBe(glAccountId);
      expect(journal.lines[1].creditAmount).toBe("15000.00");
    });
  });

  describe("3. ApplySupplierAdvanceUseCase", () => {
    it("should deplete active advance against invoice, post Debit 2010 / Credit 1035, and reduce payable & advance balances", async () => {
      // First record advance of 5,000.00
      const advanceResult = await recordAdvanceUseCase.execute(
        {
          supplierId,
          branchId,
          financialAccountId: finAccountId,
          amount: "5000.00",
          paymentMethod: "BANK_TRANSFER",
          paymentDate: "2026-09-14",
        },
        userId,
      );

      postedJournals = []; // reset journal recorder

      // Now apply 5,000.00 advance to the 10,000.00 invoice
      const updatedInvoice = await applyAdvanceUseCase.execute(
        {
          supplierId,
          invoiceId,
          advanceId: advanceResult.id,
          amount: "5000.00",
        },
        userId,
      );

      // Verify invoice: 10,000.00 - 5,000.00 = 5,000.00 outstanding
      expect(updatedInvoice.paidAmount).toBe("5000.00");
      expect(updatedInvoice.outstandingAmount).toBe("5000.00");
      expect(updatedInvoice.paymentStatus).toBe(
        PURCHASE_INVOICE_STATUS.PARTIAL,
      );

      // Verify advance fully consumed
      const adv = await advanceRepo.findById(advanceResult.id);
      expect(adv?.consumedAmount).toBe("5000.00");
      expect(adv?.remainingAmount).toBe("0.00");
      expect(adv?.status).toBe(SUPPLIER_ADVANCE_STATUS.FULLY_CONSUMED);

      // Verify advance application record created
      expect(advanceRepo.applications).toHaveLength(1);
      expect(advanceRepo.applications[0]!.appliedAmount).toBe("5000.00");

      // Verify supplier subledger balances both decreased by 5,000.00
      const sup = await supplierRepo.findById(supplierId);
      // Payable: 10,000.00 - 5,000.00 = 5,000.00
      expect(sup?.currentPayableBalance).toBe("5000.00");
      // Advance: 5,000.00 - 5,000.00 = 0.00
      expect(sup?.advanceBalance).toBe("0.00");

      // Verify GL Journal: Debit 2010 (AP) / Credit 1035 (Supplier Advance)
      expect(postedJournals).toHaveLength(1);
      const journal = postedJournals[0];
      expect(journal.lines).toHaveLength(2);
      expect(journal.lines[0].debitAmount).toBe("5000.00");
      expect(journal.lines[1].creditAmount).toBe("5000.00");
    });
  });
});
