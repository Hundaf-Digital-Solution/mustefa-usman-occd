import { Supplier } from "../../domain/supplier.entity.js";
import { type ListSuppliersQuery } from "@occd/contracts";

export interface SupplierRepositoryPort {
  findById(id: string, tx?: any): Promise<Supplier | null>;
  findByCode(code: string, tx?: any): Promise<Supplier | null>;
  save(supplier: Supplier, tx?: any): Promise<Supplier>;
  updateBalances(
    id: string,
    payableDeltaMinor: bigint,
    advanceDeltaMinor: bigint,
    tx?: any
  ): Promise<void>;
  list(query: ListSuppliersQuery): Promise<{ suppliers: Supplier[]; total: number }>;
}
