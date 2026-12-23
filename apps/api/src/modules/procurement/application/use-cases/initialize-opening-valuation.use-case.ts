import { type DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { type InventoryValuationRepositoryPort } from "../ports/inventory-valuation-repository.port.js";
import { type BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { type ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { type AccountRepositoryPort } from "../../../finance/application/ports/account.repository.port.js";
import { PostJournalEntryUseCase } from "../../../finance/application/use-cases/post-journal-entry.use-case.js";
import {
  InitializeOpeningValuationInputSchema,
  type InitializeOpeningValuationInput,
  type InventoryValuationDto,
  Money,
} from "@occd/contracts";
import { JOURNAL_SOURCE_MODULES } from "@occd/config";
import { STANDARD_ACCOUNTS } from "../../../finance/domain/standard-accounts.js";
import { Account } from "../../../finance/domain/account.entity.js";
import { InventoryValuation } from "../../domain/inventory-valuation.entity.js";
import {
  BusinessRuleError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export class InitializeOpeningValuationUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly valuationRepo: InventoryValuationRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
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
    input: InitializeOpeningValuationInput,
    userId: string,
  ): Promise<InventoryValuationDto[]> {
    const validated = InitializeOpeningValuationInputSchema.parse(input);

    // 1. Verify Branch exists and is active
    const branch = await this.branchReadPort.getBranchById(validated.branchId);
    if (!branch) {
      throw new NotFoundError(
        `Branch with ID '${validated.branchId}' not found`,
      );
    }
    if (!branch.isActive) {
      throw new BusinessRuleError(`Branch '${branch.name}' is inactive`);
    }

    // 2. Validate Items: duplicate check
    const variantIds = validated.items.map((i) => i.variantId);
    const uniqueVariantIds = new Set(variantIds);
    if (uniqueVariantIds.size !== variantIds.length) {
      throw new BusinessRuleError(
        "Duplicate product variant found in opening valuation manifest.",
      );
    }

    // 3. Verify Product Variants exist in catalog
    const variants = await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(variants.map((v) => [v.variantId, v]));

    for (const item of validated.items) {
      const v = variantMap.get(item.variantId);
      if (!v) {
        throw new NotFoundError(
          `Product variant '${item.variantId}' not found in catalog`,
        );
      }
      if (!v.isActive) {
        throw new BusinessRuleError(`Product variant '${v.sku}' is inactive`);
      }
    }

    // 4. Atomic Execution inside DB Transaction
    return this.db.transaction(async (tx: unknown) => {
      let totalOpeningValue = Money.zero();
      const createdValuations: InventoryValuation[] = [];

      for (const item of validated.items) {
        // Enforce cutover immutability: Cannot re-initialize opening valuation if already exists
        const existing =
          await this.valuationRepo.findByBranchAndVariantForUpdate(
            validated.branchId,
            item.variantId,
            tx,
          );
        if (existing) {
          const v = variantMap.get(item.variantId);
          throw new BusinessRuleError(
            `Inventory valuation already established for variant '${v?.sku ?? item.variantId}' at branch '${branch.name}'. Cannot re-initialize opening valuation.`,
          );
        }

        const avgUnitCost = Money.fromDecimal(item.averageUnitCost);
        const lineTotalCost = avgUnitCost.multiply(item.quantityOnHand);

        const valuation = InventoryValuation.create({
          branchId: validated.branchId,
          variantId: item.variantId,
          quantityOnHand: item.quantityOnHand,
          totalCostValue: lineTotalCost.toFixed(2),
          averageUnitCost: item.averageUnitCost,
        });

        await this.valuationRepo.save(valuation, tx);
        createdValuations.push(valuation);
        totalOpeningValue = totalOpeningValue.add(lineTotalCost);
      }

      // 5. Post General Ledger Journal Entry if total valuation > 0
      // Balanced Double-Entry:
      // Debit 1040 (Merchandise Inventory)
      // Credit 3010 (Opening Balance Equity)
      if (totalOpeningValue.isPositive()) {
        const inventoryAccount = await this.getOrCreateAccount(
          STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
          tx,
        );
        const equityAccount = await this.getOrCreateAccount(
          STANDARD_ACCOUNTS.OPENING_BALANCE_EQUITY.code,
          tx,
        );

        const entryDate = new Date().toISOString().slice(0, 10);
        await this.postJournalEntryUseCase.execute(
          {
            branchId: validated.branchId,
            entryDate,
            sourceModule: JOURNAL_SOURCE_MODULES.INVENTORY,
            sourceReference: `OPENING-VAL-${branch.code}`,
            narration: `Opening inventory valuation cutover for branch ${branch.name}`,
            lines: [
              {
                accountId: inventoryAccount.id,
                debitAmount: totalOpeningValue.toFixed(2),
                creditAmount: "0.00",
                branchId: validated.branchId,
                memo: `Opening merchandise inventory valuation for ${branch.name}`,
              },
              {
                accountId: equityAccount.id,
                debitAmount: "0.00",
                creditAmount: totalOpeningValue.toFixed(2),
                branchId: validated.branchId,
                memo: `Opening balance equity cutover offset for ${branch.name}`,
              },
            ],
          },
          userId,
          tx,
        );
      }

      return createdValuations.map((v) => {
        const variant = variantMap.get(v.variantId);
        return {
          id: v.id,
          branchId: v.branchId,
          branchName: branch.name,
          variantId: v.variantId,
          variantSku: variant?.sku,
          variantName: variant?.variantName,
          quantityOnHand: v.quantityOnHand,
          totalCostValue: v.totalCostValue,
          averageUnitCost: v.averageUnitCost,
          updatedAt: v.updatedAt,
        };
      });
    });
  }
}
