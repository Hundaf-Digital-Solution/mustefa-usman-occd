import {
  ListPaymentsQueryInput,
  PaymentDto,
  PaginatedResponse,
} from "@occd/contracts";
import { PaymentRepositoryPort } from "../ports/payment-repository.port.js";
import { CustomerRepositoryPort } from "../ports/customer-repository.port.js";
import { SaleRepositoryPort } from "../ports/sale-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";

export class ListPaymentsUseCase {
  constructor(
    private readonly paymentRepo: PaymentRepositoryPort,
    private readonly customerRepo: CustomerRepositoryPort,
    private readonly saleRepo: SaleRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
  ) {}

  async execute(
    query: ListPaymentsQueryInput,
  ): Promise<PaginatedResponse<PaymentDto>> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

    const { payments, total } = await this.paymentRepo.list({
      branchId: query.branchId,
      customerId: query.customerId,
      saleId: query.saleId,
      paymentMethod: query.paymentMethod,
      startDate: query.startDate,
      endDate: query.endDate,
      page,
      limit,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    const customerIds = [...new Set(payments.map((p) => p.customerId))];
    const branchIds = [...new Set(payments.map((p) => p.branchId))];
    const saleIds = [
      ...new Set(payments.filter((p) => p.saleId).map((p) => p.saleId!)),
    ];

    const customerMap = new Map<
      string,
      { name: string; businessName: string | null }
    >();
    const branchMap = new Map<string, { name: string; code: string }>();
    const saleMap = new Map<string, string>();

    for (const cId of customerIds) {
      const c = await this.customerRepo.findById(cId);
      if (c) {
        customerMap.set(cId, { name: c.name, businessName: c.businessName });
      }
    }

    for (const bId of branchIds) {
      const b = await this.branchReadPort.getBranchById(bId);
      if (b) {
        branchMap.set(bId, { name: b.name, code: b.code });
      }
    }

    for (const sId of saleIds) {
      const s = await this.saleRepo.findById(sId);
      if (s) {
        saleMap.set(sId, s.saleNumber);
      }
    }

    const items: PaymentDto[] = payments.map((p) => {
      const c = customerMap.get(p.customerId);
      const b = branchMap.get(p.branchId);
      const saleNumber = p.saleId ? saleMap.get(p.saleId) : undefined;

      return {
        id: p.id,
        paymentNumber: p.paymentNumber,
        saleId: p.saleId,
        customerId: p.customerId,
        branchId: p.branchId,
        receivedByUserId: p.receivedByUserId,
        amount: p.amount,
        paymentMethod: p.paymentMethod,
        transactionReference: p.transactionReference,
        notes: p.notes,
        paymentDate: p.paymentDate?.toISOString() ?? new Date().toISOString(),
        customerName: c?.name,
        customerBusinessName: c?.businessName,
        saleNumber,
        branchName: b?.name,
        branchCode: b?.code,
        createdAt: p.createdAt?.toISOString() ?? new Date().toISOString(),
      };
    });

    const totalPages = Math.ceil(total / limit);

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }
}
