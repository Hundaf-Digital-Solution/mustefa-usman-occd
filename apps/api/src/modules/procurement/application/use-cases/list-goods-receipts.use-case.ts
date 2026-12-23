import { type GoodsReceiptDto, GoodsReceiptDtoSchema } from "@occd/contracts";
import {
  type GoodsReceiptRepositoryPort,
  type ListGoodsReceiptsParams,
} from "../ports/goods-receipt-repository.port.js";

export interface ListGoodsReceiptsResponse {
  data: GoodsReceiptDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class ListGoodsReceiptsUseCase {
  constructor(private readonly goodsReceiptRepo: GoodsReceiptRepositoryPort) {}

  async execute(
    params: ListGoodsReceiptsParams,
  ): Promise<ListGoodsReceiptsResponse> {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;

    const { goodsReceipts, total } = await this.goodsReceiptRepo.list(params);
    const data = goodsReceipts.map((grn) =>
      GoodsReceiptDtoSchema.parse(grn.toJSON()),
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
