import { SaleReadPort } from "../application/ports/sale-read.port.js";
import { SaleRepositoryPort } from "../application/ports/sale-repository.port.js";
import { Sale } from "../domain/sale.entity.js";

export class DrizzleSaleReadAdapter implements SaleReadPort {
  constructor(private readonly saleRepo: SaleRepositoryPort) {}

  async getSaleById(id: string, client?: unknown): Promise<Sale | null> {
    return this.saleRepo.findById(id, client);
  }

  async getSalesSummaryByCustomer(
    customerId: string,
    client?: unknown,
  ): Promise<{
    totalSalesCount: number;
    totalSalesValue: number;
    totalOutstanding: number;
  }> {
    const { sales, total } = await this.saleRepo.list(
      { customerId, limit: 1000 },
      client,
    );

    let totalSalesValue = 0;
    let totalOutstanding = 0;

    for (const sale of sales) {
      totalSalesValue += parseFloat(sale.netAmount);
      totalOutstanding += parseFloat(sale.outstandingAmount);
    }

    return {
      totalSalesCount: total,
      totalSalesValue,
      totalOutstanding,
    };
  }
}
