import { BankReconciliation } from "../../domain/bank-reconciliation.entity.js";
import { type ReconciliationDto } from "@occd/contracts";

export interface BankReconciliationRepositoryPort {
  save(
    reconciliation: BankReconciliation,
    client?: unknown,
  ): Promise<BankReconciliation>;
  findById(id: string, client?: unknown): Promise<BankReconciliation | null>;
  list(
    financialAccountId?: string,
    client?: unknown,
  ): Promise<ReconciliationDto[]>;
  markTransactionsReconciled(
    reconciliationId: string,
    transactionIds: string[],
    client?: unknown,
  ): Promise<void>;
  getDtoById(id: string, client?: unknown): Promise<ReconciliationDto | null>;
}
