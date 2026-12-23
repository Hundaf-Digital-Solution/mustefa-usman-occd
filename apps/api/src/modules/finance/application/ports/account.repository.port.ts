import { Account } from "../../domain/account.entity.js";
import { Money } from "@occd/contracts";
import { type AccountCategory } from "@occd/config";

export interface ListAccountsFilters {
  category?: AccountCategory;
  isActive?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface AccountRepositoryPort {
  save(account: Account, client?: unknown): Promise<Account>;
  findById(id: string, client?: unknown): Promise<Account | null>;
  findByCode(code: string, client?: unknown): Promise<Account | null>;
  list(
    params: ListAccountsFilters,
    client?: unknown,
  ): Promise<{ accounts: Account[]; total: number }>;
  updateBalance(
    id: string,
    netDebitDelta: Money,
    client?: unknown,
  ): Promise<void>;
}
