import { GoodsReceipt } from "../../domain/goods-receipt.entity.js";

export interface ListGoodsReceiptsParams {
  branchId?: string;
  purchaseOrderId?: string;
  supplierId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface GoodsReceiptRepositoryPort {
  findById(id: string, client?: unknown): Promise<GoodsReceipt | null>;
  findByNumber(grnNumber: string, client?: unknown): Promise<GoodsReceipt | null>;
  save(grn: GoodsReceipt, client?: unknown): Promise<GoodsReceipt>;
  list(
    params: ListGoodsReceiptsParams,
    client?: unknown,
  ): Promise<{ goodsReceipts: GoodsReceipt[]; total: number }>;
  generateGrnNumber(branchCode: string, client?: unknown): Promise<string>;
}
