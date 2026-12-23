import {
  type CreateSupplierAdvanceInput,
  type SupplierAdvanceDto,
  CreateSupplierAdvanceInputSchema,
  SupplierAdvanceDtoSchema,
  Money,
} from "@occd/contracts";
import { JOURNAL_SOURCE_MODULES, SUPPLIER_ADVANCE_STATUS } from "@occd/config";
import { type SupplierAdvanceRepositoryPort } from "../ports/supplier-advance-repository.port.js";
import { type SupplierPaymentRepositoryPort } from "../ports/supplier-payment-repository.port.js";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";
import { type FinancialAccountRepositoryPort } from "../../../finance/application/ports/financial-account.repository.port.js";
import { type BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { type PostJournalEntryUseCase } from "../../../finance/application/use-cases/post-journal-entry.use-case.js";
import { type AccountRepositoryPort } from "../../../finance/application/ports/account.repository.port.js";
import { STANDARD_ACCOUNTS } from "../../../finance/domain/standard-accounts.js";
import { Account } from "../../../finance/domain/account.entity.js";
import { SupplierPayment } from "../../domain/supplier-payment.entity.js";
import { SupplierAdvance } from "../../domain/supplier-advance.entity.js";
import { type DatabaseInstance } from "../../../../infrastructure/database/client.js";
import {
  BusinessRuleError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export class RecordSupplierAdvanceUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly supplierAdvanceRepo: SupplierAdvanceRepositoryPort,
    private readonly supplierPaymentRepo: SupplierPaymentRepositoryPort,
    private readonly supplierRepo: SupplierRepositoryPort,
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
    input: CreateSupplierAdvanceInput,
    userId: string,
  ): Promise<SupplierAdvanceDto> {
    const validated = CreateSupplierAdvanceInputSchema.parse(input);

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

    const advanceAmount = Money.fromDecimal(validated.amount);
    if (!advanceAmount.isPositive()) {
      throw new BusinessRuleError("Advance amount must be greater than zero");
    }

    // 3. Atomic Execution inside DB Transaction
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
      if (currentBalance.lessThan(advanceAmount)) {
        throw new BusinessRuleError(
          `Insufficient funds in financial account '${financialAccount.name}'. Available: ${currentBalance.toFixed(2)}, Required: ${advanceAmount.toFixed(2)}`,
        );
      }

      // B. Generate Sequences
      const paymentNumber =
        await this.supplierPaymentRepo.generatePaymentNumber(branch.code, tx);
      const advanceNumber =
        await this.supplierAdvanceRepo.generateAdvanceNumber(branch.code, tx);

      // C. Resolve GL Accounts & Post Journal Entry
      // Authoritative Double-Entry:
      // Debit 1035 (Supplier Advance Payments)
      // Credit financialAccount.glAccountId
      const advanceAccount = await this.getOrCreateAccount(
        STANDARD_ACCOUNTS.SUPPLIER_ADVANCE.code,
        tx,
      );

      const journalEntry = await this.postJournalEntryUseCase.execute(
        {
          branchId: validated.branchId,
          entryDate: validated.paymentDate,
          sourceModule: JOURNAL_SOURCE_MODULES.PROCUREMENT,
          sourceReference: advanceNumber,
          narration: `Supplier Advance Prepayment ${advanceNumber} to ${supplier.name} via ${financialAccount.name}`,
          lines: [
            {
              accountId: advanceAccount.id,
              debitAmount: advanceAmount.toFixed(2),
              creditAmount: "0.00",
              memo: `Supplier advance deposit to ${supplier.name} (${advanceNumber})`,
            },
            {
              accountId: financialAccount.glAccountId,
              debitAmount: "0.00",
              creditAmount: advanceAmount.toFixed(2),
              memo: `Disbursement from ${financialAccount.name}`,
            },
          ],
        },
        userId,
        tx,
      );

      // D. Update Financial Account Balance
      const updatedBalance = currentBalance.subtract(advanceAmount);
      await this.financialAccountRepo.updateBalance(
        financialAccount.id,
        updatedBalance,
        tx,
      );

      // E. Persist Supplier Payment Record
      const payment = SupplierPayment.create({
        paymentNumber,
        supplierId: validated.supplierId,
        supplierName: supplier.name,
        branchId: validated.branchId,
        branchName: branch.name,
        financialAccountId: validated.financialAccountId,
        financialAccountName: financialAccount.name,
        amount: advanceAmount.toFixed(2),
        paymentMethod: validated.paymentMethod,
        transactionReference: validated.transactionReference ?? null,
        paymentDate: validated.paymentDate,
        journalEntryId: journalEntry.id,
        allocations: [],
      });

      await this.supplierPaymentRepo.save(payment, tx);

      // F. Persist Supplier Advance Aggregate
      const advance = SupplierAdvance.create({
        advanceNumber,
        supplierId: validated.supplierId,
        supplierName: supplier.name,
        branchId: validated.branchId,
        branchName: branch.name,
        paymentId: payment.id,
        initialAmount: advanceAmount.toFixed(2),
        consumedAmount: "0.00",
        remainingAmount: advanceAmount.toFixed(2),
        status: SUPPLIER_ADVANCE_STATUS.ACTIVE,
      });

      await this.supplierAdvanceRepo.save(advance, tx);

      // G. Update Supplier Subledger (Increase advanceBalance)
      await this.supplierRepo.updateBalances(
        validated.supplierId,
        0n,
        advanceAmount.toMinorUnits(),
        tx,
      );

      return SupplierAdvanceDtoSchema.parse(advance.toJSON());
    });
  }
}
