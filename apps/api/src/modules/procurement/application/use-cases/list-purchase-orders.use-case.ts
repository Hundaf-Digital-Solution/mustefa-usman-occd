import { type PurchaseOrderDto, PurchaseOrderDtoSchema } from "@occd/contracts";
import {
  type PurchaseOrderRepositoryPort,
  type ListPurchaseOrdersParams,
} from "../ports/purchase-order-repository.port.js";

export interface ListPurchaseOrdersResponse {
  data: PurchaseOrderDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class ListPurchaseOrdersUseCase {
  constructor(
    private readonly purchaseOrderRepo: PurchaseOrderRepositoryPort,
  ) {}

  async execute(
    params: ListPurchaseOrdersParams,
  ): Promise<ListPurchaseOrdersResponse> {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;

    const { purchaseOrders, total } = await this.purchaseOrderRepo.list(params);
    const data = purchaseOrders.map((po) =>
      PurchaseOrderDtoSchema.parse(po.toJSON()),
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
