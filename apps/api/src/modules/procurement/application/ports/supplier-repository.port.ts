import { Supplier } from "../../domain/supplier.entity.js";
import { type ListSuppliersQuery } from "@occd/contracts";

export interface SupplierRepositoryPort {
  findById(id: string, tx?: unknown): Promise<Supplier | null>;
  findByCode(code: string, tx?: unknown): Promise<Supplier | null>;
  save(supplier: Supplier, tx?: unknown): Promise<Supplier>;
  updateBalances(
    id: string,
    payableDeltaMinor: bigint,
    advanceDeltaMinor: bigint,
    tx?: unknown,
  ): Promise<void>;
  list(
    query: ListSuppliersQuery,
  ): Promise<{ suppliers: Supplier[]; total: number }>;
}
