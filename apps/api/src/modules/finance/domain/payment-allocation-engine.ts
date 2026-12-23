import { Money } from "@occd/contracts";
import { BusinessRuleError } from "../../../shared/errors/app-error.js";

export interface CandidateSale {
  saleId: string;
  saleNumber: string;
  outstandingAmount: Money;
  createdAt?: Date;
}

export interface ExplicitAllocationInput {
  saleId: string;
  amount: Money;
}

export interface ExecutedAllocation {
  saleId: string;
  saleNumber: string;
  allocatedAmount: Money;
  remainingOutstanding: Money;
  isFullyPaid: boolean;
}

export interface AllocationResult {
  allocations: ExecutedAllocation[];
  totalAllocated: Money;
  advanceAmount: Money; // Credited to Account 2020 (Customer Advance Liability)
}

export class PaymentAllocationEngine {
  public static allocate(params: {
    paymentAmount: Money;
    candidateSales: CandidateSale[];
    singleSaleId?: string | null;
    explicitAllocations?: ExplicitAllocationInput[];
  }): AllocationResult {
    const { paymentAmount, candidateSales, singleSaleId, explicitAllocations } =
      params;

    if (paymentAmount.isNegative() || paymentAmount.isZero()) {
      throw new BusinessRuleError(
        "Payment amount must be strictly greater than zero.",
      );
    }

    // 1. Explicit Allocation Mode
    if (explicitAllocations && explicitAllocations.length > 0) {
      let totalAllocated = Money.zero();
      const executed: ExecutedAllocation[] = [];

      for (const req of explicitAllocations) {
        if (req.amount.isNegative() || req.amount.isZero()) {
          throw new BusinessRuleError(
            "Allocation amount must be strictly positive.",
          );
        }

        const sale = candidateSales.find((s) => s.saleId === req.saleId);
        if (!sale) {
          throw new BusinessRuleError(
            `Sale '${req.saleId}' is not an eligible outstanding invoice for this customer.`,
          );
        }

        if (req.amount.greaterThan(sale.outstandingAmount)) {
          throw new BusinessRuleError(
            `Allocated amount (${req.amount.toFixed(2)} ETB) exceeds sale ${sale.saleNumber} outstanding balance (${sale.outstandingAmount.toFixed(2)} ETB).`,
          );
        }

        totalAllocated = totalAllocated.add(req.amount);
        const remaining = sale.outstandingAmount.subtract(req.amount);

        executed.push({
          saleId: sale.saleId,
          saleNumber: sale.saleNumber,
          allocatedAmount: req.amount,
          remainingOutstanding: remaining,
          isFullyPaid: remaining.isZero(),
        });
      }

      if (totalAllocated.greaterThan(paymentAmount)) {
        throw new BusinessRuleError(
          `Sum of allocations (${totalAllocated.toFixed(2)} ETB) exceeds payment amount (${paymentAmount.toFixed(2)} ETB).`,
        );
      }

      const advanceAmount = paymentAmount.subtract(totalAllocated);
      return {
        allocations: executed,
        totalAllocated,
        advanceAmount,
      };
    }

    // 2. Single Sale Mode (Direct invoice payment)
    if (singleSaleId) {
      const sale = candidateSales.find((s) => s.saleId === singleSaleId);
      if (!sale) {
        throw new BusinessRuleError(
          `Sale '${singleSaleId}' is not an eligible outstanding invoice for this customer.`,
        );
      }

      if (paymentAmount.greaterThan(sale.outstandingAmount)) {
        throw new BusinessRuleError(
          `Payment amount (${paymentAmount.toFixed(2)} ETB) exceeds sale ${sale.saleNumber} outstanding balance (${sale.outstandingAmount.toFixed(2)} ETB).`,
        );
      }

      const remaining = sale.outstandingAmount.subtract(paymentAmount);

      return {
        allocations: [
          {
            saleId: sale.saleId,
            saleNumber: sale.saleNumber,
            allocatedAmount: paymentAmount,
            remainingOutstanding: remaining,
            isFullyPaid: remaining.isZero(),
          },
        ],
        totalAllocated: paymentAmount,
        advanceAmount: Money.zero(),
      };
    }

    // 3. FIFO Automatic Allocation Mode
    // Sort candidate sales oldest first
    const sorted = [...candidateSales].sort(
      (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0),
    );
    let remainingPayment = paymentAmount;
    let totalAllocated = Money.zero();
    const executed: ExecutedAllocation[] = [];

    for (const sale of sorted) {
      if (remainingPayment.isZero()) break;
      if (sale.outstandingAmount.isZero()) continue;

      let toAllocate: Money;
      if (remainingPayment.greaterThanOrEqual(sale.outstandingAmount)) {
        toAllocate = sale.outstandingAmount;
      } else {
        toAllocate = remainingPayment;
      }

      remainingPayment = remainingPayment.subtract(toAllocate);
      totalAllocated = totalAllocated.add(toAllocate);
      const remaining = sale.outstandingAmount.subtract(toAllocate);

      executed.push({
        saleId: sale.saleId,
        saleNumber: sale.saleNumber,
        allocatedAmount: toAllocate,
        remainingOutstanding: remaining,
        isFullyPaid: remaining.isZero(),
      });
    }

    const advanceAmount = remainingPayment; // Any remainder becomes customer advance liability

    return {
      allocations: executed,
      totalAllocated,
      advanceAmount,
    };
  }
}
