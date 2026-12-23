import { Customer } from "../../domain/customer.entity.js";

export interface ListCustomersParams {
  branchId?: string;
  search?: string;
  isActive?: boolean;
  hasCreditBalance?: boolean;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface CustomerRepositoryPort {
  findById(id: string, client?: unknown): Promise<Customer | null>;
  findByIdForUpdate(id: string, client?: unknown): Promise<Customer | null>;
  findByPhone(
    phone: string,
    branchId?: string,
    client?: unknown,
  ): Promise<Customer | null>;
  list(
    params: ListCustomersParams,
    client?: unknown,
  ): Promise<{ customers: Customer[]; total: number }>;
  save(customer: Customer, client?: unknown): Promise<Customer>;
  exists(id: string, client?: unknown): Promise<boolean>;
}
