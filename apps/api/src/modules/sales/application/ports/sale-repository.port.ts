import { Sale } from "../../domain/sale.entity.js";
import { type SalesChannel } from "@occd/config";
import { type PaymentStatus } from "@occd/contracts";

export interface ListSalesParams {
  branchId?: string;
  channel?: SalesChannel;
  customerId?: string;
  driverId?: string;
  vehicleId?: string;
  paymentStatus?: PaymentStatus;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface SaleRepositoryPort {
  findById(id: string, client?: unknown): Promise<Sale | null>;
  findByIdForUpdate(id: string, client?: unknown): Promise<Sale | null>;
  findUnpaidByCustomerIdForUpdate(
    customerId: string,
    client?: unknown,
  ): Promise<Sale[]>;
  findBySaleNumber(saleNumber: string, client?: unknown): Promise<Sale | null>;
  list(
    params: ListSalesParams,
    client?: unknown,
  ): Promise<{ sales: Sale[]; total: number }>;
  save(sale: Sale, client?: unknown): Promise<Sale>;
  generateNextSaleNumber(branchCode: string, client?: unknown): Promise<string>;
}
