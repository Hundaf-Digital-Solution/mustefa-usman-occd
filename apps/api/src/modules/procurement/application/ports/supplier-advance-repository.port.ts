import { type SupplierAdvance } from "../../domain/supplier-advance.entity.js";

export interface SaveSupplierAdvanceApplicationParams {
  id?: string;
  advanceId: string;
  invoiceId: string;
  appliedAmount: string;
  journalEntryId?: string | null;
  createdAt?: Date;
}

export interface SupplierAdvanceRepositoryPort {
  findById(id: string, client?: unknown): Promise<SupplierAdvance | null>;
  generateAdvanceNumber(branchCode: string, client?: unknown): Promise<string>;
  save(advance: SupplierAdvance, client?: unknown): Promise<SupplierAdvance>;
  saveApplication(
    app: SaveSupplierAdvanceApplicationParams,
    client?: unknown,
  ): Promise<void>;
  listActiveBySupplier(
    supplierId: string,
    client?: unknown,
  ): Promise<SupplierAdvance[]>;
}
