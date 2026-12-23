import {
  type ListSuppliersQueryInput,
  type SupplierDto,
  ListSuppliersQuerySchema,
  SupplierDtoSchema,
} from "@occd/contracts";
import { type SupplierRepositoryPort } from "../ports/supplier-repository.port.js";

export interface ListSuppliersResponse {
  data: SupplierDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class ListSuppliersUseCase {
  constructor(private readonly supplierRepo: SupplierRepositoryPort) {}

  async execute(
    query: ListSuppliersQueryInput,
  ): Promise<ListSuppliersResponse> {
    const validated = ListSuppliersQuerySchema.parse(query);
    const page = validated.page ?? 1;
    const limit = validated.limit ?? 20;

    const { suppliers, total } = await this.supplierRepo.list(validated);
    const data = suppliers.map((s) => SupplierDtoSchema.parse(s.toJSON()));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}
