import {
  type CreateSupplierInput,
  type SupplierDto,
  CreateSupplierInputSchema,
  SupplierDtoSchema,
} from "@occd/contracts";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";
import { Supplier } from "../../domain/supplier.entity.js";

export class CreateSupplierUseCase {
  constructor(private readonly supplierRepo: SupplierRepositoryPort) {}

  async execute(input: CreateSupplierInput): Promise<SupplierDto> {
    const validated = CreateSupplierInputSchema.parse(input);

    const existing = await this.supplierRepo.findByCode(validated.code);
    if (existing) {
      throw new Error(
        `Supplier with code '${validated.code.toUpperCase()}' already exists`,
      );
    }

    const supplier = Supplier.create({
      code: validated.code.toUpperCase(),
      name: validated.name,
      tradeName: validated.tradeName ?? null,
      tin: validated.tin ?? null,
      contactPerson: validated.contactPerson ?? null,
      phone: validated.phone,
      email: validated.email ?? null,
      address: validated.address ?? null,
      paymentTermsDays: validated.paymentTermsDays ?? 0,
      creditLimit: validated.creditLimit ?? "0.00",
      isActive: validated.isActive ?? true,
    });

    const saved = await this.supplierRepo.save(supplier);
    return SupplierDtoSchema.parse(saved.toJSON());
  }
}
