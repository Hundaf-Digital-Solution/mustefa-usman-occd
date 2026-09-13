import { type SupplierDto, SupplierDtoSchema } from "@occd/contracts";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";

export class GetSupplierUseCase {
  constructor(private readonly supplierRepo: SupplierRepositoryPort) {}

  async execute(id: string): Promise<SupplierDto> {
    const supplier = await this.supplierRepo.findById(id);
    if (!supplier) {
      throw new Error(`Supplier with id '${id}' not found`);
    }

    return SupplierDtoSchema.parse(supplier.toJSON());
  }
}
