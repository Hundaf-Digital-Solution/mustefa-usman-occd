import { CreatePaymentInput, PaymentDto } from "@occd/contracts";
import { type PaymentMethod } from "@occd/config";
import { DatabaseInstance } from "../../../../infrastructure/database/client.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { DrizzleCustomerRepository } from "../../infrastructure/drizzle-customer.repository.js";
import { DrizzleSaleRepository } from "../../infrastructure/drizzle-sale.repository.js";
import { DrizzlePaymentRepository } from "../../infrastructure/drizzle-payment.repository.js";
import { DrizzleCustomerAdvanceRepository } from "../../infrastructure/drizzle-customer-advance.repository.js";
import {
  DrizzleIdempotencyRepository,
  computeRequestHash,
} from "../../infrastructure/drizzle-idempotency.repository.js";
import { Payment } from "../../domain/payment.entity.js";
import { Sale } from "../../domain/sale.entity.js";
import {
  NotFoundError,
  BusinessRuleError,
  AuthorizationError,
} from "../../../../shared/errors/app-error.js";
import { Money } from "@occd/contracts";
import { PaymentAllocationEngine } from "../../../finance/domain/payment-allocation-engine.js";
import { type PaymentAllocationRepositoryPort } from "../../../finance/application/ports/payment-allocation.repository.port.js";
import { DrizzlePaymentAllocationRepository } from "../../../finance/infrastructure/drizzle-payment-allocation.repository.js";
import { FinanceAccountingService } from "../../../finance/application/services/finance-accounting.service.js";

export class RecordPaymentUseCase {
  constructor(
    private readonly db: DatabaseInstance,
    private readonly branchReadPort: BranchReadPort,
    private readonly financeAccountingService?: FinanceAccountingService,
    private readonly paymentAllocationRepo?: PaymentAllocationRepositoryPort,
  ) {}

  async execute(
    input: CreatePaymentInput,
    receivedByUserId: string,
    defaultBranchId?: string,
    operatorBranchId?: string,
    isSuperAdmin: boolean = false,
  ): Promise<PaymentDto> {
    const paymentAmount = parseFloat(input.amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      throw new BusinessRuleError("Payment amount must be greater than zero.");
    }

    // 1. Idempotency Check: Fast return if already processed
    const idempotencyKey = input.idempotencyKey?.trim();
    const requestHash = computeRequestHash(input);
    if (idempotencyKey) {
      const idempotencyRepo = new DrizzleIdempotencyRepository(this.db);
      const existing = await idempotencyRepo.findExisting<PaymentDto>(
        "PAYMENT",
        idempotencyKey,
        receivedByUserId,
        requestHash,
      );
      if (existing) {
        return existing;
      }
    }

    const responseDto = await this.db.transaction(async (tx) => {
      const customerRepo = new DrizzleCustomerRepository(tx);
      const saleRepo = new DrizzleSaleRepository(tx);
      const paymentRepo = new DrizzlePaymentRepository(tx);
      const txIdempotencyRepo = new DrizzleIdempotencyRepository(tx);

      // Lock Order Rule:
      // 1. Sale Row (if saleId specified)
      // 2. Customer Row
      let sale: Sale | null = null;
      let saleNumber: string | null = null;
      let allocatedAmount = "0.00";
      let advanceAmount = "0.00";
      const allocationsToPersist: Array<{
        saleId: string;
        allocatedAmount: string;
      }> = [];

      if (input.saleId) {
        sale = await saleRepo.findByIdForUpdate(input.saleId, tx);
        if (!sale) {
          throw new NotFoundError(`Sale with ID '${input.saleId}' not found.`);
        }
        if (sale.customerId !== input.customerId) {
          throw new BusinessRuleError(
            "Sale does not belong to the specified customer.",
          );
        }
        if (sale.paymentStatus === "PAID") {
          throw new BusinessRuleError("Sale is already fully paid.");
        }
        const outstanding = parseFloat(sale.outstandingAmount);
        if (paymentAmount > outstanding + 0.001) {
          throw new BusinessRuleError(
            `Payment amount (${paymentAmount.toFixed(2)} ETB) exceeds sale outstanding balance (${outstanding.toFixed(2)} ETB).`,
          );
        }
        saleNumber = sale.saleNumber;
        sale.recordPayment(paymentAmount);
        await saleRepo.save(sale, tx);
        allocatedAmount = paymentAmount.toFixed(2);
        allocationsToPersist.push({
          saleId: sale.id,
          allocatedAmount: paymentAmount.toFixed(2),
        });
      }

      // Step 2: Lock Customer Record
      const customer = await customerRepo.findByIdForUpdate(
        input.customerId,
        tx,
      );
      if (!customer) {
        throw new NotFoundError(
          `Customer with ID '${input.customerId}' not found.`,
        );
      }

      // Step 3: Enforce Branch Isolation
      const branchId = customer.branchId || defaultBranchId;
      if (!branchId) {
        throw new BusinessRuleError(
          "Branch ID is required for payment processing.",
        );
      }

      if (
        !isSuperAdmin &&
        operatorBranchId &&
        customer.branchId !== operatorBranchId
      ) {
        throw new AuthorizationError(
          "Cannot record payment for a customer belonging to another branch.",
        );
      }

      if (sale && sale.branchId !== customer.branchId) {
        throw new BusinessRuleError(
          "Sale branch does not match customer branch.",
        );
      }

      const branch = await this.branchReadPort.getBranchById(branchId);
      if (!branch) {
        throw new NotFoundError(`Branch '${branchId}' not found.`);
      }

      // Multi-invoice FIFO settlement if no specific saleId
      if (!input.saleId) {
        const unpaidSales = await saleRepo.findUnpaidByCustomerIdForUpdate(
          customer.id,
          tx,
        );
        if (unpaidSales.length > 0) {
          const allocationResult = PaymentAllocationEngine.allocate({
            paymentAmount: Money.fromDecimal(paymentAmount.toFixed(2)),
            candidateSales: unpaidSales.map((s) => ({
              saleId: s.id,
              saleNumber: s.saleNumber,
              outstandingAmount: Money.fromDecimal(s.outstandingAmount),
              createdAt: s.createdAt,
            })),
          });

          allocatedAmount = allocationResult.totalAllocated.toFixed(2);
          advanceAmount = allocationResult.advanceAmount.toFixed(2);

          const saleMap = new Map(unpaidSales.map((s) => [s.id, s]));
          for (const alloc of allocationResult.allocations) {
            const s = saleMap.get(alloc.saleId);
            if (s) {
              s.recordPayment(parseFloat(alloc.allocatedAmount.toFixed(2)));
              await saleRepo.save(s, tx);
            }
            allocationsToPersist.push({
              saleId: alloc.saleId,
              allocatedAmount: alloc.allocatedAmount.toFixed(2),
            });
          }
        } else {
          const curDebt = parseFloat(customer.currentCreditBalance);
          if (paymentAmount <= curDebt + 0.001) {
            allocatedAmount = paymentAmount.toFixed(2);
            advanceAmount = "0.00";
          } else {
            allocatedAmount = curDebt.toFixed(2);
            advanceAmount = (paymentAmount - curDebt).toFixed(2);
          }
        }
      }

      // Step 5: Update customer credit and advance projections deterministically
      customer.recordPayment(paymentAmount);
      await customerRepo.save(customer, tx);

      // Step 6: Generate Payment Number atomically via dedicated sequence table
      const paymentNumber = await paymentRepo.generateNextPaymentNumber(
        branch.code,
        tx,
      );
      const payment = Payment.create({
        paymentNumber,
        saleId: input.saleId ?? null,
        customerId: customer.id,
        branchId: branch.id,
        receivedByUserId,
        amount: paymentAmount.toFixed(2),
        paymentMethod: input.paymentMethod as PaymentMethod,
        transactionReference: input.transactionReference ?? null,
        notes: input.notes ?? null,
        paymentDate: input.paymentDate
          ? new Date(input.paymentDate)
          : new Date(),
      });

      await paymentRepo.save(payment, tx);

      // Step 6a: Persist customer advance tranche in subledger if overpayment occurred
      if (parseFloat(advanceAmount) > 0.001) {
        const advanceRepo = new DrizzleCustomerAdvanceRepository(tx);
        await advanceRepo.createAdvance(
          {
            customerId: customer.id,
            paymentId: payment.id,
            amount: advanceAmount,
          },
          tx,
        );
      }

      // Step 6b: Save payment allocations
      if (allocationsToPersist.length > 0) {
        const allocRepo =
          this.paymentAllocationRepo ??
          new DrizzlePaymentAllocationRepository(tx);
        await allocRepo.saveAllocations(
          allocationsToPersist.map((a) => ({
            paymentId: payment.id,
            saleId: a.saleId,
            allocatedAmount: a.allocatedAmount,
          })),
          tx,
        );
      }

      // Step 6c: Post synchronous General Ledger entry if finance service present
      if (this.financeAccountingService) {
        await this.financeAccountingService.postPaymentJournalEntry(
          {
            paymentId: payment.id,
            paymentNumber: payment.paymentNumber,
            branchId: branch.id,
            customerId: customer.id,
            receivedByUserId,
            totalAmount: payment.amount,
            allocatedAmount,
            advanceAmount,
            paymentMethod: payment.paymentMethod,
            entryDate: payment.paymentDate,
          },
          tx,
        );
      }

      const dto: PaymentDto = {
        id: payment.id,
        paymentNumber: payment.paymentNumber,
        saleId: payment.saleId,
        customerId: payment.customerId,
        branchId: payment.branchId,
        receivedByUserId: payment.receivedByUserId,
        amount: payment.amount,
        paymentMethod: payment.paymentMethod,
        transactionReference: payment.transactionReference,
        notes: payment.notes,
        paymentDate:
          payment.paymentDate?.toISOString() ?? new Date().toISOString(),
        customerName: customer.name,
        customerBusinessName: customer.businessName,
        saleNumber,
        branchName: branch.name,
        branchCode: branch.code,
        createdAt: payment.createdAt?.toISOString() ?? new Date().toISOString(),
      };

      // Step 7: Persist Idempotency Record inside transaction
      if (idempotencyKey) {
        await txIdempotencyRepo.saveCompleted({
          operationType: "PAYMENT",
          idempotencyKey,
          userId: receivedByUserId,
          branchId: branch.id,
          requestHash,
          responseCode: 201,
          responseData: dto,
          resourceId: payment.id,
        });
      }

      return dto;
    });

    return responseDto;
  }
}
