import { type GoodsReceiptDto, GoodsReceiptDtoSchema } from "@occd/contracts";
import { type GoodsReceiptRepositoryPort } from "../ports/goods-receipt-repository.port.js";

export class GetGoodsReceiptUseCase {
  constructor(private readonly goodsReceiptRepo: GoodsReceiptRepositoryPort) {}

  async execute(id: string): Promise<GoodsReceiptDto> {
    const grn = await this.goodsReceiptRepo.findById(id);
    if (!grn) {
      throw new Error(`Goods receipt with ID '${id}' not found`);
    }

    return GoodsReceiptDtoSchema.parse(grn.toJSON());
  }
}
