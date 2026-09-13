import { PurchaseOrder } from "../../domain/purchase-order.entity.js";

export interface ListPurchaseOrdersParams {
  branchId?: string;
  supplierId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface PurchaseOrderRepositoryPort {
  findById(id: string, client?: any): Promise<PurchaseOrder | null>;
  findByNumber(poNumber: string, client?: any): Promise<PurchaseOrder | null>;
  save(po: PurchaseOrder, client?: any): Promise<PurchaseOrder>;
  list(params: ListPurchaseOrdersParams, client?: any): Promise<{ purchaseOrders: PurchaseOrder[]; total: number }>;
  generatePoNumber(branchCode: string, client?: any): Promise<string>;
}
