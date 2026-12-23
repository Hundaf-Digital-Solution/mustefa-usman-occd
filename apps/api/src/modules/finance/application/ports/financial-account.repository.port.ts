import { FinancialAccount } from "../../domain/financial-account.entity.js";
import { FinancialAccountTransaction } from "../../domain/financial-account-transaction.entity.js";
import { type FinancialAccountType } from "@occd/config";
import { Money } from "@occd/contracts";

export interface ListFinancialAccountsFilters {
  branchId?: string;
  accountType?: FinancialAccountType;
  isActive?: boolean;
  limit?: number;
  offset?: number;
}

export interface FinancialAccountRepositoryPort {
  save(account: FinancialAccount, client?: unknown): Promise<FinancialAccount>;
  findById(id: string, client?: unknown): Promise<FinancialAccount | null>;
  findByIdForUpdate(
    id: string,
    client?: unknown,
  ): Promise<FinancialAccount | null>;
  findByGlAccountId(
    glAccountId: string,
    client?: unknown,
  ): Promise<FinancialAccount | null>;
  findBranchCashDrawer(
    branchId: string,
    client?: unknown,
  ): Promise<FinancialAccount | null>;
  list(
    params: ListFinancialAccountsFilters,
    client?: unknown,
  ): Promise<{ accounts: FinancialAccount[]; total: number }>;
  updateBalance(id: string, newBalance: Money, client?: unknown): Promise<void>;
  recordTransaction(
    tx: FinancialAccountTransaction,
    client?: unknown,
  ): Promise<FinancialAccountTransaction>;
  listTransactions(
    financialAccountId: string,
    params: { limit?: number; offset?: number },
    client?: unknown,
  ): Promise<{ transactions: FinancialAccountTransaction[]; total: number }>;
}
