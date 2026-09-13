export interface SupplierPaymentAllocationProps {
  id: string;
  paymentId: string;
  invoiceId: string;
  invoiceNumber?: string;
  allocatedAmount: string; // 2 decimals
  createdAt: Date;
}

export interface SupplierPaymentProps {
  id: string;
  paymentNumber: string;
  supplierId: string;
  supplierName?: string;
  branchId: string;
  branchName?: string;
  financialAccountId: string;
  financialAccountName?: string;
  amount: string; // 2 decimals
  paymentMethod: string;
  transactionReference?: string | null;
  paymentDate: string; // YYYY-MM-DD
  journalEntryId?: string | null;
  allocations: SupplierPaymentAllocationProps[];
  createdAt: Date;
  updatedAt: Date;
}
