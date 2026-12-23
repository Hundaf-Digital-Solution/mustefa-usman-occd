import { type InventoryValuationRepositoryPort } from "../ports/inventory-valuation-repository.port.js";
import { type BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { type ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { type InventoryValuationDto } from "@occd/contracts";

export class ListInventoryValuationsUseCase {
  constructor(
    private readonly valuationRepo: InventoryValuationRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(branchId: string): Promise<InventoryValuationDto[]> {
    const branch = await this.branchReadPort.getBranchById(branchId);
    if (!branch) return [];

    const valuations = await this.valuationRepo.listByBranch(branchId);
    if (valuations.length === 0) return [];

    const variantIds = valuations.map((v) => v.variantId);
    const variants = await this.productReadPort.getVariantsByIds(variantIds);
    const variantMap = new Map(variants.map((v) => [v.variantId, v]));

    return valuations.map((v) => {
      const variant = variantMap.get(v.variantId);
      return {
        id: v.id,
        branchId: v.branchId,
        branchName: branch.name,
        variantId: v.variantId,
        variantSku: variant?.sku,
        variantName: variant?.variantName,
        quantityOnHand: v.quantityOnHand,
        totalCostValue: v.totalCostValue,
        averageUnitCost: v.averageUnitCost,
        updatedAt: v.updatedAt,
      };
    });
  }
}
