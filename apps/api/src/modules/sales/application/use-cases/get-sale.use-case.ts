import { SaleDto, SaleItemDto } from "@occd/contracts";
import { SaleRepositoryPort } from "../ports/sale-repository.port.js";
import { CustomerRepositoryPort } from "../ports/customer-repository.port.js";
import { BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetSaleUseCase {
  constructor(
    private readonly saleRepo: SaleRepositoryPort,
    private readonly customerRepo: CustomerRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(saleId: string): Promise<SaleDto> {
    const sale = await this.saleRepo.findById(saleId);
    if (!sale) {
      throw new NotFoundError(`Sale with ID '${saleId}' not found.`);
    }

    const customer = await this.customerRepo.findById(sale.customerId);
    const branch = await this.branchReadPort.getBranchById(sale.branchId);

    const variantIds = [...new Set(sale.lineItems.map((i) => i.variantId))];
    const catalogVariants =
      await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(catalogVariants.map((v) => [v.variantId, v]));

    const items: SaleItemDto[] = sale.lineItems.map((item) => {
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
      customerName: customer?.name,
      customerPhone: customer?.phone,
      customerBusinessName: customer?.businessName,
      branchName: branch?.name,
      branchCode: branch?.code,
      items,
      createdAt: sale.createdAt?.toISOString() ?? new Date().toISOString(),
      updatedAt: sale.updatedAt?.toISOString() ?? new Date().toISOString(),
    };
  }
}
