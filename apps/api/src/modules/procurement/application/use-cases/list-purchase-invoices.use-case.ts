import {
  type PurchaseInvoiceDto,
  PurchaseInvoiceDtoSchema,
} from "@occd/contracts";
import {
  type PurchaseInvoiceRepositoryPort,
  type ListPurchaseInvoicesParams,
} from "../ports/purchase-invoice-repository.port.js";

export interface ListPurchaseInvoicesResponse {
  data: PurchaseInvoiceDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class ListPurchaseInvoicesUseCase {
  constructor(
    private readonly purchaseInvoiceRepo: PurchaseInvoiceRepositoryPort,
  ) {}

  async execute(
    params: ListPurchaseInvoicesParams,
  ): Promise<ListPurchaseInvoicesResponse> {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;

    const { invoices, total } = await this.purchaseInvoiceRepo.list(params);
    const data = invoices.map((inv) =>
      PurchaseInvoiceDtoSchema.parse(inv.toJSON()),
    );

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}
