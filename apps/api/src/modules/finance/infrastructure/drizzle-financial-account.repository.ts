import { eq, and, count, desc } from "drizzle-orm";
import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import {
  financialAccountsTable,
  financialAccountTransactionsTable,
  branchesTable,
  chartOfAccountsTable,
} from "../../../infrastructure/database/schema/index.js";
import { FinancialAccount } from "../domain/financial-account.entity.js";
import { FinancialAccountTransaction } from "../domain/financial-account-transaction.entity.js";
import {
  type FinancialAccountRepositoryPort,
  type ListFinancialAccountsFilters,
} from "../application/ports/financial-account.repository.port.js";
import { Money } from "@occd/contracts";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class DrizzleFinancialAccountRepository implements FinancialAccountRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async save(
    account: FinancialAccount,
    client?: unknown,
  ): Promise<FinancialAccount> {
    const db = this.getClient(client);
    const props = account.toProps();

    await db
      .insert(financialAccountsTable)
      .values({
        id: props.id,
        branchId: props.branchId ?? null,
        accountType: props.accountType,
        name: props.name,
        institutionName: props.institutionName ?? null,
        accountIdentifier: props.accountIdentifier ?? null,
        glAccountId: props.glAccountId,
        currentBalance: props.currentBalance,
        isActive: props.isActive,
        createdAt: props.createdAt ?? new Date(),
      })
      .onConflictDoUpdate({
        target: financialAccountsTable.id,
        set: {
          name: props.name,
          institutionName: props.institutionName ?? null,
          accountIdentifier: props.accountIdentifier ?? null,
          currentBalance: props.currentBalance,
          isActive: props.isActive,
        },
      });

    return account;
  }

  async findById(
    id: string,
    client?: unknown,
  ): Promise<FinancialAccount | null> {
    const db = this.getClient(client);
    const rows = await db
      .select({
        account: financialAccountsTable,
        branchName: branchesTable.name,
        glAccountName: chartOfAccountsTable.name,
      })
      .from(financialAccountsTable)
      .leftJoin(
        branchesTable,
        eq(financialAccountsTable.branchId, branchesTable.id),
      )
      .leftJoin(
        chartOfAccountsTable,
        eq(financialAccountsTable.glAccountId, chartOfAccountsTable.id),
      )
      .where(eq(financialAccountsTable.id, id))
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToEntity(
      rows[0].account,
      rows[0].branchName,
      rows[0].glAccountName,
    );
  }

  async findByIdForUpdate(
    id: string,
    client?: unknown,
  ): Promise<FinancialAccount | null> {
    const db = this.getClient(client);
    const [row] = await db
      .select()
      .from(financialAccountsTable)
      .where(eq(financialAccountsTable.id, id))
      .for("update")
      .limit(1);

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async findByGlAccountId(
    glAccountId: string,
    client?: unknown,
  ): Promise<FinancialAccount | null> {
    const db = this.getClient(client);
    const rows = await db
      .select({
        account: financialAccountsTable,
        branchName: branchesTable.name,
        glAccountName: chartOfAccountsTable.name,
      })
      .from(financialAccountsTable)
      .leftJoin(
        branchesTable,
        eq(financialAccountsTable.branchId, branchesTable.id),
      )
      .leftJoin(
        chartOfAccountsTable,
        eq(financialAccountsTable.glAccountId, chartOfAccountsTable.id),
      )
      .where(eq(financialAccountsTable.glAccountId, glAccountId))
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToEntity(
      rows[0].account,
      rows[0].branchName,
      rows[0].glAccountName,
    );
  }

  async findBranchCashDrawer(
    branchId: string,
    client?: unknown,
  ): Promise<FinancialAccount | null> {
    const db = this.getClient(client);
    const rows = await db
      .select({
        account: financialAccountsTable,
        branchName: branchesTable.name,
        glAccountName: chartOfAccountsTable.name,
      })
      .from(financialAccountsTable)
      .leftJoin(
        branchesTable,
        eq(financialAccountsTable.branchId, branchesTable.id),
      )
      .leftJoin(
        chartOfAccountsTable,
        eq(financialAccountsTable.glAccountId, chartOfAccountsTable.id),
      )
      .where(
        and(
          eq(financialAccountsTable.branchId, branchId),
          eq(financialAccountsTable.accountType, "CASH_DRAWER"),
          eq(financialAccountsTable.isActive, true),
        ),
      )
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToEntity(
      rows[0].account,
      rows[0].branchName,
      rows[0].glAccountName,
    );
  }

  async list(
    params: ListFinancialAccountsFilters,
    client?: unknown,
  ): Promise<{ accounts: FinancialAccount[]; total: number }> {
    const db = this.getClient(client);
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));
    const offset = Math.max(0, params.offset ?? 0);

    const conditions = [];
    if (params.branchId) {
      conditions.push(eq(financialAccountsTable.branchId, params.branchId));
    }
    if (params.accountType) {
      conditions.push(
        eq(financialAccountsTable.accountType, params.accountType),
      );
    }
    if (params.isActive !== undefined) {
      conditions.push(eq(financialAccountsTable.isActive, params.isActive));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ val: count() })
      .from(financialAccountsTable)
      .where(whereClause);

    const total = Number(countResult?.val ?? 0);

    const rows = await db
      .select({
        account: financialAccountsTable,
        branchName: branchesTable.name,
        glAccountName: chartOfAccountsTable.name,
      })
      .from(financialAccountsTable)
      .leftJoin(
        branchesTable,
        eq(financialAccountsTable.branchId, branchesTable.id),
      )
      .leftJoin(
        chartOfAccountsTable,
        eq(financialAccountsTable.glAccountId, chartOfAccountsTable.id),
      )
      .where(whereClause)
      .orderBy(desc(financialAccountsTable.createdAt))
      .limit(limit)
      .offset(offset);

    const accounts = rows.map((r) =>
      this.mapToEntity(r.account, r.branchName, r.glAccountName),
    );
    return { accounts, total };
  }

  async updateBalance(
    id: string,
    newBalance: Money,
    client?: unknown,
  ): Promise<void> {
    const db = this.getClient(client);

    await db
      .update(financialAccountsTable)
      .set({
        currentBalance: newBalance.toFixed(2),
      })
      .where(eq(financialAccountsTable.id, id));
  }

  async recordTransaction(
    tx: FinancialAccountTransaction,
    client?: unknown,
  ): Promise<FinancialAccountTransaction> {
    const db = this.getClient(client);
    const props = tx.toProps();

    await db.insert(financialAccountTransactionsTable).values({
      id: props.id,
      financialAccountId: props.financialAccountId,
      journalEntryId: props.journalEntryId,
      transactionType: props.transactionType,
      amount: props.amount,
      runningBalance: props.runningBalance,
      sourceReference: props.sourceReference,
      reconciled: props.reconciled,
      reconciliationId: props.reconciliationId ?? null,
      createdAt: props.createdAt ?? new Date(),
    });

    return tx;
  }

  async listTransactions(
    financialAccountId: string,
    params: { limit?: number; offset?: number },
    client?: unknown,
  ): Promise<{ transactions: FinancialAccountTransaction[]; total: number }> {
    const db = this.getClient(client);
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));
    const offset = Math.max(0, params.offset ?? 0);

    const [countResult] = await db
      .select({ val: count() })
      .from(financialAccountTransactionsTable)
      .where(
        eq(
          financialAccountTransactionsTable.financialAccountId,
          financialAccountId,
        ),
      );

    const total = Number(countResult?.val ?? 0);

    const rows = await db
      .select()
      .from(financialAccountTransactionsTable)
      .where(
        eq(
          financialAccountTransactionsTable.financialAccountId,
          financialAccountId,
        ),
      )
      .orderBy(desc(financialAccountTransactionsTable.createdAt))
      .limit(limit)
      .offset(offset);

    const transactions = rows.map((r) => this.mapToTxEntity(r));
    return { transactions, total };
  }

  private mapToEntity(
    row: typeof financialAccountsTable.$inferSelect,
    branchName?: string | null,
    glAccountName?: string | null,
  ): FinancialAccount {
    return new FinancialAccount({
      id: row.id,
      branchId: row.branchId,
      branchName: branchName ?? null,
      accountType: row.accountType,
      name: row.name,
      institutionName: row.institutionName,
      accountIdentifier: row.accountIdentifier,
      glAccountId: row.glAccountId,
      glAccountName: glAccountName ?? undefined,
      currentBalance: row.currentBalance,
      currency: row.currency,
      isCentral: row.isCentral,
      isActive: row.isActive,
      createdAt: row.createdAt,
    });
  }

  private mapToTxEntity(
    row: typeof financialAccountTransactionsTable.$inferSelect,
  ): FinancialAccountTransaction {
    return new FinancialAccountTransaction({
      id: row.id,
      financialAccountId: row.financialAccountId,
      journalEntryId: row.journalEntryId,
      transactionType: row.transactionType,
      amount: row.amount,
      runningBalance: row.runningBalance,
      sourceReference: row.sourceReference,
      reconciled: row.reconciled,
      reconciliationId: row.reconciliationId,
      createdAt: row.createdAt,
    });
  }
}
