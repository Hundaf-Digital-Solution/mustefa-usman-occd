import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { FinancialTransfer } from "../domain/financial-transfer.entity.js";
import { type FinancialTransferRepositoryPort } from "../application/ports/financial-transfer.repository.port.js";
import {
  financialTransfersTable,
  financialAccountsTable,
  documentSequencesTable,
} from "../../../infrastructure/database/schema/index.js";
import { eq, sql, desc } from "drizzle-orm";
import { type FinancialTransferDto } from "@occd/contracts";
import { alias } from "drizzle-orm/pg-core";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class DrizzleFinancialTransferRepository implements FinancialTransferRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async save(
    transfer: FinancialTransfer,
    client?: unknown,
  ): Promise<FinancialTransfer> {
    const db = this.getClient(client);

    await db
      .insert(financialTransfersTable)
      .values({
        id: transfer.id,
        transferNumber: transfer.transferNumber,
        sourceAccountId: transfer.sourceAccountId,
        destinationAccountId: transfer.destinationAccountId,
        amount: transfer.amount,
        transferDate: transfer.transferDate,
        referenceNumber: transfer.referenceNumber ?? null,
        journalEntryId: transfer.journalEntryId,
        status: transfer.status,
        performedByUserId: transfer.performedByUserId,
        createdAt: transfer.createdAt,
      })
      .onConflictDoUpdate({
        target: financialTransfersTable.id,
        set: {
          status: transfer.status,
        },
      });

    return transfer;
  }

  async findById(
    id: string,
    client?: unknown,
  ): Promise<FinancialTransfer | null> {
    const db = this.getClient(client);
    const [row] = await db
      .select()
      .from(financialTransfersTable)
      .where(eq(financialTransfersTable.id, id))
      .limit(1);

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async generateNextTransferNumber(client?: unknown): Promise<string> {
    const db = this.getClient(client);
    const prefix = "TRF-";

    const result = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: "CENTRAL",
        documentType: "TRANSFER",
        currentValue: 1,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          documentSequencesTable.branchCode,
          documentSequencesTable.documentType,
        ],
        set: {
          currentValue: sql`${documentSequencesTable.currentValue} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning({ currentValue: documentSequencesTable.currentValue });

    const seq = result[0]?.currentValue ?? 1;
    return `${prefix}${seq.toString().padStart(6, "0")}`;
  }

  async list(
    params: { limit?: number; offset?: number },
    client?: unknown,
  ): Promise<{ transfers: FinancialTransferDto[]; total: number }> {
    const db = this.getClient(client);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(financialTransfersTable);

    const total = Number(countResult?.count ?? 0);
    if (total === 0) {
      return { transfers: [], total: 0 };
    }

    const sourceAccount = alias(financialAccountsTable, "source_fin");
    const destAccount = alias(financialAccountsTable, "dest_fin");

    const limit = params.limit ?? 20;
    const offset = params.offset ?? 0;

    const rows = await db
      .select({
        transfer: financialTransfersTable,
        sourceName: sourceAccount.name,
        destName: destAccount.name,
      })
      .from(financialTransfersTable)
      .innerJoin(
        sourceAccount,
        eq(financialTransfersTable.sourceAccountId, sourceAccount.id),
      )
      .innerJoin(
        destAccount,
        eq(financialTransfersTable.destinationAccountId, destAccount.id),
      )
      .orderBy(desc(financialTransfersTable.createdAt))
      .limit(limit)
      .offset(offset);

    const transfers: FinancialTransferDto[] = rows.map((r) => ({
      id: r.transfer.id,
      transferNumber: r.transfer.transferNumber,
      sourceAccountId: r.transfer.sourceAccountId,
      sourceAccountName: r.sourceName,
      destinationAccountId: r.transfer.destinationAccountId,
      destinationAccountName: r.destName,
      amount: r.transfer.amount,
      transferDate: r.transfer.transferDate,
      referenceNumber: r.transfer.referenceNumber,
      journalEntryId: r.transfer.journalEntryId ?? "",
      status: r.transfer.status,
      performedByUserId: r.transfer.performedByUserId,
      createdAt: r.transfer.createdAt.toISOString(),
    }));

    return { transfers, total };
  }

  async getDtoById(
    id: string,
    client?: unknown,
  ): Promise<FinancialTransferDto | null> {
    const db = this.getClient(client);
    const sourceAccount = alias(financialAccountsTable, "source_fin");
    const destAccount = alias(financialAccountsTable, "dest_fin");

    const [row] = await db
      .select({
        transfer: financialTransfersTable,
        sourceName: sourceAccount.name,
        destName: destAccount.name,
      })
      .from(financialTransfersTable)
      .innerJoin(
        sourceAccount,
        eq(financialTransfersTable.sourceAccountId, sourceAccount.id),
      )
      .innerJoin(
        destAccount,
        eq(financialTransfersTable.destinationAccountId, destAccount.id),
      )
      .where(eq(financialTransfersTable.id, id))
      .limit(1);

    if (!row) return null;

    return {
      id: row.transfer.id,
      transferNumber: row.transfer.transferNumber,
      sourceAccountId: row.transfer.sourceAccountId,
      sourceAccountName: row.sourceName,
      destinationAccountId: row.transfer.destinationAccountId,
      destinationAccountName: row.destName,
      amount: row.transfer.amount,
      transferDate: row.transfer.transferDate,
      referenceNumber: row.transfer.referenceNumber,
      journalEntryId: row.transfer.journalEntryId ?? "",
      status: row.transfer.status,
      performedByUserId: row.transfer.performedByUserId,
      createdAt: row.transfer.createdAt.toISOString(),
    };
  }

  private mapToEntity(
    row: typeof financialTransfersTable.$inferSelect,
  ): FinancialTransfer {
    return FinancialTransfer.reconstitute({
      id: row.id,
      transferNumber: row.transferNumber,
      sourceAccountId: row.sourceAccountId,
      destinationAccountId: row.destinationAccountId,
      amount: row.amount,
      transferDate: row.transferDate,
      referenceNumber: row.referenceNumber,
      journalEntryId: row.journalEntryId ?? "",
      status: row.status,
      performedByUserId: row.performedByUserId,
      createdAt: row.createdAt,
    });
  }
}
