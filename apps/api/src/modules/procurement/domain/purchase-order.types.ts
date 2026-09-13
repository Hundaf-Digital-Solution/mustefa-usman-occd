import { type PurchaseOrderStatus } from "@occd/config";

export interface PurchaseOrderItemProps {
  id: string;
  purchaseOrderId: string;
  variantId: string;
  variantSku?: string;
  variantName?: string;
  quantityOrdered: number;
  quantityReceived: number;
  crates?: number;
  looseUnits?: number;
  unitCost: string;
  subtotal: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseOrderProps {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName?: string;
  branchId: string;
  branchCode?: string;
  branchName?: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDeliveryDate?: string | null;
  totalQuantity: number;
  totalAmount: string;
  notes?: string | null;
  createdByUserId?: string | null;
  createdByName?: string;
  approvedByUserId?: string | null;
  approvedByName?: string;
  approvedAt?: string | null;
  items: PurchaseOrderItemProps[];
  createdAt: Date;
  updatedAt: Date;
}
