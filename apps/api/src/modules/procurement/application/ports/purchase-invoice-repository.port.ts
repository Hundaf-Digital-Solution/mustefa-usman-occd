import { type PurchaseInvoice } from "../../domain/purchase-invoice.entity.js";
import { type PurchaseInvoiceStatus } from "@occd/config";

export interface ListPurchaseInvoicesParams {
  branchId?: string;
  supplierId?: string;
  paymentStatus?: PurchaseInvoiceStatus;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface PurchaseInvoiceRepositoryPort {
  findById(id: string, client?: unknown): Promise<PurchaseInvoice | null>;
  findByNumber(
    invoiceNumber: string,
    client?: unknown,
  ): Promise<PurchaseInvoice | null>;
  findBySupplierInvoiceNumber(
    supplierId: string,
    supplierInvoiceNumber: string,
    client?: unknown,
  ): Promise<PurchaseInvoice | null>;
  findByGoodsReceiptId(
    goodsReceiptId: string,
    client?: unknown,
  ): Promise<PurchaseInvoice | null>;
  generateInvoiceNumber(branchCode: string, client?: unknown): Promise<string>;
  save(invoice: PurchaseInvoice, client?: unknown): Promise<PurchaseInvoice>;
  list(
    params: ListPurchaseInvoicesParams,
    client?: unknown,
  ): Promise<{ invoices: PurchaseInvoice[]; total: number }>;
}
