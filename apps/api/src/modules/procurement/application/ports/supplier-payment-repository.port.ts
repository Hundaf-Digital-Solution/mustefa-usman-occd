import { type SupplierPayment } from "../../domain/supplier-payment.entity.js";

export interface ListSupplierPaymentsParams {
  branchId?: string;
  supplierId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface SupplierPaymentRepositoryPort {
  findById(id: string, client?: unknown): Promise<SupplierPayment | null>;
  findByNumber(
    paymentNumber: string,
    client?: unknown,
  ): Promise<SupplierPayment | null>;
  generatePaymentNumber(branchCode: string, client?: unknown): Promise<string>;
  save(payment: SupplierPayment, client?: unknown): Promise<SupplierPayment>;
  list(
    params: ListSupplierPaymentsParams,
    client?: unknown,
  ): Promise<{ payments: SupplierPayment[]; total: number }>;
}
