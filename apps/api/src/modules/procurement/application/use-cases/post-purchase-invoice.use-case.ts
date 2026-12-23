import {
  type CreatePurchaseInvoiceInput,
  type PurchaseInvoiceDto,
  CreatePurchaseInvoiceInputSchema,
  PurchaseInvoiceDtoSchema,
  Money,
} from "@occd/contracts";
import { JOURNAL_SOURCE_MODULES, PURCHASE_INVOICE_STATUS } from "@occd/config";
import { type PurchaseInvoiceRepositoryPort } from "../ports/purchase-invoice-repository.port.js";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";
import { type GoodsReceiptRepositoryPort } from "../ports/goods-receipt-repository.port.js";
import { type InventoryValuationRepositoryPort } from "../ports/inventory-valuation-repository.port.js";
import { type BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { type ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { type PostJournalEntryUseCase } from "../../../finance/application/use-cases/post-journal-entry.use-case.js";
import { type AccountRepositoryPort } from "../../../finance/application/ports/account.repository.port.js";
import { STANDARD_ACCOUNTS } from "../../../finance/domain/standard-accounts.js";
import { Account } from "../../../finance/domain/account.entity.js";
import { LandedCostAllocationService } from "../../domain/landed-cost-allocation.service.js";
import { PurchaseInvoice } from "../../domain/purchase-invoice.entity.js";
import { InventoryValuation } from "../../domain/inventory-valuation.entity.js";
import { type PurchaseInvoiceItemProps } from "../../domain/purchase-invoice.types.js";
import { type DatabaseInstance } from "../../../../infrastructure/database/client.js";
import {
  BusinessRuleError,
  NotFoundError,
} from "../../../../shared/errors/app-error.js";

export class PostPurchaseInvoiceUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly purchaseInvoiceRepo: PurchaseInvoiceRepositoryPort,
    private readonly supplierRepo: SupplierRepositoryPort,
    private readonly goodsReceiptRepo: GoodsReceiptRepositoryPort,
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
    input: CreatePurchaseInvoiceInput,
    userId: string,
  ): Promise<PurchaseInvoiceDto> {
    const validated = CreatePurchaseInvoiceInputSchema.parse(input);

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

    // 3. Verify Supplier Invoice uniqueness
    const existingInv =
      await this.purchaseInvoiceRepo.findBySupplierInvoiceNumber(
        validated.supplierId,
        validated.supplierInvoiceNumber,
      );
    if (existingInv) {
      throw new BusinessRuleError(
        `Invoice '${validated.supplierInvoiceNumber}' from supplier '${supplier.name}' has already been processed`,
      );
    }

    // 4. Verify GRN if provided
    let grnNumber: string | undefined;
    if (validated.goodsReceiptId) {
      const grn = await this.goodsReceiptRepo.findById(
        validated.goodsReceiptId,
      );
      if (!grn) {
        throw new NotFoundError(
          `Goods receipt with ID '${validated.goodsReceiptId}' not found`,
        );
      }
      if (grn.branchId !== validated.branchId) {
        throw new BusinessRuleError(
          "Goods receipt branch does not match invoice branch",
        );
      }
      if (grn.supplierId !== validated.supplierId) {
        throw new BusinessRuleError(
          "Goods receipt supplier does not match invoice supplier",
        );
      }

      const existingGrnInv =
        await this.purchaseInvoiceRepo.findByGoodsReceiptId(
          validated.goodsReceiptId,
        );
      if (existingGrnInv) {
        throw new BusinessRuleError(
          `Goods receipt '${grn.grnNumber}' has already been billed`,
        );
      }
      grnNumber = grn.grnNumber;
    }

    // 5. Verify Product Variants
    const variantIds = validated.items.map((i) => i.variantId);
    const variants = await this.productReadPort.getVariantsByIds(variantIds);
    if (variants.length !== variantIds.length) {
      const found = new Set(variants.map((v) => v.variantId));
      const missing = variantIds.filter((id) => !found.has(id));
      throw new NotFoundError(
        `Product variant(s) not found: ${missing.join(", ")}`,
      );
    }
    const variantMap = new Map(variants.map((v) => [v.variantId, v]));

    // 6. Calculate Line Totals & Allocate Freight Pennies
    const freightMoney = Money.fromDecimal(validated.freightAmount ?? "0.00");
    const landedCostInputs = validated.items.map((i) => ({
      variantId: i.variantId,
      quantity: i.quantity,
      unitCost: Money.fromDecimal(i.unitCost),
    }));

    const allocationResult = LandedCostAllocationService.allocate(
      landedCostInputs,
      freightMoney,
      "VALUE",
    );

    const invoiceItems: PurchaseInvoiceItemProps[] = allocationResult.items.map(
      (item) => {
        const v = variantMap.get(item.variantId)!;
        return {
          id: crypto.randomUUID(),
          purchaseInvoiceId: "",
          variantId: item.variantId,
          variantSku: v.sku,
          variantName: v.variantName,
          quantity: item.quantity,
          unitCost: item.baseUnitCost,
          allocatedFreight: item.allocatedFreight,
          landedUnitCost: item.landedUnitCost,
          lineTotal: item.lineTotal,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
    );

    const calculatedSubtotal = Money.fromDecimal(
      allocationResult.subtotalAmount,
    );
    const totalAmount = Money.fromDecimal(allocationResult.totalAmount);
    const invoiceNumber = await this.purchaseInvoiceRepo.generateInvoiceNumber(
      branch.code,
    );

    // 7. Atomic Execution inside DB Transaction
    return this.db.transaction(async (tx) => {
      // A. Resolve GL Accounts
      const inventoryAccount = await this.getOrCreateAccount(
        STANDARD_ACCOUNTS.MERCHANDISE_INVENTORY.code,
        tx,
      );
      const apAccount = await this.getOrCreateAccount(
        STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
        tx,
      );

      // B. Post GL Journal Entry
      // Authoritative Double-Entry:
      // Debit 1040 (Merchandise Inventory) with landed cost total
      // Credit 2010 (Accounts Payable) with invoice total
      const journalEntry = await this.postJournalEntryUseCase.execute(
        {
          branchId: validated.branchId,
          entryDate: validated.invoiceDate,
          sourceModule: JOURNAL_SOURCE_MODULES.PROCUREMENT,
          sourceReference: invoiceNumber,
          narration: `Purchase Invoice ${invoiceNumber} from ${supplier.name} (Supplier Inv: ${validated.supplierInvoiceNumber})`,
          lines: [
            {
              accountId: inventoryAccount.id,
              debitAmount: totalAmount.toFixed(2),
              creditAmount: "0.00",
              memo: `Capitalize beverage inventory with landed costs (${invoiceNumber})`,
            },
            {
              accountId: apAccount.id,
              debitAmount: "0.00",
              creditAmount: totalAmount.toFixed(2),
              memo: `Trade payable to ${supplier.name} for invoice ${invoiceNumber}`,
            },
          ],
        },
        userId,
        tx,
      );

      // C. Capitalize Inventory Valuation (AVCO update per variant)
      for (const line of invoiceItems) {
        let valuation =
          await this.valuationRepo.findByBranchAndVariantForUpdate(
            validated.branchId,
            line.variantId,
            tx,
          );

        if (!valuation) {
          valuation = InventoryValuation.create({
            branchId: validated.branchId,
            variantId: line.variantId,
            quantityOnHand: 0,
            totalCostValue: "0.00",
            averageUnitCost: "0.0000",
          });
        }

        const landedLineCostMoney = Money.fromDecimal(line.lineTotal);
        valuation.recordIntake(line.quantity, landedLineCostMoney);
        await this.valuationRepo.save(valuation, tx);
      }

      // D. Update Supplier Subledger Balance (Add to currentPayableBalance)
      await this.supplierRepo.updateBalances(
        validated.supplierId,
        totalAmount.toMinorUnits(),
        0n,
        tx,
      );

      // E. Persist Purchase Invoice Record
      const invoice = PurchaseInvoice.create({
        invoiceNumber,
        supplierInvoiceNumber: validated.supplierInvoiceNumber,
        supplierId: validated.supplierId,
        supplierName: supplier.name,
        branchId: validated.branchId,
        branchName: branch.name,
        branchCode: branch.code,
        goodsReceiptId: validated.goodsReceiptId ?? null,
        grnNumber,
        invoiceDate: validated.invoiceDate,
        dueDate: validated.dueDate,
        subtotalAmount: calculatedSubtotal.toFixed(2),
        freightAmount: freightMoney.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        paidAmount: "0.00",
        outstandingAmount: totalAmount.toFixed(2),
        paymentStatus: PURCHASE_INVOICE_STATUS.UNPAID,
        journalEntryId: journalEntry.id,
        items: invoiceItems,
      });

      await this.purchaseInvoiceRepo.save(invoice, tx);

      return PurchaseInvoiceDtoSchema.parse(invoice.toJSON());
    });
  }
}
