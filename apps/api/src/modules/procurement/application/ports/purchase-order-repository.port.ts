import { PurchaseOrder } from "../../domain/purchase-order.entity.js";

export interface ListPurchaseOrdersParams {
  branchId?: string;
  supplierId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface PurchaseOrderRepositoryPort {
  findById(id: string, client?: unknown): Promise<PurchaseOrder | null>;
  findByNumber(poNumber: string, client?: unknown): Promise<PurchaseOrder | null>;
  save(po: PurchaseOrder, client?: unknown): Promise<PurchaseOrder>;
  list(
    params: ListPurchaseOrdersParams,
    client?: unknown,
  ): Promise<{ purchaseOrders: PurchaseOrder[]; total: number }>;
  generatePoNumber(branchCode: string, client?: unknown): Promise<string>;
}
