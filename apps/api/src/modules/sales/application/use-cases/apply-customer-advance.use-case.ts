import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { DrizzleCustomerRepository } from "../../infrastructure/drizzle-customer.repository.js";
import { DrizzleSaleRepository } from "../../infrastructure/drizzle-sale.repository.js";
import { DrizzleCustomerAdvanceRepository } from "../../infrastructure/drizzle-customer-advance.repository.js";
import { PostJournalEntryUseCase } from "../../../finance/application/use-cases/post-journal-entry.use-case.js";
import { type AccountRepositoryPort } from "../../../finance/application/ports/account.repository.port.js";
import { STANDARD_ACCOUNTS } from "../../../finance/domain/standard-accounts.js";
import { Account } from "../../../finance/domain/account.entity.js";
import { Money } from "@occd/contracts";
import {
  NotFoundError,
  BusinessRuleError,
  AuthorizationError,
} from "../../../../shared/errors/app-error.js";
import { JOURNAL_SOURCE_MODULES, SYSTEM_ROLES } from "@occd/config";

export interface ApplyCustomerAdvanceInput {
  saleId: string;
  amount?: string;
}

export class ApplyCustomerAdvanceUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly postJournalEntryUseCase?: PostJournalEntryUseCase,
    private readonly accountRepo?: AccountRepositoryPort,
  ) {}

  private async getOrCreateAccount(
    code: string,
    client?: unknown,
  ): Promise<Account> {
    if (!this.accountRepo) {
      throw new Error("Account repository required for GL posting.");
    }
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
    input: ApplyCustomerAdvanceInput,
    appliedByUserId: string,
    operatorBranchId?: string,
    userRole?: string,
  ): Promise<{
    appliedAmount: string;
    remainingOutstanding: string;
    remainingAdvance: string;
  }> {
    return this.db.transaction(async (tx) => {
      const saleRepo = new DrizzleSaleRepository(tx);
      const customerRepo = new DrizzleCustomerRepository(tx);
      const advanceRepo = new DrizzleCustomerAdvanceRepository(tx);

      // 1. Lock Sale
      const sale = await saleRepo.findByIdForUpdate(input.saleId, tx);
      if (!sale) {
        throw new NotFoundError(`Sale with ID '${input.saleId}' not found.`);
      }

      if (
        userRole === SYSTEM_ROLES.BRANCH_ADMIN &&
        operatorBranchId &&
        sale.branchId !== operatorBranchId
      ) {
        throw new AuthorizationError(
          "Cannot apply advance to a sale belonging to another branch.",
        );
      }

      const outstanding = parseFloat(sale.outstandingAmount);
      if (outstanding <= 0.001) {
        throw new BusinessRuleError(
          `Sale '${sale.saleNumber}' is already fully settled.`,
        );
      }

      // 2. Lock Customer
      const customer = await customerRepo.findByIdForUpdate(
        sale.customerId,
        tx,
      );
      if (!customer) {
        throw new NotFoundError(`Customer '${sale.customerId}' not found.`);
      }

      // 3. Lock Active Customer Advances (FIFO)
      const activeAdvances = await advanceRepo.findActiveByCustomerIdForUpdate(
        customer.id,
        tx,
      );
      if (activeAdvances.length === 0) {
        throw new BusinessRuleError(
          `Customer '${customer.name}' has no available advance balance.`,
        );
      }

      const totalAvail = activeAdvances.reduce(
        (sum, a) => sum.add(Money.fromDecimal(a.remainingAmount)),
        Money.zero(),
      );

      let targetAmount: number;
      if (input.amount) {
        const parsed = parseFloat(input.amount);
        if (isNaN(parsed) || parsed <= 0) {
          throw new BusinessRuleError(
            "Applied amount must be strictly greater than zero.",
          );
        }
        if (parsed > outstanding + 0.001) {
          throw new BusinessRuleError(
            `Requested amount (${parsed.toFixed(2)} ETB) exceeds sale outstanding balance (${outstanding.toFixed(2)} ETB).`,
          );
        }
        if (parsed > parseFloat(totalAvail.toFixed(2)) + 0.001) {
          throw new BusinessRuleError(
            `Requested amount (${parsed.toFixed(2)} ETB) exceeds customer available advance (${totalAvail.toFixed(2)} ETB).`,
          );
        }
        targetAmount = parsed;
      } else {
        targetAmount = Math.min(outstanding, parseFloat(totalAvail.toFixed(2)));
      }

      // 4. Consume Advance Tranches (FIFO)
      let needed = targetAmount;
      let actuallyApplied = 0;

      for (const adv of activeAdvances) {
        if (needed <= 0.001) break;
        const rem = parseFloat(adv.remainingAmount);
        const toDeduct = Math.min(rem, needed);
        if (toDeduct > 0.001) {
          await advanceRepo.applyAdvance(adv.id, toDeduct.toFixed(2), tx);
          await advanceRepo.recordApplication(
            {
              advanceId: adv.id,
              saleId: sale.id,
              appliedAmount: toDeduct.toFixed(2),
              appliedByUserId,
            },
            tx,
          );
          actuallyApplied += toDeduct;
          needed -= toDeduct;
        }
      }

      // 5. Update Customer & Sale State
      customer.applyAdvance(actuallyApplied);
      customer.decreaseCredit(actuallyApplied);
      await customerRepo.save(customer, tx);

      sale.recordPayment(actuallyApplied);
      await saleRepo.save(sale, tx);

      // 6. Post GL Journal: Debit 2020 Customer Advances, Credit 1030 Accounts Receivable
      if (this.postJournalEntryUseCase && this.accountRepo) {
        const advanceAccount = await this.getOrCreateAccount(
          STANDARD_ACCOUNTS.CUSTOMER_ADVANCE.code,
          tx,
        );
        const arAccount = await this.getOrCreateAccount(
          STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
          tx,
        );

        const curDateStr = new Date().toISOString().slice(0, 10);
        await this.postJournalEntryUseCase.execute(
          {
            entryDate: curDateStr,
            branchId: sale.branchId,
            sourceModule: JOURNAL_SOURCE_MODULES.SALES,
            sourceReference: `ADV-APP-${sale.saleNumber}`,
            narration: `Applied customer advance against sale ${sale.saleNumber}`,
            lines: [
              {
                accountId: advanceAccount.id,
                debitAmount: actuallyApplied.toFixed(2),
                creditAmount: "0.00",
                branchId: sale.branchId,
                customerId: customer.id,
                memo: `Settlement via advance drawdown for ${sale.saleNumber}`,
              },
              {
                accountId: arAccount.id,
                debitAmount: "0.00",
                creditAmount: actuallyApplied.toFixed(2),
                branchId: sale.branchId,
                customerId: customer.id,
                memo: `Settlement via advance drawdown for ${sale.saleNumber}`,
              },
            ],
          },
          appliedByUserId,
          tx,
        );
      }

      return {
        appliedAmount: actuallyApplied.toFixed(2),
        remainingOutstanding: sale.outstandingAmount,
        remainingAdvance: customer.advanceBalance,
      };
    });
  }
}
