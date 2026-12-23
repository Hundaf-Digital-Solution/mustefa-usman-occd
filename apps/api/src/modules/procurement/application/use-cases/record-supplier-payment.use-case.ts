import {
  type CreateSupplierPaymentInput,
  type SupplierPaymentDto,
  CreateSupplierPaymentInputSchema,
  SupplierPaymentDtoSchema,
  Money,
} from "@occd/contracts";
import { JOURNAL_SOURCE_MODULES } from "@occd/config";
import { type SupplierPaymentRepositoryPort } from "../ports/supplier-payment-repository.port.js";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";
import { type PurchaseInvoiceRepositoryPort } from "../ports/purchase-invoice-repository.port.js";
import { type FinancialAccountRepositoryPort } from "../../../finance/application/ports/financial-account.repository.port.js";
import { type BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { type PostJournalEntryUseCase } from "../../../finance/application/use-cases/post-journal-entry.use-case.js";
import { type AccountRepositoryPort } from "../../../finance/application/ports/account.repository.port.js";
import { STANDARD_ACCOUNTS } from "../../../finance/domain/standard-accounts.js";
import { Account } from "../../../finance/domain/account.entity.js";
import { SupplierPayment } from "../../domain/supplier-payment.entity.js";
import { type DatabaseInstance } from "../../../../infrastructure/database/client.js";
import {
  BusinessRuleError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export class RecordSupplierPaymentUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly supplierPaymentRepo: SupplierPaymentRepositoryPort,
    private readonly supplierRepo: SupplierRepositoryPort,
    private readonly purchaseInvoiceRepo: PurchaseInvoiceRepositoryPort,
    private readonly financialAccountRepo: FinancialAccountRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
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
    input: CreateSupplierPaymentInput,
    userId: string,
  ): Promise<SupplierPaymentDto> {
    const validated = CreateSupplierPaymentInputSchema.parse(input);

    // 1. Verify Branch
    const branch = await this.branchReadPort.getBranchById(validated.branchId);
    if (!branch) {
      throw new NotFoundError(
        `Branch with ID '${validated.branchId}' not found`,
      );
    }
    if (!branch.isActive) {
      throw new BusinessRuleError(`Branch '${branch.name}' is inactive`);
    }

    // 2. Verify Supplier
    const supplier = await this.supplierRepo.findById(validated.supplierId);
    if (!supplier) {
      throw new NotFoundError(
        `Supplier with ID '${validated.supplierId}' not found`,
      );
    }
    if (!supplier.isActive) {
      throw new BusinessRuleError(`Supplier '${supplier.name}' is inactive`);
    }

    const paymentAmount = Money.fromDecimal(validated.amount);
    if (!paymentAmount.isPositive()) {
      throw new BusinessRuleError("Payment amount must be greater than zero");
    }

    // 3. Verify Invoices & Allocations
    const allocations = validated.allocations ?? [];
    let totalAllocated = Money.zero();

    for (const alloc of allocations) {
      const allocAmount = Money.fromDecimal(alloc.amount);
      if (!allocAmount.isPositive()) {
        throw new BusinessRuleError(
          "Allocation amount must be greater than zero",
        );
      }
      totalAllocated = totalAllocated.add(allocAmount);
    }

    if (totalAllocated.greaterThan(paymentAmount)) {
      throw new BusinessRuleError(
        `Total allocated amount (${totalAllocated.toFixed(2)}) cannot exceed payment amount (${paymentAmount.toFixed(2)})`,
      );
    }

    // 4. Atomic Execution inside DB Transaction
    return this.db.transaction(async (tx) => {
      // A. Lock and validate Financial Account
      const financialAccount =
        await this.financialAccountRepo.findByIdForUpdate(
          validated.financialAccountId,
          tx,
        );
      if (!financialAccount) {
        throw new NotFoundError(
          `Financial account with ID '${validated.financialAccountId}' not found`,
        );
      }
      if (!financialAccount.isActive) {
        throw new BusinessRuleError(
          `Financial account '${financialAccount.name}' is inactive`,
        );
      }

      const currentBalance = Money.fromDecimal(financialAccount.currentBalance);
      if (currentBalance.lessThan(paymentAmount)) {
        throw new BusinessRuleError(
          `Insufficient funds in financial account '${financialAccount.name}'. Available: ${currentBalance.toFixed(2)}, Required: ${paymentAmount.toFixed(2)}`,
        );
      }

      // B. Lock and validate each invoice to allocate
      const validatedInvoices = [];
      for (const alloc of allocations) {
        const invoice = await this.purchaseInvoiceRepo.findById(
          alloc.invoiceId,
          tx,
        );
        if (!invoice) {
          throw new NotFoundError(
            `Purchase invoice with ID '${alloc.invoiceId}' not found`,
          );
        }
        if (invoice.supplierId !== validated.supplierId) {
          throw new BusinessRuleError(
            `Invoice '${invoice.invoiceNumber}' does not belong to supplier '${supplier.name}'`,
          );
        }
        if (invoice.branchId !== validated.branchId) {
          throw new BusinessRuleError(
            `Invoice '${invoice.invoiceNumber}' does not belong to branch '${branch.name}'`,
          );
        }

        const allocMoney = Money.fromDecimal(alloc.amount);
        const outstanding = Money.fromDecimal(invoice.outstandingAmount);
        if (allocMoney.greaterThan(outstanding)) {
          throw new BusinessRuleError(
            `Allocated amount (${allocMoney.toFixed(2)}) exceeds invoice '${invoice.invoiceNumber}' outstanding balance (${outstanding.toFixed(2)})`,
          );
        }

        validatedInvoices.push({ invoice, allocMoney });
      }

      // C. Generate Payment Sequence
      const paymentNumber =
        await this.supplierPaymentRepo.generatePaymentNumber(branch.code, tx);

      // D. Resolve GL Accounts & Post Journal Entry
      const apAccount = await this.getOrCreateAccount(
        STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
        tx,
      );

      const journalEntry = await this.postJournalEntryUseCase.execute(
        {
          branchId: validated.branchId,
          entryDate: validated.paymentDate,
          sourceModule: JOURNAL_SOURCE_MODULES.PROCUREMENT,
          sourceReference: paymentNumber,
          narration: `Supplier Payment ${paymentNumber} to ${supplier.name} via ${financialAccount.name}`,
          lines: [
            {
              accountId: apAccount.id,
              debitAmount: paymentAmount.toFixed(2),
              creditAmount: "0.00",
              memo: `Settle trade payable to ${supplier.name} (${paymentNumber})`,
            },
            {
              accountId: financialAccount.glAccountId,
              debitAmount: "0.00",
              creditAmount: paymentAmount.toFixed(2),
              memo: `Disbursement from ${financialAccount.name}`,
            },
          ],
        },
        userId,
        tx,
      );

      // E. Update Financial Account Balance
      const updatedBalance = currentBalance.subtract(paymentAmount);
      await this.financialAccountRepo.updateBalance(
        financialAccount.id,
        updatedBalance,
        tx,
      );

      // F. Apply Payment to Invoices
      for (const { invoice, allocMoney } of validatedInvoices) {
        invoice.recordPayment(allocMoney);
        await this.purchaseInvoiceRepo.save(invoice, tx);
      }

      // G. Update Supplier Subledger Balance (Reduce currentPayableBalance)
      await this.supplierRepo.updateBalances(
        validated.supplierId,
        -paymentAmount.toMinorUnits(),
        0n,
        tx,
      );

      // H. Persist Supplier Payment Aggregate
      const payment = SupplierPayment.create({
        paymentNumber,
        supplierId: validated.supplierId,
        supplierName: supplier.name,
        branchId: validated.branchId,
        branchName: branch.name,
        financialAccountId: validated.financialAccountId,
        financialAccountName: financialAccount.name,
        amount: paymentAmount.toFixed(2),
        paymentMethod: validated.paymentMethod,
        transactionReference: validated.transactionReference ?? null,
        paymentDate: validated.paymentDate,
        journalEntryId: journalEntry.id,
        allocations: allocations.map((a) => ({
          id: crypto.randomUUID(),
          paymentId: "",
          invoiceId: a.invoiceId,
          allocatedAmount: a.amount,
          createdAt: new Date(),
        })),
      });

      await this.supplierPaymentRepo.save(payment, tx);

      return SupplierPaymentDtoSchema.parse(payment.toJSON());
    });
  }
}
