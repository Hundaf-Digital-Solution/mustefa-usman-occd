import { CreateRouteSaleInput, SaleDto, SaleItemDto } from "@occd/contracts";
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
import { DrizzleVehicleRepository } from "../../../fleet/infrastructure/drizzle-vehicle.repository.js";
import { DrizzleDriverRepository } from "../../../fleet/infrastructure/drizzle-driver.repository.js";
import { DrizzleVehicleBalanceRepository } from "../../../fleet/infrastructure/drizzle-vehicle-balance.repository.js";
import { DrizzleInventoryMovementRepository } from "../../../inventory/infrastructure/drizzle-inventory-movement.repository.js";
import { DrizzleDailyStockSessionRepository } from "../../../fleet/infrastructure/drizzle-daily-stock-session.repository.js";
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
import { DriverEntity } from "../../../fleet/domain/driver.entity.js";
import { FinanceAccountingService } from "../../../finance/application/services/finance-accounting.service.js";

export class ProcessRouteSaleUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
    private readonly financeAccountingService?: FinanceAccountingService,
  ) {}

  async execute(
    input: CreateRouteSaleInput,
    soldByUserId: string,
    userRole?: string,
    userBranchId?: string,
  ): Promise<SaleDto> {
    const vehicleRepo = new DrizzleVehicleRepository(this.db);
    const driverRepo = new DrizzleDriverRepository(this.db);

    // 1. Idempotency Check: Return immediately if identical request was already completed
    const idempotencyKey = input.idempotencyKey?.trim();
    const requestHash = computeRequestHash(input);
    if (idempotencyKey) {
      const idempotencyRepo = new DrizzleIdempotencyRepository(this.db);
      const existing = await idempotencyRepo.findExisting<SaleDto>(
        "ROUTE_SALE",
        idempotencyKey,
        soldByUserId,
        requestHash,
      );
      if (existing) {
        return existing;
      }
    }

    // 2. Authoritative Driver & Vehicle Resolution
    let driver: DriverEntity | null = null;

    if (userRole === SYSTEM_ROLES.DRIVER) {
      // Driver must be resolved strictly from the authenticated user's authoritative record
      driver = await driverRepo.findByUserId(soldByUserId);
      if (!driver || !driver.isActive) {
        throw new AuthorizationError(
          "Current user is not registered as an active driver. Route sales must be conducted by an active driver.",
        );
      }

      // Reject client attempts to impersonate another driver
      if (input.driverId && input.driverId !== driver.id) {
        throw new AuthorizationError(
          "Driver cannot record route sales on behalf of another driver.",
        );
      }

      // Driver must have an active assigned vehicle
      if (!driver.assignedVehicleId) {
        throw new BusinessRuleError(
          `Driver '${driver.id}' has no assigned vehicle.`,
        );
      }

      // Reject client attempts to substitute another vehicle
      if (input.vehicleId && input.vehicleId !== driver.assignedVehicleId) {
        throw new AuthorizationError(
          "Driver cannot record route sales from a vehicle not assigned to them.",
        );
      }
    } else {
      // BRANCH_ADMIN or SUPER_ADMIN recording on behalf of a driver
      let driverId = input.driverId;
      if (!driverId) {
        const fallbackDriver = await driverRepo.findByUserId(soldByUserId);
        if (fallbackDriver) {
          driverId = fallbackDriver.id;
        } else {
          throw new BusinessRuleError(
            "A valid driver ID must be specified for route sales.",
          );
        }
      }

      driver = await driverRepo.findById(driverId);
      if (!driver || !driver.isActive) {
        throw new NotFoundError(
          `Active driver with ID '${driverId}' not found.`,
        );
      }

      // Branch isolation for Branch Admin
      if (
        userRole === SYSTEM_ROLES.BRANCH_ADMIN &&
        userBranchId &&
        driver.branchId !== userBranchId
      ) {
        throw new AuthorizationError(
          "Cannot process route sale for a driver belonging to another branch.",
        );
      }
    }

    // Resolve vehicle
    let vehicleId = input.vehicleId;
    if (!vehicleId) {
      if (!driver.assignedVehicleId) {
        throw new BusinessRuleError(
          `Driver '${driver.id}' has no assigned vehicle.`,
        );
      }
      vehicleId = driver.assignedVehicleId;
    } else if (
      driver.assignedVehicleId &&
      input.vehicleId !== driver.assignedVehicleId
    ) {
      throw new AuthorizationError(
        `Specified vehicle '${input.vehicleId}' is not assigned to driver '${driver.id}'.`,
      );
    }

    const vehicle = await vehicleRepo.findById(vehicleId);
    if (!vehicle || !vehicle.isActive) {
      throw new NotFoundError(
        `Active vehicle with ID '${vehicleId}' not found.`,
      );
    }

    // Enforce branch consistency between driver and vehicle
    if (vehicle.branchId !== driver.branchId) {
      throw new BusinessRuleError(
        `Vehicle branch does not match driver branch.`,
      );
    }

    // Branch Admin must belong to vehicle's branch
    if (
      userRole === SYSTEM_ROLES.BRANCH_ADMIN &&
      userBranchId &&
      vehicle.branchId !== userBranchId
    ) {
      throw new AuthorizationError(
        "Cannot record route sale for a vehicle belonging to another branch.",
      );
    }

    const branch = await this.branchReadPort.getBranchById(vehicle.branchId);
    if (!branch) {
      throw new NotFoundError(`Branch for vehicle '${vehicle.id}' not found.`);
    }

    // 3. Resolve Product Catalog details and prices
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

    // 4. Price override authorization and preparation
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

    // 5. Atomic Two-Phase Locking Transaction
    const resultDto = await this.db.transaction(async (tx) => {
      const customerRepo = new DrizzleCustomerRepository(tx);
      const saleRepo = new DrizzleSaleRepository(tx);
      const paymentRepo = new DrizzlePaymentRepository(tx);
      const vehicleBalanceRepo = new DrizzleVehicleBalanceRepository(tx);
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

      // Step C: Lock Vehicle Stock Balances
      const balanceMap =
        await vehicleBalanceRepo.findManyByVehicleAndVariantsForUpdate(
          vehicle.id,
          sortedVariantIds,
        );

      // Step D: Validate mobile stock availability
      for (const item of preparedItems) {
        const balance = balanceMap.get(item.variantId);
        const available = balance ? balance.quantityOnHand : 0;
        if (available < item.quantity) {
          const v = variantMap.get(item.variantId)!;
          throw new BusinessRuleError(
            `Insufficient mobile stock on vehicle for variant '${v.sku}' (${v.variantName}). Required: ${item.quantity} units, Available on vehicle: ${available} units.`,
          );
        }
      }

      // Step E: Generate Sale Number (atomic database sequence)
      const saleNumber = await saleRepo.generateNextSaleNumber(branch.code, tx);

      // Step F: Create Sale Domain Entity
      const sale = Sale.create({
        saleNumber,
        branchId: branch.id,
        channel: SALES_CHANNELS.VEHICLE,
        vehicleId: vehicle.id,
        driverId: driver.id,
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

      // Step H: Deduct Vehicle Balances & Save
      for (const item of preparedItems) {
        const balance = balanceMap.get(item.variantId)!;
        balance.applyDelta(-item.quantity);
        await vehicleBalanceRepo.save(balance);

        // Step I: Log inventory movement ledger
        const movement = InventoryMovementEntity.create({
          movementType: STOCK_MOVEMENT_TYPES.SALE_VEHICLE,
          variantId: item.variantId,
          quantityDelta: -item.quantity,
          sourceVehicleId: vehicle.id,
          performedByUserId: soldByUserId,
          referenceType: "SALE",
          referenceId: sale.id,
          notes: `Route sale ${sale.saleNumber} to customer ${customer.name}`,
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
          notes: `Receipt for route sale ${sale.saleNumber}`,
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

      // Step K3: Record sales progress on active Daily Stock Session if present
      try {
        const sessionRepo = new DrizzleDailyStockSessionRepository(tx);
        const activeSession = await sessionRepo.findActiveByVehicleId(
          vehicle.id,
        );
        if (activeSession) {
          const totalSoldUnits = preparedItems.reduce(
            (s, i) => s + i.quantity,
            0,
          );
          const totalSoldCrates = preparedItems.reduce((s, i) => {
            const v = variantMap.get(i.variantId);
            const unitsPerCrate = v?.unitsPerCrate || 24;
            return s + Math.floor(i.quantity / unitsPerCrate);
          }, 0);
          const grossSalesRevenueCents = Math.round(
            parseFloat(sale.netAmount) * 100,
          );
          const immediatePaidCents = Math.round(immediatePaid * 100);

          const isCash = (input.paymentMethod ?? "CASH") === "CASH";
          const isBank = (input.paymentMethod ?? "CASH") === "BANK_TRANSFER";
          const isTelebirr =
            (input.paymentMethod ?? "CASH") === "MOBILE_TRANSFER";

          // Expected empties from RGB bottles sold
          const rgbUnitsSold = preparedItems.reduce((s, i) => {
            const v = variantMap.get(i.variantId);
            return v?.packagingType === "RGB" ? s + i.quantity : s;
          }, 0);

          activeSession.recordSalesProgress({
            soldCrates: totalSoldCrates,
            soldUnits: totalSoldUnits,
            salesAmount: grossSalesRevenueCents,
            expectedEmptiesBottles: rgbUnitsSold,
            cashCollected: isCash ? immediatePaidCents : 0,
            bankCollected: isBank ? immediatePaidCents : 0,
            telebirrCollected: isTelebirr ? immediatePaidCents : 0,
            itemSales: preparedItems.map((i) => ({
              variantId: i.variantId,
              soldUnits: i.quantity,
            })),
          });

          await sessionRepo.save(activeSession);
        }
      } catch (sessionErr) {
        console.warn(
          "Could not record sales progress on daily stock session:",
          sessionErr,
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
        vehicleId: sale.vehicleId,
        driverId: sale.driverId,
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
        vehiclePlateNumber: vehicle.plateNumber,
        vehicleCode: vehicle.code,
        driverName: driver.licenseNumber,
        items: lineItemDtos,
        createdAt: sale.createdAt?.toISOString() ?? new Date().toISOString(),
        updatedAt: sale.updatedAt?.toISOString() ?? new Date().toISOString(),
      };

      // Step M: Persist idempotency record within the atomic transaction
      if (idempotencyKey) {
        await txIdempotencyRepo.saveCompleted({
          operationType: "ROUTE_SALE",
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
