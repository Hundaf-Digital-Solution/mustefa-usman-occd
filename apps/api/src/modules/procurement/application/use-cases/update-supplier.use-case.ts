import {
  type UpdateSupplierInput,
  type SupplierDto,
  UpdateSupplierInputSchema,
  SupplierDtoSchema,
} from "@occd/contracts";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";

export class UpdateSupplierUseCase {
  constructor(private readonly supplierRepo: SupplierRepositoryPort) {}

  async execute(id: string, input: UpdateSupplierInput): Promise<SupplierDto> {
    const validated = UpdateSupplierInputSchema.parse(input);

    const supplier = await this.supplierRepo.findById(id);
    if (!supplier) {
      throw new Error(`Supplier with id '${id}' not found`);
    }

    supplier.updateDetails(validated);

    const saved = await this.supplierRepo.save(supplier);
    return SupplierDtoSchema.parse(saved.toJSON());
  }
}
