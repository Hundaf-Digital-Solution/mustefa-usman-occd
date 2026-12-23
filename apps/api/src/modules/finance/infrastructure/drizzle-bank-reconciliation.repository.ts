import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { BankReconciliation } from "../domain/bank-reconciliation.entity.js";
import { type BankReconciliationRepositoryPort } from "../application/ports/bank-reconciliation.repository.port.js";
import {
  bankReconciliationsTable,
  financialAccountsTable,
  accountingPeriodsTable,
  financialAccountTransactionsTable,
} from "../../../infrastructure/database/schema/index.js";
import { eq, desc, inArray } from "drizzle-orm";
import { type ReconciliationDto } from "@occd/contracts";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class DrizzleBankReconciliationRepository implements BankReconciliationRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async save(
    reconciliation: BankReconciliation,
    client?: unknown,
  ): Promise<BankReconciliation> {
    const db = this.getClient(client);

    await db
      .insert(bankReconciliationsTable)
      .values({
        id: reconciliation.id,
        financialAccountId: reconciliation.financialAccountId,
        periodId: reconciliation.periodId,
        statementDate: reconciliation.statementDate,
        statementEndingBalance: reconciliation.statementEndingBalance,
        glEndingBalance: reconciliation.glEndingBalance,
        difference: reconciliation.difference,
        status: reconciliation.status,
        reconciledByUserId: reconciliation.reconciledByUserId ?? null,
        completedAt: reconciliation.completedAt ?? null,
        createdAt: reconciliation.createdAt,
      })
      .onConflictDoUpdate({
        target: bankReconciliationsTable.id,
        set: {
          status: reconciliation.status,
          reconciledByUserId: reconciliation.reconciledByUserId ?? null,
          completedAt: reconciliation.completedAt ?? null,
        },
      });

    return reconciliation;
  }

  async findById(
    id: string,
    client?: unknown,
  ): Promise<BankReconciliation | null> {
    const db = this.getClient(client);
    const [row] = await db
      .select()
      .from(bankReconciliationsTable)
      .where(eq(bankReconciliationsTable.id, id))
      .limit(1);

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async list(
    financialAccountId?: string,
    client?: unknown,
  ): Promise<ReconciliationDto[]> {
    const db = this.getClient(client);

    const query = db
      .select({
        rec: bankReconciliationsTable,
        finName: financialAccountsTable.name,
        periodName: accountingPeriodsTable.name,
      })
      .from(bankReconciliationsTable)
      .innerJoin(
        financialAccountsTable,
        eq(
          bankReconciliationsTable.financialAccountId,
          financialAccountsTable.id,
        ),
      )
      .innerJoin(
        accountingPeriodsTable,
        eq(bankReconciliationsTable.periodId, accountingPeriodsTable.id),
      )
      .orderBy(desc(bankReconciliationsTable.createdAt));

    const rows = financialAccountId
      ? await query.where(
          eq(bankReconciliationsTable.financialAccountId, financialAccountId),
        )
      : await query;

    return rows.map((r) => ({
      id: r.rec.id,
      financialAccountId: r.rec.financialAccountId,
      financialAccountName: r.finName,
      periodId: r.rec.periodId,
      periodName: r.periodName,
      statementDate: r.rec.statementDate,
      statementEndingBalance: r.rec.statementEndingBalance,
      glEndingBalance: r.rec.glEndingBalance,
      difference: r.rec.difference,
      status: r.rec.status,
      reconciledByUserId: r.rec.reconciledByUserId,
      completedAt: r.rec.completedAt ? r.rec.completedAt.toISOString() : null,
    }));
  }

  async markTransactionsReconciled(
    reconciliationId: string,
    transactionIds: string[],
    client?: unknown,
  ): Promise<void> {
    if (transactionIds.length === 0) return;

    const db = this.getClient(client);
    await db
      .update(financialAccountTransactionsTable)
      .set({
        reconciled: true,
        reconciliationId,
      })
      .where(inArray(financialAccountTransactionsTable.id, transactionIds));
  }

  async getDtoById(
    id: string,
    client?: unknown,
  ): Promise<ReconciliationDto | null> {
    const db = this.getClient(client);
    const [row] = await db
      .select({
        rec: bankReconciliationsTable,
        finName: financialAccountsTable.name,
        periodName: accountingPeriodsTable.name,
      })
      .from(bankReconciliationsTable)
      .innerJoin(
        financialAccountsTable,
        eq(
          bankReconciliationsTable.financialAccountId,
          financialAccountsTable.id,
        ),
      )
      .innerJoin(
        accountingPeriodsTable,
        eq(bankReconciliationsTable.periodId, accountingPeriodsTable.id),
      )
      .where(eq(bankReconciliationsTable.id, id))
      .limit(1);

    if (!row) return null;

    return {
      id: row.rec.id,
      financialAccountId: row.rec.financialAccountId,
      financialAccountName: row.finName,
      periodId: row.rec.periodId,
      periodName: row.periodName,
      statementDate: row.rec.statementDate,
      statementEndingBalance: row.rec.statementEndingBalance,
      glEndingBalance: row.rec.glEndingBalance,
      difference: row.rec.difference,
      status: row.rec.status,
      reconciledByUserId: row.rec.reconciledByUserId,
      completedAt: row.rec.completedAt
        ? row.rec.completedAt.toISOString()
        : null,
    };
  }

  private mapToEntity(
    row: typeof bankReconciliationsTable.$inferSelect,
  ): BankReconciliation {
    return BankReconciliation.reconstitute({
      id: row.id,
      financialAccountId: row.financialAccountId,
      periodId: row.periodId,
      statementDate: row.statementDate,
      statementEndingBalance: row.statementEndingBalance,
      glEndingBalance: row.glEndingBalance,
      difference: row.difference,
      status: row.status,
      reconciledByUserId: row.reconciledByUserId,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
    });
  }
}
