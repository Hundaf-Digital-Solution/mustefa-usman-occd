import { type PurchaseOrderDto, PurchaseOrderDtoSchema } from "@occd/contracts";
import { type PurchaseOrderRepositoryPort } from "../ports/purchase-order-repository.port.js";

export class GetPurchaseOrderUseCase {
  constructor(
    private readonly purchaseOrderRepo: PurchaseOrderRepositoryPort,
  ) {}

  async execute(id: string): Promise<PurchaseOrderDto> {
    const po = await this.purchaseOrderRepo.findById(id);
    if (!po) {
      throw new Error(`Purchase order with ID '${id}' not found`);
    }

    return PurchaseOrderDtoSchema.parse(po.toJSON());
  }
}
