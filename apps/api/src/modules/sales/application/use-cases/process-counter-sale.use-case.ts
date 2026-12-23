import { CreateCounterSaleInput, SaleDto, SaleItemDto } from "@occd/contracts";
import {
  STOCK_MOVEMENT_TYPES,
  SALES_CHANNELS,
  SYSTEM_ROLES,
  type PaymentMethod,
} from "@occd/config";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { DrizzleCustomerRepository } from "../../infrastructure/drizzle-customer.repository.js";
import { DrizzleSaleRepository } from "../../infrastructure/drizzle-sale.repository.js";
import { DrizzlePaymentRepository } from "../../infrastructure/drizzle-payment.repository.js";
import { DrizzleCustomerAdvanceRepository } from "../../infrastructure/drizzle-customer-advance.repository.js";
import { DrizzleWarehouseBalanceRepository } from "../../../inventory/infrastructure/drizzle-warehouse-balance.repository.js";
import { DrizzleInventoryMovementRepository } from "../../../inventory/infrastructure/drizzle-inventory-movement.repository.js";
import {
  DrizzleIdempotencyRepository,
  computeRequestHash,
} from "../../infrastructure/drizzle-idempotency.repository.js";
import { Sale } from "../../domain/sale.entity.js";
import { Payment } from "../../domain/payment.entity.js";
import { InventoryMovementEntity } from "../../../inventory/domain/inventory-movement.entity.js";
import {
  NotFoundError,
  BusinessRuleError,
  AuthorizationError,
} from "../../../../shared/errors/app-error.js";
import { FinanceAccountingService } from "../../../finance/application/services/finance-accounting.service.js";

export class ProcessCounterSaleUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
    private readonly financeAccountingService?: FinanceAccountingService,
  ) {}

  async execute(
    input: CreateCounterSaleInput,
    soldByUserId: string,
    operatorBranchId?: string,
    userRole?: string,
  ): Promise<SaleDto> {
    const branchId = input.branchId || operatorBranchId;
    if (!branchId) {
      throw new BusinessRuleError(
        "Branch ID must be specified for counter sales.",
      );
    }

    const branch = await this.branchReadPort.getBranchById(branchId);
    if (!branch) {
      throw new NotFoundError(`Branch with ID '${branchId}' not found.`);
    }

    // 1. Idempotency Check: Fast return if identical request already completed
    const idempotencyKey = input.idempotencyKey?.trim();
    const requestHash = computeRequestHash(input);
    if (idempotencyKey) {
      const idempotencyRepo = new DrizzleIdempotencyRepository(this.db);
      const existing = await idempotencyRepo.findExisting<SaleDto>(
        "COUNTER_SALE",
        idempotencyKey,
        soldByUserId,
        requestHash,
      );
      if (existing) {
        return existing;
      }
    }

    // 2. Resolve Product Catalog details and prices
    const variantIds = [...new Set(input.items.map((i) => i.variantId))];
    const catalogVariants =
      await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(catalogVariants.map((v) => [v.variantId, v]));

    for (const vId of variantIds) {
      if (!variantMap.has(vId)) {
        throw new NotFoundError(
          `Product variant '${vId}' not found in catalog.`,
        );
      }
    }

    // 3. Price override authorization and preparation
    const preparedItems = input.items.map((item) => {
      const v = variantMap.get(item.variantId)!;
      let unitPrice = v.unitPrice;

      if (item.unitPrice !== undefined && item.unitPrice.trim() !== "") {
        if (item.unitPrice !== v.unitPrice) {
          if (
            userRole !== SYSTEM_ROLES.SUPER_ADMIN &&
            userRole !== SYSTEM_ROLES.BRANCH_ADMIN
          ) {
            throw new AuthorizationError(
              `Unauthorized price override for variant '${v.sku}'. Drivers and unauthorized staff cannot override catalog prices.`,
            );
          }
          const overrideNum = parseFloat(item.unitPrice);
          if (isNaN(overrideNum) || overrideNum <= 0) {
            throw new BusinessRuleError(
              "Unit price override must be greater than zero.",
            );
          }
          unitPrice = item.unitPrice;
        }
      }

      return {
        variantId: item.variantId,
        quantity: item.quantity,
        unitPrice,
      };
    });

    // 4. Atomic Two-Phase Locking Transaction
    const resultDto = await this.db.transaction(async (tx) => {
      const customerRepo = new DrizzleCustomerRepository(tx);
      const saleRepo = new DrizzleSaleRepository(tx);
      const paymentRepo = new DrizzlePaymentRepository(tx);
      const warehouseBalanceRepo = new DrizzleWarehouseBalanceRepository(tx);
      const inventoryMovementRepo = new DrizzleInventoryMovementRepository(tx);
      const txIdempotencyRepo = new DrizzleIdempotencyRepository(tx);

      // Step A: Lock Customer Record
      const customer = await customerRepo.findByIdForUpdate(
        input.customerId,
        tx,
      );
      if (!customer || !customer.isActive) {
        throw new NotFoundError(
          `Active customer with ID '${input.customerId}' not found.`,
        );
      }

      // Enforce Customer Branch Isolation
      if (customer.branchId !== branch.id) {
        throw new BusinessRuleError(
          "Customer does not belong to the transaction branch.",
        );
      }

      // Step B: Sort variant IDs lexicographically to prevent deadlocks
      const sortedVariantIds = [...variantIds].sort();

      // Step C: Lock Warehouse Stock Balances
      const balanceMap =
        await warehouseBalanceRepo.findManyByBranchAndVariantsForUpdate(
          branch.id,
          sortedVariantIds,
        );

      // Step D: Validate warehouse stock availability
      for (const item of preparedItems) {
        const balance = balanceMap.get(item.variantId);
        const available = balance ? balance.quantityOnHand : 0;
        if (available < item.quantity) {
          const v = variantMap.get(item.variantId)!;
          throw new BusinessRuleError(
            `Insufficient warehouse stock at depot for variant '${v.sku}' (${v.variantName}). Required: ${item.quantity} units, Available in warehouse: ${available} units.`,
          );
        }
      }

      // Step E: Generate Sale Number (atomic database sequence)
      const saleNumber = await saleRepo.generateNextSaleNumber(branch.code, tx);

      // Step F: Create Sale Domain Entity
      const sale = Sale.create({
        saleNumber,
        branchId: branch.id,
        channel: SALES_CHANNELS.BRANCH_COUNTER,
        vehicleId: null,
        driverId: null,
        soldByUserId,
        customerId: customer.id,
        discountAmount: input.discountAmount ?? "0.00",
        paidAmount: input.paidAmount ?? "0.00",
        notes: input.notes ?? null,
        items: preparedItems,
      });

      // Step G: Check and apply Customer Advance, then apply Customer Credit for net debt
      const outstanding = parseFloat(sale.outstandingAmount);
      let advanceApplied = 0;
      let netDebt = outstanding;

      const shouldApplyAdvance = input.applyAdvance !== false;
      const advanceDeductions: Array<{ advanceId: string; amount: number }> =
        [];
      const advanceRepo = new DrizzleCustomerAdvanceRepository(tx);

      if (shouldApplyAdvance && outstanding > 0.001) {
        const availableAdvance = parseFloat(customer.advanceBalance ?? "0.00");
        let needed = Math.min(outstanding, availableAdvance);

        if (needed > 0.001) {
          const activeAdvances =
            await advanceRepo.findActiveByCustomerIdForUpdate(customer.id, tx);

          for (const adv of activeAdvances) {
            if (needed <= 0.001) break;
            const rem = parseFloat(adv.remainingAmount);
            const toDeduct = Math.min(rem, needed);
            if (toDeduct > 0.001) {
              advanceDeductions.push({ advanceId: adv.id, amount: toDeduct });
              advanceApplied += toDeduct;
              needed -= toDeduct;
            }
          }

          if (advanceApplied > 0.001) {
            customer.applyAdvance(advanceApplied);
            sale.recordPayment(advanceApplied);
            netDebt = Math.max(0, outstanding - advanceApplied);
          }
        }
      }

      if (netDebt > 0.001) {
        if (!customer.canExtendCredit(netDebt)) {
          const currentBal = parseFloat(customer.currentCreditBalance);
          const limit = parseFloat(customer.creditLimit);
          throw new BusinessRuleError(
            `Customer credit limit exceeded. Current debt: ${currentBal.toFixed(2)} ETB, Additional debt: ${netDebt.toFixed(2)} ETB, Credit limit: ${limit.toFixed(2)} ETB.`,
          );
        }
        customer.increaseCredit(netDebt);
      }
      await customerRepo.save(customer, tx);

      // Step H: Deduct Warehouse Balances & Save
      for (const item of preparedItems) {
        const balance = balanceMap.get(item.variantId)!;
        balance.applyDelta(-item.quantity);
        await warehouseBalanceRepo.save(balance);

        // Step I: Log inventory movement ledger
        const movement = InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.SALE_COUNTER,
          variantId: item.variantId,
          quantityDelta: -item.quantity,
          sourceBranchId: branch.id,
          performedByUserId: soldByUserId,
          referenceType: "SALE",
          referenceId: sale.id,
          notes: `Counter cash/credit sale ${sale.saleNumber} to customer ${customer.name}`,
        });
        await inventoryMovementRepo.save(movement);
      }

      // Step J: Save Sale Header and Lines (must occur before advance application FKs)
      await saleRepo.save(sale, tx);

      // Step J2: Persist advance drawdowns now that sale exists in database
      for (const ded of advanceDeductions) {
        await advanceRepo.applyAdvance(
          ded.advanceId,
          ded.amount.toFixed(2),
          tx,
        );
        await advanceRepo.recordApplication(
          {
            advanceId: ded.advanceId,
            saleId: sale.id,
            appliedAmount: ded.amount.toFixed(2),
            appliedByUserId: soldByUserId,
          },
          tx,
        );
      }

      // Step K: Record Payment Receipt if paidAmount > 0
      const immediatePaid = parseFloat(input.paidAmount ?? "0.00");
      let resolvedPaymentMethod =
        (input.paymentMethod as PaymentMethod) ?? "CASH";
      if (immediatePaid > 0.001) {
        if (resolvedPaymentMethod === "CREDIT") {
          resolvedPaymentMethod = "CASH";
        }
        const paymentNumber = await paymentRepo.generateNextPaymentNumber(
          branch.code,
          tx,
        );
        const payment = Payment.create({
          paymentNumber,
          saleId: sale.id,
          customerId: customer.id,
          branchId: branch.id,
          receivedByUserId: soldByUserId,
          amount: input.paidAmount ?? "0.00",
          paymentMethod: resolvedPaymentMethod,
          transactionReference: input.transactionReference ?? null,
          notes: `Receipt for counter sale ${sale.saleNumber}`,
        });
        await paymentRepo.save(payment, tx);
      }

      // Step K2: Post to General Ledger synchronously if finance service configured
      if (this.financeAccountingService) {
        await this.financeAccountingService.postSaleJournalEntry(
          {
            saleId: sale.id,
            saleNumber: sale.saleNumber,
            branchId: branch.id,
            customerId: customer.id,
            soldByUserId,
            netAmount: sale.netAmount,
            paidAmount: input.paidAmount ?? "0.00",
            outstandingAmount: sale.outstandingAmount,
            advanceAppliedAmount: advanceApplied.toFixed(2),
            channel: sale.channel,
            paymentMethod: resolvedPaymentMethod,
            transactionReference: input.transactionReference ?? undefined,
            cogsItems: preparedItems.map((i) => ({
              variantId: i.variantId,
              quantity: i.quantity,
            })),
          },
          tx,
        );
      }

      // Step L: Enrich response DTO
      const lineItemDtos: SaleItemDto[] = sale.lineItems.map((item) => {
        const v = variantMap.get(item.variantId);
        const unitsPerCrate = v?.unitsPerCrate || 1;
        const crates = Math.floor(item.quantity / unitsPerCrate);
        const loose = item.quantity % unitsPerCrate;
        const formatted =
          loose === 0 ? `${crates} crt` : `${crates} crt + ${loose} btl`;

        return {
          id: item.id,
          saleId: item.saleId,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
          sku: v?.sku,
          variantName: v?.variantName,
          productName: v?.productName,
          sizeVolume: v?.sizeVolume,
          packagingType: v?.packagingType,
          unitsPerCrate,
          crateQuantityFormatted: formatted,
          createdAt: item.createdAt?.toISOString() ?? new Date().toISOString(),
        };
      });

      const responseDto: SaleDto = {
        id: sale.id,
        saleNumber: sale.saleNumber,
        branchId: sale.branchId,
        channel: sale.channel,
        vehicleId: null,
        driverId: null,
        soldByUserId: sale.soldByUserId,
        customerId: sale.customerId,
        totalAmount: sale.totalAmount,
        discountAmount: sale.discountAmount,
        netAmount: sale.netAmount,
        paidAmount: sale.paidAmount,
        outstandingAmount: sale.outstandingAmount,
        advanceAppliedAmount: advanceApplied.toFixed(2),
        paymentStatus: sale.paymentStatus,
        notes: sale.notes,
        customerName: customer.name,
        customerPhone: customer.phone,
        customerBusinessName: customer.businessName,
        branchName: branch.name,
        branchCode: branch.code,
        vehiclePlateNumber: null,
        vehicleCode: null,
        driverName: null,
        items: lineItemDtos,
        createdAt: sale.createdAt?.toISOString() ?? new Date().toISOString(),
        updatedAt: sale.updatedAt?.toISOString() ?? new Date().toISOString(),
      };

      // Step M: Persist idempotency record within the atomic transaction
      if (idempotencyKey) {
        await txIdempotencyRepo.saveCompleted({
          operationType: "COUNTER_SALE",
          idempotencyKey,
          userId: soldByUserId,
          branchId: branch.id,
          requestHash,
          responseCode: 201,
          responseData: responseDto,
          resourceId: sale.id,
        });
      }

      return responseDto;
    });

    return resultDto;
  }
}
