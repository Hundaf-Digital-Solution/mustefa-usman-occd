import { eq, and, count, desc, asc, gte, lte, sql } from "drizzle-orm";
import {
  paymentsTable,
  PaymentRow,
} from "../../../infrastructure/database/schema/payments.schema.js";
import { documentSequencesTable } from "../../../infrastructure/database/schema/document-sequences.schema.js";
import {
  PaymentRepositoryPort,
  ListPaymentsParams,
} from "../application/ports/payment-repository.port.js";
import { Payment } from "../domain/payment.entity.js";
import { type DbClient } from "./sales-infrastructure.types.js";

export class DrizzlePaymentRepository implements PaymentRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async findById(id: string, client?: unknown): Promise<Payment | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByPaymentNumber(
    paymentNumber: string,
    client?: unknown,
  ): Promise<Payment | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(paymentsTable)
      .where(eq(paymentsTable.paymentNumber, paymentNumber.trim()))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async list(
    params: ListPaymentsParams,
    client?: unknown,
  ): Promise<{ payments: Payment[]; total: number }> {
    const db = this.getClient(client);
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (params.branchId) {
      conditions.push(eq(paymentsTable.branchId, params.branchId));
    }
    if (params.customerId) {
      conditions.push(eq(paymentsTable.customerId, params.customerId));
    }
    if (params.saleId) {
      conditions.push(eq(paymentsTable.saleId, params.saleId));
    }
    if (params.paymentMethod) {
      conditions.push(eq(paymentsTable.paymentMethod, params.paymentMethod));
    }
    if (params.startDate) {
      conditions.push(
        gte(paymentsTable.paymentDate, new Date(params.startDate)),
      );
    }
    if (params.endDate) {
      conditions.push(lte(paymentsTable.paymentDate, new Date(params.endDate)));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ total: count() })
      .from(paymentsTable)
      .where(whereClause);

    const total = countResult?.total || 0;

    const orderCol =
      params.sortBy === "amount"
        ? paymentsTable.amount
        : paymentsTable.paymentDate;

    const orderDirection =
      params.sortOrder === "asc" ? asc(orderCol) : desc(orderCol);

    const rows = await db
      .select()
      .from(paymentsTable)
      .where(whereClause)
      .orderBy(orderDirection)
      .limit(limit)
      .offset(offset);

    return {
      payments: rows.map((r) => this.mapToEntity(r)),
      total,
    };
  }

  async save(payment: Payment, client?: unknown): Promise<Payment> {
    const db = this.getClient(client);
    const json = payment.toJSON();

    await db
      .insert(paymentsTable)
      .values({
        id: json.id,
        paymentNumber: json.paymentNumber,
        saleId: json.saleId,
        customerId: json.customerId,
        branchId: json.branchId,
        receivedByUserId: json.receivedByUserId,
        amount: json.amount,
        paymentMethod: json.paymentMethod,
        transactionReference: json.transactionReference,
        notes: json.notes,
        paymentDate: json.paymentDate ?? new Date(),
        createdAt: json.createdAt ?? new Date(),
      })
      .onConflictDoUpdate({
        target: [paymentsTable.id],
        set: {
          amount: json.amount,
          paymentMethod: json.paymentMethod,
          transactionReference: json.transactionReference,
          notes: json.notes,
        },
      });

    return payment;
  }

  async generateNextPaymentNumber(
    branchCode: string,
    client?: unknown,
  ): Promise<string> {
    const db = this.getClient(client);
    const cleanBranch = branchCode
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 4)
      .toUpperCase();
    const prefix = `PAY-${cleanBranch}-`;

    const result = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: cleanBranch,
        documentType: "PAYMENT",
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

    const nextSeq = (result[0]?.currentValue ?? 1).toString().padStart(4, "0");
    return `${prefix}${nextSeq}`;
  }

  private mapToEntity(row: PaymentRow): Payment {
    return new Payment({
      id: row.id,
      paymentNumber: row.paymentNumber,
      saleId: row.saleId,
      customerId: row.customerId,
      branchId: row.branchId,
      receivedByUserId: row.receivedByUserId,
      amount: row.amount,
      paymentMethod: row.paymentMethod,
      transactionReference: row.transactionReference,
      notes: row.notes,
      paymentDate: row.paymentDate,
      createdAt: row.createdAt,
    });
  }
}
