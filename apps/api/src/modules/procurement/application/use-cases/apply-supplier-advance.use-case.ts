import {
  type ApplySupplierAdvanceInput,
  type PurchaseInvoiceDto,
  ApplySupplierAdvanceInputSchema,
  PurchaseInvoiceDtoSchema,
  Money,
} from "@occd/contracts";
import { JOURNAL_SOURCE_MODULES } from "@occd/config";
import { type SupplierAdvanceRepositoryPort } from "../ports/supplier-advance-repository.port.js";
import { type PurchaseInvoiceRepositoryPort } from "../ports/purchase-invoice-repository.port.js";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";
import { type PostJournalEntryUseCase } from "../../../finance/application/use-cases/post-journal-entry.use-case.js";
import { type AccountRepositoryPort } from "../../../finance/application/ports/account.repository.port.js";
import { STANDARD_ACCOUNTS } from "../../../finance/domain/standard-accounts.js";
import { Account } from "../../../finance/domain/account.entity.js";
import { type DatabaseInstance } from "../../../../infrastructure/database/client.js";
import {
  BusinessRuleError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export class ApplySupplierAdvanceUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly supplierAdvanceRepo: SupplierAdvanceRepositoryPort,
    private readonly purchaseInvoiceRepo: PurchaseInvoiceRepositoryPort,
    private readonly supplierRepo: SupplierRepositoryPort,
    private readonly postJournalEntryUseCase: PostJournalEntryUseCase,
    private readonly accountRepo: AccountRepositoryPort,
  ) {}

  private async getOrCreateAccount(
    code: string,
    client?: unknown,
  ): Promise<Account> {
    const existing = await this.accountRepo.findByCode(code, client);
    if (existing) return existing;

    const def = Object.values(STANDARD_ACCOUNTS).find((d) => d.code === code);
    if (!def) {
      throw new BusinessRuleError(
        `Standard account definition for code '${code}' not found.`,
      );
    }

    const account = Account.create({
      code: def.code,
      name: def.name,
      category: def.category,
      normalBalance: def.normalBalance,
      description: def.description,
      isActive: true,
    });
    return this.accountRepo.save(account, client);
  }

  async execute(
    input: ApplySupplierAdvanceInput,
    userId: string,
  ): Promise<PurchaseInvoiceDto> {
    const validated = ApplySupplierAdvanceInputSchema.parse(input);

    // 1. Verify Supplier
    const supplier = await this.supplierRepo.findById(validated.supplierId);
    if (!supplier) {
      throw new NotFoundError(
        `Supplier with ID '${validated.supplierId}' not found`,
      );
    }

    const appliedAmount = Money.fromDecimal(validated.amount);
    if (!appliedAmount.isPositive()) {
      throw new BusinessRuleError("Applied amount must be greater than zero");
    }

    // 2. Atomic Execution inside DB Transaction
    return this.db.transaction(async (tx) => {
      // A. Load and validate Invoice
      const invoice = await this.purchaseInvoiceRepo.findById(
        validated.invoiceId,
        tx,
      );
      if (!invoice) {
        throw new NotFoundError(
          `Purchase invoice with ID '${validated.invoiceId}' not found`,
        );
      }
      if (invoice.supplierId !== validated.supplierId) {
        throw new BusinessRuleError(
          "Invoice does not belong to the specified supplier",
        );
      }

      const invoiceOutstanding = Money.fromDecimal(invoice.outstandingAmount);
      if (appliedAmount.greaterThan(invoiceOutstanding)) {
        throw new BusinessRuleError(
          `Applied amount (${appliedAmount.toFixed(2)}) exceeds invoice outstanding balance (${invoiceOutstanding.toFixed(2)})`,
        );
      }

      // B. Load and validate Supplier Advance
      const advance = await this.supplierAdvanceRepo.findById(
        validated.advanceId,
        tx,
      );
      if (!advance) {
        throw new NotFoundError(
          `Supplier advance with ID '${validated.advanceId}' not found`,
        );
      }
      if (advance.supplierId !== validated.supplierId) {
        throw new BusinessRuleError(
          "Advance does not belong to the specified supplier",
        );
      }

      const advanceRemaining = Money.fromDecimal(advance.remainingAmount);
      if (appliedAmount.greaterThan(advanceRemaining)) {
        throw new BusinessRuleError(
          `Applied amount (${appliedAmount.toFixed(2)}) exceeds remaining advance balance (${advanceRemaining.toFixed(2)})`,
        );
      }

      // C. Resolve Accounts & Post Double-Entry GL Journal
      // Authoritative Double-Entry:
      // Debit 2010 (Accounts Payable) - Clears AP liability
      // Credit 1035 (Supplier Advance Payments) - Consumes advance asset
      const apAccount = await this.getOrCreateAccount(
        STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
        tx,
      );
      const advanceAccount = await this.getOrCreateAccount(
        STANDARD_ACCOUNTS.SUPPLIER_ADVANCE.code,
        tx,
      );

      const entryDate = new Date().toISOString().slice(0, 10);
      const journalEntry = await this.postJournalEntryUseCase.execute(
        {
          branchId: invoice.branchId,
          entryDate,
          sourceModule: JOURNAL_SOURCE_MODULES.PROCUREMENT,
          sourceReference: invoice.invoiceNumber,
          narration: `Apply Advance ${advance.advanceNumber} to Invoice ${invoice.invoiceNumber}`,
          lines: [
            {
              accountId: apAccount.id,
              debitAmount: appliedAmount.toFixed(2),
              creditAmount: "0.00",
              memo: `Deplete AP for invoice ${invoice.invoiceNumber} with advance ${advance.advanceNumber}`,
            },
            {
              accountId: advanceAccount.id,
              debitAmount: "0.00",
              creditAmount: appliedAmount.toFixed(2),
              memo: `Consume advance asset ${advance.advanceNumber}`,
            },
          ],
        },
        userId,
        tx,
      );

      // D. Consume Supplier Advance
      advance.apply(appliedAmount);
      await this.supplierAdvanceRepo.save(advance, tx);

      // E. Persist Advance Application Record
      await this.supplierAdvanceRepo.saveApplication(
        {
          advanceId: advance.id,
          invoiceId: invoice.id,
          appliedAmount: appliedAmount.toFixed(2),
          journalEntryId: journalEntry.id,
        },
        tx,
      );

      // F. Apply Payment to Invoice
      invoice.recordPayment(appliedAmount);
      await this.purchaseInvoiceRepo.save(invoice, tx);

      // G. Update Supplier Subledger (Reduce payable and reduce advance)
      const minor = appliedAmount.toMinorUnits();
      await this.supplierRepo.updateBalances(
        validated.supplierId,
        -minor,
        -minor,
        tx,
      );

      return PurchaseInvoiceDtoSchema.parse(invoice.toJSON());
    });
  }
}
