import { type InventoryValuationRepositoryPort } from "../ports/inventory-valuation-repository.port.js";
import { type BranchReadPort } from "../../../inventory/application/ports/branch-read.port.js";
import { type ProductReadPort } from "../../../products/application/ports/product-read.port.js";
import { type InventoryValuationDto } from "@occd/contracts";

export class GetInventoryValuationUseCase {
  constructor(
    private readonly valuationRepo: InventoryValuationRepositoryPort,
    private readonly branchReadPort: BranchReadPort,
    private readonly productReadPort: ProductReadPort,
  ) {}

  async execute(
    branchId: string,
    variantId: string,
  ): Promise<InventoryValuationDto | null> {
    const branch = await this.branchReadPort.getBranchById(branchId);
    if (!branch) return null;

    const valuation = await this.valuationRepo.findByBranchAndVariant(
      branchId,
      variantId,
    );
    if (!valuation) return null;

    const variant = await this.productReadPort.getVariantById(variantId);
    return {
      id: valuation.id,
      branchId: valuation.branchId,
      branchName: branch.name,
      variantId: valuation.variantId,
      variantSku: variant?.sku,
      variantName: variant?.variantName,
      quantityOnHand: valuation.quantityOnHand,
      totalCostValue: valuation.totalCostValue,
      averageUnitCost: valuation.averageUnitCost,
      updatedAt: valuation.updatedAt,
    };
  }
}
