import { type SupplierAdvanceStatus } from "@occd/config";

export interface SupplierAdvanceProps {
  id: string;
  advanceNumber: string;
  supplierId: string;
  supplierName?: string;
  branchId: string;
  branchName?: string;
  paymentId: string;
  initialAmount: string; // 2 decimals
  consumedAmount: string; // 2 decimals
  remainingAmount: string; // 2 decimals
  status: SupplierAdvanceStatus; // ACTIVE, FULLY_CONSUMED, CANCELLED
  createdAt: Date;
  updatedAt: Date;
}
