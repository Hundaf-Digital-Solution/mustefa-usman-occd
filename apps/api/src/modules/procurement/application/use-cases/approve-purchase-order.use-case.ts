import { type PurchaseOrderDto, PurchaseOrderDtoSchema } from "@occd/contracts";
import { type PurchaseOrderRepositoryPort } from "../ports/purchase-order-repository.port.js";

export class ApprovePurchaseOrderUseCase {
  constructor(
    private readonly purchaseOrderRepo: PurchaseOrderRepositoryPort,
  ) {}

  async execute(
    poId: string,
    approvedByUserId: string,
  ): Promise<PurchaseOrderDto> {
    const po = await this.purchaseOrderRepo.findById(poId);
    if (!po) {
      throw new Error(`Purchase order with ID '${poId}' not found`);
    }

    po.approve(approvedByUserId);

    // NOTE: PO approval does not post GL entries; commercial commitment only.
    const saved = await this.purchaseOrderRepo.save(po);
    return PurchaseOrderDtoSchema.parse(saved.toJSON());
  }
}
