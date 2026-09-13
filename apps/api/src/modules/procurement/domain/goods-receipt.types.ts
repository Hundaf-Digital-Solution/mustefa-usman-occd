import { type GoodsReceiptStatus } from "@occd/config";

export interface GoodsReceiptItemProps {
  id: string;
  goodsReceiptId: string;
  variantId: string;
  variantSku?: string;
  variantName?: string;
  quantityAccepted: number;
  quantityRejected: number;
  unitCost: string;
  batchNumber?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface GoodsReceiptProps {
  id: string;
  grnNumber: string;
  purchaseOrderId: string;
  supplierId: string;
  supplierName?: string;
  branchId: string;
  branchCode?: string;
  branchName?: string;
  supplierDeliveryNote?: string | null;
  receivedDate: string;
  receivedByUserId?: string | null;
  receivedByName?: string;
  status: GoodsReceiptStatus;
  items: GoodsReceiptItemProps[];
  createdAt: Date;
  updatedAt: Date;
}
