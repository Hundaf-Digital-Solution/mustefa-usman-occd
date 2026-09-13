import { type PurchaseInvoiceStatus } from "@occd/config";

export interface PurchaseInvoiceItemProps {
  id: string;
  purchaseInvoiceId: string;
  variantId: string;
  variantSku?: string;
  variantName?: string;
  quantity: number;
  unitCost: string; // 2 decimals
  allocatedFreight: string; // 2 decimals
  landedUnitCost: string; // 4 decimals
  lineTotal: string; // 2 decimals: (quantity * unitCost) + allocatedFreight
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseInvoiceProps {
  id: string;
  invoiceNumber: string;
  supplierInvoiceNumber: string;
  supplierId: string;
  supplierName?: string;
  branchId: string;
  branchName?: string;
  branchCode?: string;
  goodsReceiptId?: string | null;
  grnNumber?: string;
  invoiceDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  subtotalAmount: string; // 2 decimals
  freightAmount: string; // 2 decimals
  totalAmount: string; // 2 decimals: subtotalAmount + freightAmount
  paidAmount: string; // 2 decimals
  outstandingAmount: string; // 2 decimals: totalAmount - paidAmount
  paymentStatus: PurchaseInvoiceStatus;
  journalEntryId?: string | null;
  items: PurchaseInvoiceItemProps[];
  createdAt: Date;
  updatedAt: Date;
}
