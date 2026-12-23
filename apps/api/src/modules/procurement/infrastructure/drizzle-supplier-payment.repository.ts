import { eq, and, count, desc, sql, gte, lte } from "drizzle-orm";
import {
  supplierPaymentsTable,
  supplierPaymentAllocationsTable,
  purchaseInvoicesTable,
  type SupplierPaymentRow,
  type SupplierPaymentAllocationRow,
} from "../../../infrastructure/database/schema/procurement.schema.js";
import { documentSequencesTable } from "../../../infrastructure/database/schema/document-sequences.schema.js";
import { suppliersTable } from "../../../infrastructure/database/schema/suppliers.schema.js";
import { branchesTable } from "../../../infrastructure/database/schema/branches.schema.js";
import { financialAccountsTable } from "../../../infrastructure/database/schema/financial-accounts.schema.js";
import {
  type SupplierPaymentRepositoryPort,
  type ListSupplierPaymentsParams,
} from "../application/ports/supplier-payment-repository.port.js";
import { SupplierPayment } from "../domain/supplier-payment.entity.js";
import { type SupplierPaymentAllocationProps } from "../domain/supplier-payment.types.js";
import { type db } from "../../../infrastructure/database/client.js";

type DbClient = typeof db;

export class DrizzleSupplierPaymentRepository implements SupplierPaymentRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async generatePaymentNumber(
    branchCode: string,
    client?: unknown,
  ): Promise<string> {
    const db = this.getClient(client);

    const [seq] = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: branchCode.toUpperCase(),
        documentType: "SPAY",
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
    return `SPAY-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string, client?: unknown): Promise<SupplierPayment | null> {
    const db = this.getClient(client);

    const [row] = await db
      .select({
        payment: supplierPaymentsTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        financialAccountName: financialAccountsTable.name,
      })
      .from(supplierPaymentsTable)
      .innerJoin(
        suppliersTable,
        eq(supplierPaymentsTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(supplierPaymentsTable.branchId, branchesTable.id),
      )
      .innerJoin(
        financialAccountsTable,
        eq(supplierPaymentsTable.financialAccountId, financialAccountsTable.id),
      )
      .where(eq(supplierPaymentsTable.id, id))
      .limit(1);

    if (!row) return null;

    const allocRows = await db
      .select({
        alloc: supplierPaymentAllocationsTable,
        invoiceNumber: purchaseInvoicesTable.invoiceNumber,
      })
      .from(supplierPaymentAllocationsTable)
      .innerJoin(
        purchaseInvoicesTable,
        eq(supplierPaymentAllocationsTable.invoiceId, purchaseInvoicesTable.id),
      )
      .where(eq(supplierPaymentAllocationsTable.paymentId, id));

    return this.mapToEntity(row, allocRows);
  }

  async findByNumber(
    paymentNumber: string,
    client?: unknown,
  ): Promise<SupplierPayment | null> {
    const db = this.getClient(client);

    const [row] = await db
      .select({
        payment: supplierPaymentsTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        financialAccountName: financialAccountsTable.name,
      })
      .from(supplierPaymentsTable)
      .innerJoin(
        suppliersTable,
        eq(supplierPaymentsTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(supplierPaymentsTable.branchId, branchesTable.id),
      )
      .innerJoin(
        financialAccountsTable,
        eq(supplierPaymentsTable.financialAccountId, financialAccountsTable.id),
      )
      .where(eq(supplierPaymentsTable.paymentNumber, paymentNumber))
      .limit(1);

    if (!row) return null;

    const allocRows = await db
      .select({
        alloc: supplierPaymentAllocationsTable,
        invoiceNumber: purchaseInvoicesTable.invoiceNumber,
      })
      .from(supplierPaymentAllocationsTable)
      .innerJoin(
        purchaseInvoicesTable,
        eq(supplierPaymentAllocationsTable.invoiceId, purchaseInvoicesTable.id),
      )
      .where(eq(supplierPaymentAllocationsTable.paymentId, row.payment.id));

    return this.mapToEntity(row, allocRows);
  }

  async save(payment: SupplierPayment, client?: unknown): Promise<SupplierPayment> {
    const db = this.getClient(client);
    const json = payment.toJSON();

    await db
      .insert(supplierPaymentsTable)
      .values({
        id: json.id,
        paymentNumber: json.paymentNumber,
        supplierId: json.supplierId,
        branchId: json.branchId,
        financialAccountId: json.financialAccountId,
        amount: json.amount,
        paymentMethod: json.paymentMethod,
        transactionReference: json.transactionReference ?? null,
        paymentDate: json.paymentDate,
        journalEntryId: json.journalEntryId ?? null,
        createdAt: json.createdAt,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: supplierPaymentsTable.id,
        set: {
          transactionReference: json.transactionReference ?? null,
          journalEntryId: json.journalEntryId ?? null,
          updatedAt: json.updatedAt,
        },
      });

    // Delete existing allocations and insert fresh
    await db
      .delete(supplierPaymentAllocationsTable)
      .where(eq(supplierPaymentAllocationsTable.paymentId, json.id));

    if (json.allocations.length > 0) {
      await db.insert(supplierPaymentAllocationsTable).values(
        json.allocations.map((a: SupplierPaymentAllocationProps) => ({
          id: a.id,
          paymentId: json.id,
          invoiceId: a.invoiceId,
          allocatedAmount: a.allocatedAmount,
          createdAt: a.createdAt,
        })),
      );
    }

    return payment;
  }

  async list(
    params: ListSupplierPaymentsParams,
    client?: unknown,
  ): Promise<{ payments: SupplierPayment[]; total: number }> {
    const db = this.getClient(client);
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (params.branchId) {
      conditions.push(eq(supplierPaymentsTable.branchId, params.branchId));
    }
    if (params.supplierId) {
      conditions.push(eq(supplierPaymentsTable.supplierId, params.supplierId));
    }
    if (params.startDate) {
      conditions.push(gte(supplierPaymentsTable.paymentDate, params.startDate));
    }
    if (params.endDate) {
      conditions.push(lte(supplierPaymentsTable.paymentDate, params.endDate));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ total: count() })
      .from(supplierPaymentsTable)
      .where(whereClause);

    const total = Number(countResult?.total ?? 0);

    const rows = await db
      .select({
        payment: supplierPaymentsTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        financialAccountName: financialAccountsTable.name,
      })
      .from(supplierPaymentsTable)
      .innerJoin(
        suppliersTable,
        eq(supplierPaymentsTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(supplierPaymentsTable.branchId, branchesTable.id),
      )
      .innerJoin(
        financialAccountsTable,
        eq(supplierPaymentsTable.financialAccountId, financialAccountsTable.id),
      )
      .where(whereClause)
      .orderBy(desc(supplierPaymentsTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (rows.length === 0) {
      return { payments: [], total };
    }

    const paymentIds = rows.map((r) => r.payment.id);
    const allAllocs = await db
      .select({
        alloc: supplierPaymentAllocationsTable,
        invoiceNumber: purchaseInvoicesTable.invoiceNumber,
      })
      .from(supplierPaymentAllocationsTable)
      .innerJoin(
        purchaseInvoicesTable,
        eq(supplierPaymentAllocationsTable.invoiceId, purchaseInvoicesTable.id),
      )
      .where(
        sql`${supplierPaymentAllocationsTable.paymentId} IN ${paymentIds}`,
      );

    const allocsByPaymentId = new Map<
      string,
      Array<{ alloc: SupplierPaymentAllocationRow; invoiceNumber: string }>
    >();
    for (const allocRow of allAllocs) {
      const arr = allocsByPaymentId.get(allocRow.alloc.paymentId) ?? [];
      arr.push(allocRow);
      allocsByPaymentId.set(allocRow.alloc.paymentId, arr);
    }

    const payments = rows.map((r) =>
      this.mapToEntity(r, allocsByPaymentId.get(r.payment.id) ?? []),
    );

    return { payments, total };
  }

  private mapToEntity(
    row: {
      payment: SupplierPaymentRow;
      supplierName: string;
      branchName: string;
      financialAccountName: string;
    },
    allocRows: Array<{
      alloc: SupplierPaymentAllocationRow;
      invoiceNumber: string;
    }>,
  ): SupplierPayment {
    const allocations: SupplierPaymentAllocationProps[] = allocRows.map(
      (r) => ({
        id: r.alloc.id,
        paymentId: r.alloc.paymentId,
        invoiceId: r.alloc.invoiceId,
        invoiceNumber: r.invoiceNumber,
        allocatedAmount: r.alloc.allocatedAmount,
        createdAt: r.alloc.createdAt,
      }),
    );

    return new SupplierPayment({
      id: row.payment.id,
      paymentNumber: row.payment.paymentNumber,
      supplierId: row.payment.supplierId,
      supplierName: row.supplierName,
      branchId: row.payment.branchId,
      branchName: row.branchName,
      financialAccountId: row.payment.financialAccountId,
      financialAccountName: row.financialAccountName,
      amount: row.payment.amount,
      paymentMethod: row.payment.paymentMethod,
      transactionReference: row.payment.transactionReference,
      paymentDate: row.payment.paymentDate,
      journalEntryId: row.payment.journalEntryId,
      allocations,
      createdAt: row.payment.createdAt,
      updatedAt: row.payment.updatedAt,
    });
  }
}
