import {
  type CreatePurchaseOrderInput,
  type PurchaseOrderDto,
  CreatePurchaseOrderInputSchema,
  PurchaseOrderDtoSchema,
} from "@occd/contracts";
import { type PurchaseOrderRepositoryPort } from "../ports/purchase-order-repository.port.js";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";
import { type BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { type ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { PurchaseOrder } from "../../domain/purchase-order.entity.js";

export class CreatePurchaseOrderUseCase {
  constructor(
    private readonly purchaseOrderRepo: PurchaseOrderRepositoryPort,
    private readonly supplierRepo: SupplierRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    input: CreatePurchaseOrderInput,
    createdByUserId?: string,
  ): Promise<PurchaseOrderDto> {
    const validated = CreatePurchaseOrderInputSchema.parse(input);

    const branch = await this.branchReadPort.getBranchById(validated.branchId);
    if (!branch) {
      throw new Error(`Branch with ID '${validated.branchId}' not found`);
    }
    if (!branch.isActive) {
      throw new Error(`Branch '${branch.name}' is inactive`);
    }

    const supplier = await this.supplierRepo.findById(validated.supplierId);
    if (!supplier) {
      throw new Error(`Supplier with ID '${validated.supplierId}' not found`);
    }
    if (!supplier.isActive) {
      throw new Error(`Supplier '${supplier.name}' is inactive`);
    }

    const variantIds = validated.items.map((i) => i.variantId);
    const variants = await this.productReadPort.getVariantsByIds(variantIds);
    if (variants.length !== variantIds.length) {
      const foundIds = new Set(variants.map((v) => v.variantId));
      const missing = variantIds.filter((id) => !foundIds.has(id));
      throw new Error(`Product variant(s) not found: ${missing.join(", ")}`);
    }

    const variantMap = new Map(variants.map((v) => [v.variantId, v]));

    const poNumber = await this.purchaseOrderRepo.generatePoNumber(branch.code);

    const po = PurchaseOrder.create({
      poNumber,
      supplierId: validated.supplierId,
      supplierName: supplier.name,
      branchId: validated.branchId,
      branchCode: branch.code,
      branchName: branch.name,
      orderDate: validated.orderDate,
      expectedDeliveryDate: validated.expectedDeliveryDate,
      notes: validated.notes,
      createdByUserId,
      items: validated.items.map((item) => {
        const v = variantMap.get(item.variantId)!;
        return {
          id: crypto.randomUUID(),
          purchaseOrderId: "",
          variantId: item.variantId,
          variantSku: v.sku,
          variantName: v.variantName,
          quantityOrdered: item.quantityOrdered,
          quantityReceived: 0,
          crates: item.crates ?? 0,
          looseUnits: item.looseUnits ?? 0,
          unitCost: item.unitCost,
          subtotal: "0.00", // calculated in domain
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }),
    });

    // NOTE: PO is a commercial commitment; 0 GL journal entries are created.
    const saved = await this.purchaseOrderRepo.save(po);
    return PurchaseOrderDtoSchema.parse(saved.toJSON());
  }
}
