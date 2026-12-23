import {
  type PurchaseInvoiceDto,
  PurchaseInvoiceDtoSchema,
} from "@occd/contracts";
import { type PurchaseInvoiceRepositoryPort } from "../ports/purchase-invoice-repository.port.js";
import { NotFoundError } from "../../../../shared/errors/app-error.js";

export class GetPurchaseInvoiceUseCase {
  constructor(
    private readonly purchaseInvoiceRepo: PurchaseInvoiceRepositoryPort,
  ) {}

  async execute(id: string): Promise<PurchaseInvoiceDto> {
    const invoice = await this.purchaseInvoiceRepo.findById(id);
    if (!invoice) {
      throw new NotFoundError(`Purchase invoice with ID '${id}' not found`);
    }

    return PurchaseInvoiceDtoSchema.parse(invoice.toJSON());
  }
}
