import {
  ListSalesQueryInput,
  SaleDto,
  SaleItemDto,
  PaginatedResponse,
} from "@occd/contracts";
import { SaleRepositoryPort } from "../ports/sale-repository.port.js";
import { CustomerRepositoryPort } from "../ports/customer-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";

export class ListSalesUseCase {
  constructor(
    private readonly saleRepo: SaleRepositoryPort,
    private readonly customerRepo: CustomerRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort?: ProductReadPort,
  ) {}

  async execute(
    query: ListSalesQueryInput,
  ): Promise<PaginatedResponse<SaleDto>> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

    const { sales, total } = await this.saleRepo.list({
      branchId: query.branchId,
      channel: query.channel,
      customerId: query.customerId,
      driverId: query.driverId,
      vehicleId: query.vehicleId,
      paymentStatus: query.paymentStatus,
      startDate: query.startDate,
      endDate: query.endDate,
      page,
      limit,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    // Populate branch and customer caches
    const customerIds = [...new Set(sales.map((s) => s.customerId))];
    const branchIds = [...new Set(sales.map((s) => s.branchId))];

    const customerMap = new Map<
      string,
      { name: string; phone: string; businessName: string | null }
    >();
    const branchMap = new Map<string, { name: string; code: string }>();

    for (const cId of customerIds) {
      const c = await this.customerRepo.findById(cId);
      if (c) {
        customerMap.set(cId, {
          name: c.name,
          phone: c.phone,
          businessName: c.businessName,
        });
      }
    }

    for (const bId of branchIds) {
      const b = await this.branchReadPort.getBranchById(bId);
      if (b) {
        branchMap.set(bId, { name: b.name, code: b.code });
      }
    }

    // Populate product catalog variants for line items
    const variantMap = new Map<
      string,
      {
        sku?: string;
        variantName?: string;
        productName?: string;
        sizeVolume?: string;
        packagingType?: string;
        unitsPerCrate?: number;
      }
    >();

    if (this.productReadPort) {
      const allVariantIds = [
        ...new Set(sales.flatMap((s) => s.lineItems.map((i) => i.variantId))),
      ];
      if (allVariantIds.length > 0) {
        try {
          const variants =
            await this.productReadPort.getVariantsByIds(allVariantIds);
          for (const v of variants) {
            variantMap.set(v.variantId, v);
          }
        } catch {
          // Graceful fallback if variant lookup fails
        }
      }
    }

    const items: SaleDto[] = sales.map((sale) => {
      const c = customerMap.get(sale.customerId);
      const b = branchMap.get(sale.branchId);

      const lineItemDtos: SaleItemDto[] = sale.lineItems.map((item) => {
        const v = variantMap.get(item.variantId);
        const unitsPerCrate = v?.unitsPerCrate || 1;
        const crates = Math.floor(item.quantity / unitsPerCrate);
        const loose = item.quantity % unitsPerCrate;
        const formatted =
          loose === 0 ? `${crates} crt` : `${crates} crt + ${loose} btl`;

        return {
          id: item.id,
          saleId: item.saleId,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
          sku: v?.sku,
          variantName: v?.variantName,
          productName: v?.productName,
          sizeVolume: v?.sizeVolume,
          packagingType: v?.packagingType,
          unitsPerCrate,
          crateQuantityFormatted: formatted,
          createdAt: item.createdAt?.toISOString() ?? new Date().toISOString(),
        };
      });

      return {
        id: sale.id,
        saleNumber: sale.saleNumber,
        branchId: sale.branchId,
        channel: sale.channel,
        vehicleId: sale.vehicleId,
        driverId: sale.driverId,
        soldByUserId: sale.soldByUserId,
        customerId: sale.customerId,
        totalAmount: sale.totalAmount,
        discountAmount: sale.discountAmount,
        netAmount: sale.netAmount,
        paidAmount: sale.paidAmount,
        outstandingAmount: sale.outstandingAmount,
        paymentStatus: sale.paymentStatus,
        notes: sale.notes,
        items: lineItemDtos,
        customerName: c?.name,
        customerPhone: c?.phone,
        customerBusinessName: c?.businessName,
        branchName: b?.name,
        branchCode: b?.code,
        createdAt: sale.createdAt?.toISOString() ?? new Date().toISOString(),
        updatedAt: sale.updatedAt?.toISOString() ?? new Date().toISOString(),
      };
    });

    const totalPages = Math.ceil(total / limit);

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }
}
