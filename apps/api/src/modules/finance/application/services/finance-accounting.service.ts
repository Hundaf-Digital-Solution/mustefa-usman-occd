import {
  type PaymentMethod,
  JOURNAL_SOURCE_MODULES,
  FINANCIAL_TX_TYPES,
} from "@occd/config";
import { Money, type JournalEntryDto } from "@occd/contracts";
import { STANDARD_ACCOUNTS } from "../../domain/standard-accounts.js";
import { Account } from "../../domain/account.entity.js";
import { FinancialAccount } from "../../domain/financial-account.entity.js";
import { FinancialAccountTransaction } from "../../domain/financial-account-transaction.entity.js";
import { type AccountRepositoryPort } from "../ports/account.repository.port.js";
import { type FinancialAccountRepositoryPort } from "../ports/financial-account.repository.port.js";
import { type InventoryValuationRepositoryPort } from "../../../procurement/application/ports/inventory-valuation-repository.port.js";
import { PostJournalEntryUseCase } from "../use-cases/post-journal-entry.use-case.js";
import { BusinessRuleError } from "../../../../shared/errors/app-error.js";

export interface PostSaleFinancialParams {
  saleId: string;
  saleNumber: string;
  branchId: string;
  customerId: string;
  soldByUserId: string;
  netAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  advanceAppliedAmount?: string;
  channel: string;
  paymentMethod?: PaymentMethod;
  transactionReference?: string;
  financialAccountId?: string;
  entryDate?: Date;
  narration?: string;
  cogsItems?: Array<{ variantId: string; quantity: number }>;
}

export interface PostPaymentFinancialParams {
  paymentId: string;
  paymentNumber: string;
  branchId: string;
  customerId: string;
  receivedByUserId: string;
  totalAmount: string;
  allocatedAmount: string;
  advanceAmount: string;
  paymentMethod: PaymentMethod;
  financialAccountId?: string;
  entryDate?: Date;
  narration?: string;
}

export class FinanceAccountingService {
  constructor(
    private readonly postJournalUseCase: PostJournalEntryUseCase,
    private readonly accountRepo: AccountRepositoryPort,
    private readonly financialAccountRepo: FinancialAccountRepositoryPort,
    private readonly inventoryValuationRepo?: InventoryValuationRepositoryPort,
  ) {}

  async ensureStandardAccountsExist(client?: unknown): Promise<void> {
    for (const def of Object.values(STANDARD_ACCOUNTS)) {
      const existing = await this.accountRepo.findByCode(def.code, client);
      if (!existing) {
        const account = Account.create({
          code: def.code,
          name: def.name,
          category: def.category,
          normalBalance: def.normalBalance,
          description: def.description,
          isActive: true,
        });
        await this.accountRepo.save(account, client);
      }
    }
  }

  async getOrCreateStandardAccount(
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

  async resolveFinancialAccount(
    branchId: string,
    paymentMethod: PaymentMethod,
    preferredAccountId?: string,
    client?: unknown,
  ): Promise<FinancialAccount> {
    if (preferredAccountId) {
      const preferred = await this.financialAccountRepo.findById(
        preferredAccountId,
        client,
      );
      if (preferred) return preferred;
    }

    if (paymentMethod === "CASH") {
      const drawer = await this.financialAccountRepo.findBranchCashDrawer(
        branchId,
        client,
      );
      if (drawer) return drawer;

      // Auto-create default branch cash drawer linked to GL 1010
      const cashGlAccount = await this.getOrCreateStandardAccount(
        STANDARD_ACCOUNTS.CASH_ON_HAND.code,
        client,
      );
      const newDrawer = FinancialAccount.create({
        branchId,
        accountType: "CASH_DRAWER",
        name: "Branch Cash Drawer",
        glAccountId: cashGlAccount.id,
        currentBalance: "0.00",
        isActive: true,
      });
      return this.financialAccountRepo.save(newDrawer, client);
    }

    if (paymentMethod === "BANK_TRANSFER") {
      const listRes = await this.financialAccountRepo.list(
        { branchId, accountType: "BANK_ACCOUNT", isActive: true },
        client,
      );
      if (listRes.accounts.length > 0) return listRes.accounts[0]!;

      // Central or branch bank account fallback
      const bankGlAccount = await this.getOrCreateStandardAccount(
        STANDARD_ACCOUNTS.BANK_CBE.code,
        client,
      );
      const newBank = FinancialAccount.create({
        branchId,
        accountType: "BANK_ACCOUNT",
        name: "Commercial Bank of Ethiopia",
        institutionName: "Commercial Bank of Ethiopia",
        glAccountId: bankGlAccount.id,
        currentBalance: "0.00",
        isActive: true,
      });
      return this.financialAccountRepo.save(newBank, client);
    }

    // Mobile / Digital wallet (TELEBIRR / CBE_BIRR)
    const listRes = await this.financialAccountRepo.list(
      { branchId, accountType: "DIGITAL_WALLET", isActive: true },
      client,
    );
    if (listRes.accounts.length > 0) return listRes.accounts[0]!;

    const walletGlAccount = await this.getOrCreateStandardAccount(
      STANDARD_ACCOUNTS.TELEBIRR.code,
      client,
    );
    const newWallet = FinancialAccount.create({
      branchId,
      accountType: "DIGITAL_WALLET",
      name: "Telebirr Settlement Wallet",
      institutionName: "Ethio Telecom",
      glAccountId: walletGlAccount.id,
      currentBalance: "0.00",
      isActive: true,
    });
    return this.financialAccountRepo.save(newWallet, client);
  }

  async postSaleJournalEntry(
    params: PostSaleFinancialParams,
    client?: unknown,
  ): Promise<{ journalEntry: JournalEntryDto } | null> {
    const net = Money.fromDecimal(params.netAmount);
    if (net.isZero()) {
      return null;
    }

    const paid = Money.fromDecimal(params.paidAmount);
    const advanceApplied = Money.fromDecimal(
      params.advanceAppliedAmount ?? "0.00",
    );

    // Resolve GL accounts
    const revenueAccount = await this.getOrCreateStandardAccount(
      STANDARD_ACCOUNTS.BEVERAGE_REVENUE.code,
      client,
    );
    const arAccount = await this.getOrCreateStandardAccount(
      STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
      client,
    );

    const lines: Array<{
      accountId: string;
      debitAmount: string;
      creditAmount: string;
      branchId?: string | null;
      customerId?: string | null;
      memo?: string | null;
    }> = [];

    // Paid portion: Debit Asset
    let finAccount: FinancialAccount | null = null;
    if (paid.isPositive()) {
      finAccount = await this.resolveFinancialAccount(
        params.branchId,
        params.paymentMethod ?? "CASH",
        params.financialAccountId,
        client,
      );

      lines.push({
        accountId: finAccount.glAccountId,
        debitAmount: paid.toFixed(2),
        creditAmount: "0.00",
        branchId: params.branchId,
        memo: `Immediate collection for sale ${params.saleNumber}`,
      });
    }

    // Applied Customer Advance portion: Debit Customer Advances (2020)
    if (advanceApplied.isPositive()) {
      const advanceAccount = await this.getOrCreateStandardAccount(
        STANDARD_ACCOUNTS.CUSTOMER_ADVANCE.code,
        client,
      );
      lines.push({
        accountId: advanceAccount.id,
        debitAmount: advanceApplied.toFixed(2),
        creditAmount: "0.00",
        branchId: params.branchId,
        customerId: params.customerId,
        memo: `Applied customer advance for sale ${params.saleNumber}`,
      });
    }

    // Remaining Net Outstanding portion: Debit Accounts Receivable (1030)
    const totalCovered = paid.add(advanceApplied);
    const netAr = net.greaterThan(totalCovered)
      ? net.subtract(totalCovered)
      : Money.zero();

    if (netAr.isPositive()) {
      lines.push({
        accountId: arAccount.id,
        debitAmount: netAr.toFixed(2),
        creditAmount: "0.00",
        branchId: params.branchId,
        customerId: params.customerId,
        memo: `Trade debt on credit for sale ${params.saleNumber}`,
      });
    }

    // Revenue portion: Credit Beverage Sales Revenue (4010)
    lines.push({
      accountId: revenueAccount.id,
      debitAmount: "0.00",
      creditAmount: net.toFixed(2),
      branchId: params.branchId,
      memo: `Beverage sales revenue for ${params.saleNumber}`,
    });

    // COGS portion: Debit Cost of Goods Sold (5010) / Credit Merchandise Inventory (1040)
    let totalCogs = Money.zero();
    if (
      this.inventoryValuationRepo &&
      params.cogsItems &&
      params.cogsItems.length > 0
    ) {
      for (const item of params.cogsItems) {
        if (item.quantity <= 0) continue;
        const valuation =
          await this.inventoryValuationRepo.findByBranchAndVariantForUpdate(
            params.branchId,
            item.variantId,
            client,
          );
        if (valuation && valuation.quantityOnHand >= item.quantity) {
          const cogs = valuation.recordIssuance(item.quantity);
          await this.inventoryValuationRepo.save(valuation, client);
          totalCogs = totalCogs.add(cogs);
        }
      }
    }

    if (totalCogs.isPositive()) {
      const cogsAccount = await this.getOrCreateStandardAccount(
        STANDARD_ACCOUNTS.COGS.code,
        client,
      );
      const inventoryAccount = await this.getOrCreateStandardAccount(
        STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
        client,
      );

      lines.push({
        accountId: cogsAccount.id,
        debitAmount: totalCogs.toFixed(2),
        creditAmount: "0.00",
        branchId: params.branchId,
        memo: `COGS recognized for sale ${params.saleNumber}`,
      });

      lines.push({
        accountId: inventoryAccount.id,
        debitAmount: "0.00",
        creditAmount: totalCogs.toFixed(2),
        branchId: params.branchId,
        memo: `Inventory reduction for sale ${params.saleNumber}`,
      });
    }

    const entryDateStr = (params.entryDate ?? new Date())
      .toISOString()
      .slice(0, 10);
    const defaultNarration =
      params.narration ??
      `${params.channel === "VAN_ROUTE" ? "Route" : "Counter"} sale ${params.saleNumber}`;

    // Post to General Ledger
    const journalDto = await this.postJournalUseCase.execute(
      {
        entryDate: entryDateStr,
        branchId: params.branchId,
        sourceModule: JOURNAL_SOURCE_MODULES.SALES,
        sourceReference: params.saleNumber,
        narration: defaultNarration,
        lines,
      },
      params.soldByUserId,
      client,
    );

    // Update Financial Account balance & transaction ledger if paid > 0
    if (paid.isPositive() && finAccount) {
      const currentBal = Money.fromDecimal(finAccount.currentBalance);
      const newBalance = currentBal.add(paid);
      await this.financialAccountRepo.updateBalance(
        finAccount.id,
        newBalance,
        client,
      );

      const finTx = FinancialAccountTransaction.create({
        financialAccountId: finAccount.id,
        journalEntryId: journalDto.id,
        transactionType: FINANCIAL_TX_TYPES.DEPOSIT,
        amount: paid.toFixed(2),
        runningBalance: newBalance.toFixed(2),
        sourceReference: params.saleNumber,
      });
      await this.financialAccountRepo.recordTransaction(finTx, client);
    }

    return { journalEntry: journalDto };
  }

  async postPaymentJournalEntry(
    params: PostPaymentFinancialParams,
    client?: unknown,
  ): Promise<{ journalEntry: JournalEntryDto } | null> {
    const total = Money.fromDecimal(params.totalAmount);
    if (total.isZero()) {
      return null;
    }

    const allocated = Money.fromDecimal(params.allocatedAmount);
    const advance = Money.fromDecimal(params.advanceAmount);

    const finAccount = await this.resolveFinancialAccount(
      params.branchId,
      params.paymentMethod,
      params.financialAccountId,
      client,
    );
    const arAccount = await this.getOrCreateStandardAccount(
      STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
      client,
    );

    const lines: Array<{
      accountId: string;
      debitAmount: string;
      creditAmount: string;
      branchId?: string | null;
      customerId?: string | null;
      memo?: string | null;
    }> = [
      // Total received: Debit Cash/Bank Financial Asset
      {
        accountId: finAccount.glAccountId,
        debitAmount: total.toFixed(2),
        creditAmount: "0.00",
        branchId: params.branchId,
        memo: `Customer payment receipt ${params.paymentNumber}`,
      },
    ];

    // Allocated debt settled: Credit Accounts Receivable
    if (allocated.isPositive()) {
      lines.push({
        accountId: arAccount.id,
        debitAmount: "0.00",
        creditAmount: allocated.toFixed(2),
        branchId: params.branchId,
        customerId: params.customerId,
        memo: `Settlement of receivables for ${params.paymentNumber}`,
      });
    }

    // Excess prepayment: Credit Customer Advance Liability
    if (advance.isPositive()) {
      const advanceAccount = await this.getOrCreateStandardAccount(
        STANDARD_ACCOUNTS.CUSTOMER_ADVANCE.code,
        client,
      );
      lines.push({
        accountId: advanceAccount.id,
        debitAmount: "0.00",
        creditAmount: advance.toFixed(2),
        branchId: params.branchId,
        customerId: params.customerId,
        memo: `Customer prepayment advance liability for ${params.paymentNumber}`,
      });
    }

    const entryDateStr = (params.entryDate ?? new Date())
      .toISOString()
      .slice(0, 10);
    const defaultNarration =
      params.narration ?? `Customer payment receipt ${params.paymentNumber}`;

    // Post to General Ledger
    const journalDto = await this.postJournalUseCase.execute(
      {
        entryDate: entryDateStr,
        branchId: params.branchId,
        sourceModule: JOURNAL_SOURCE_MODULES.PAYMENTS,
        sourceReference: params.paymentNumber,
        narration: defaultNarration,
        lines,
      },
      params.receivedByUserId,
      client,
    );

    // Update Financial Account running balance & transaction ledger
    const currentBal = Money.fromDecimal(finAccount.currentBalance);
    const newBalance = currentBal.add(total);
    await this.financialAccountRepo.updateBalance(
      finAccount.id,
      newBalance,
      client,
    );

    const finTx = FinancialAccountTransaction.create({
      financialAccountId: finAccount.id,
      journalEntryId: journalDto.id,
      transactionType: FINANCIAL_TX_TYPES.DEPOSIT,
      amount: total.toFixed(2),
      runningBalance: newBalance.toFixed(2),
      sourceReference: params.paymentNumber,
    });
    await this.financialAccountRepo.recordTransaction(finTx, client);

    return { journalEntry: journalDto };
  }
}
