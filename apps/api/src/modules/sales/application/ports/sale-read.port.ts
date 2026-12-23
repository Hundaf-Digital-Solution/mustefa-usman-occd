import { Sale } from "../../domain/sale.entity.js";

export interface SaleReadPort {
  getSaleById(id: string, client?: unknown): Promise<Sale | null>;
  getSalesSummaryByCustomer(
    customerId: string,
    client?: unknown,
  ): Promise<{
    totalSalesCount: number;
    totalSalesValue: number;
    totalOutstanding: number;
  }>;
}
