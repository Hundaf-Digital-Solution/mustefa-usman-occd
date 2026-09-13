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
  findById(id: string, client?: any): Promise<GoodsReceipt | null>;
  findByNumber(grnNumber: string, client?: any): Promise<GoodsReceipt | null>;
  save(grn: GoodsReceipt, client?: any): Promise<GoodsReceipt>;
  list(params: ListGoodsReceiptsParams, client?: any): Promise<{ goodsReceipts: GoodsReceipt[]; total: number }>;
  generateGrnNumber(branchCode: string, client?: any): Promise<string>;
}
