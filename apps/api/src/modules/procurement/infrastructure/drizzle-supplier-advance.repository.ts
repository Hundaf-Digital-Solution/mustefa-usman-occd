import { eq, and, sql } from "drizzle-orm";
import {
  supplierAdvancesTable,
  supplierAdvanceApplicationsTable,
  type SupplierAdvanceRow,
} from "../../../infrastructure/database/schema/procurement.schema.js";
import { documentSequencesTable } from "../../../infrastructure/database/schema/document-sequences.schema.js";
import { suppliersTable } from "../../../infrastructure/database/schema/suppliers.schema.js";
import { branchesTable } from "../../../infrastructure/database/schema/branches.schema.js";
import {
  type SupplierAdvanceRepositoryPort,
  type SaveSupplierAdvanceApplicationParams,
} from "../application/ports/supplier-advance-repository.port.js";
import { SupplierAdvance } from "../domain/supplier-advance.entity.js";
import { type db } from "../../../infrastructure/database/client.js";

type DbClient = typeof db;

export class DrizzleSupplierAdvanceRepository implements SupplierAdvanceRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async generateAdvanceNumber(
    branchCode: string,
    client?: unknown,
  ): Promise<string> {
    const db = this.getClient(client);

    const [seq] = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: branchCode.toUpperCase(),
        documentType: "SADV",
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

    const padded = String(seq?.currentValue ?? 1).padStart(5, "0");
    return `SADV-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string, client?: unknown): Promise<SupplierAdvance | null> {
    const db = this.getClient(client);

    const [row] = await db
      .select({
        advance: supplierAdvancesTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
      })
      .from(supplierAdvancesTable)
      .innerJoin(
        suppliersTable,
        eq(supplierAdvancesTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(supplierAdvancesTable.branchId, branchesTable.id),
      )
      .where(eq(supplierAdvancesTable.id, id))
      .limit(1);

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async save(advance: SupplierAdvance, client?: unknown): Promise<SupplierAdvance> {
    const db = this.getClient(client);
    const json = advance.toJSON();

    await db
      .insert(supplierAdvancesTable)
      .values({
        id: json.id,
        advanceNumber: json.advanceNumber,
        supplierId: json.supplierId,
        branchId: json.branchId,
        paymentId: json.paymentId,
        initialAmount: json.initialAmount,
        consumedAmount: json.consumedAmount,
        remainingAmount: json.remainingAmount,
        status: json.status,
        createdAt: json.createdAt,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: supplierAdvancesTable.id,
        set: {
          consumedAmount: json.consumedAmount,
          remainingAmount: json.remainingAmount,
          status: json.status,
          updatedAt: json.updatedAt,
        },
      });

    return advance;
  }

  async saveApplication(
    params: SaveSupplierAdvanceApplicationParams,
    client?: unknown,
  ): Promise<void> {
    const db = this.getClient(client);

    await db.insert(supplierAdvanceApplicationsTable).values({
      id: params.id ?? crypto.randomUUID(),
      advanceId: params.advanceId,
      invoiceId: params.invoiceId,
      appliedAmount: params.appliedAmount,
      journalEntryId: params.journalEntryId ?? null,
      createdAt: params.createdAt ?? new Date(),
    });
  }

  async listActiveBySupplier(
    supplierId: string,
    client?: unknown,
  ): Promise<SupplierAdvance[]> {
    const db = this.getClient(client);

    const rows = await db
      .select({
        advance: supplierAdvancesTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
      })
      .from(supplierAdvancesTable)
      .innerJoin(
        suppliersTable,
        eq(supplierAdvancesTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(supplierAdvancesTable.branchId, branchesTable.id),
      )
      .where(
        and(
          eq(supplierAdvancesTable.supplierId, supplierId),
          eq(supplierAdvancesTable.status, "ACTIVE"),
        ),
      )
      .orderBy(supplierAdvancesTable.createdAt);

    return rows.map((r) => this.mapToEntity(r));
  }

  private mapToEntity(row: {
    advance: SupplierAdvanceRow;
    supplierName: string;
    branchName: string;
  }): SupplierAdvance {
    return new SupplierAdvance({
      id: row.advance.id,
      advanceNumber: row.advance.advanceNumber,
      supplierId: row.advance.supplierId,
      supplierName: row.supplierName,
      branchId: row.advance.branchId,
      branchName: row.branchName,
      paymentId: row.advance.paymentId,
      initialAmount: row.advance.initialAmount,
      consumedAmount: row.advance.consumedAmount,
      remainingAmount: row.advance.remainingAmount,
      status: row.advance.status,
      createdAt: row.advance.createdAt,
      updatedAt: row.advance.updatedAt,
    });
  }
}
