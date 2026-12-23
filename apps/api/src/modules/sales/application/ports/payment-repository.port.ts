import { Payment } from "../../domain/payment.entity.js";
import { type PaymentMethod } from "@occd/config";

export interface ListPaymentsParams {
  branchId?: string;
  customerId?: string;
  saleId?: string;
  paymentMethod?: PaymentMethod;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface PaymentRepositoryPort {
  findById(id: string, client?: unknown): Promise<Payment | null>;
  findByPaymentNumber(
    paymentNumber: string,
    client?: unknown,
  ): Promise<Payment | null>;
  list(
    params: ListPaymentsParams,
    client?: unknown,
  ): Promise<{ payments: Payment[]; total: number }>;
  save(payment: Payment, client?: unknown): Promise<Payment>;
  generateNextPaymentNumber(
    branchCode: string,
    client?: unknown,
  ): Promise<string>;
}
