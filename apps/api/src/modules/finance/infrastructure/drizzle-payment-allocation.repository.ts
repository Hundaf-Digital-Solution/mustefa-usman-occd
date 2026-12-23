import { eq } from "drizzle-orm";
import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import {
  paymentAllocationsTable,
  salesTable,
  paymentsTable,
} from "../../../infrastructure/database/schema/index.js";
import {
  type PaymentAllocationRepositoryPort,
  type SavedPaymentAllocation,
} from "../application/ports/payment-allocation.repository.port.js";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class DrizzlePaymentAllocationRepository implements PaymentAllocationRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async saveAllocations(
    allocations: Array<{
      paymentId: string;
      saleId: string;
      allocatedAmount: string;
    }>,
    client?: unknown,
  ): Promise<void> {
    if (allocations.length === 0) return;
    const db = this.getClient(client);

    await db.insert(paymentAllocationsTable).values(
      allocations.map((a) => ({
        paymentId: a.paymentId,
        saleId: a.saleId,
        allocatedAmount: a.allocatedAmount,
      })),
    );
  }

  async findByPaymentId(
    paymentId: string,
    client?: unknown,
  ): Promise<SavedPaymentAllocation[]> {
    const db = this.getClient(client);

    const rows = await db
      .select({
        id: paymentAllocationsTable.id,
        paymentId: paymentAllocationsTable.paymentId,
        saleId: paymentAllocationsTable.saleId,
        saleNumber: salesTable.saleNumber,
        allocatedAmount: paymentAllocationsTable.allocatedAmount,
        allocatedAt: paymentAllocationsTable.allocatedAt,
      })
      .from(paymentAllocationsTable)
      .innerJoin(salesTable, eq(paymentAllocationsTable.saleId, salesTable.id))
      .where(eq(paymentAllocationsTable.paymentId, paymentId));

    return rows.map((r) => ({
      id: r.id,
      paymentId: r.paymentId,
      saleId: r.saleId,
      saleNumber: r.saleNumber,
      allocatedAmount: r.allocatedAmount,
      allocatedAt: r.allocatedAt,
    }));
  }

  async findBySaleId(
    saleId: string,
    client?: unknown,
  ): Promise<SavedPaymentAllocation[]> {
    const db = this.getClient(client);

    const rows = await db
      .select({
        id: paymentAllocationsTable.id,
        paymentId: paymentAllocationsTable.paymentId,
        paymentNumber: paymentsTable.paymentNumber,
        saleId: paymentAllocationsTable.saleId,
        allocatedAmount: paymentAllocationsTable.allocatedAmount,
        allocatedAt: paymentAllocationsTable.allocatedAt,
      })
      .from(paymentAllocationsTable)
      .innerJoin(
        paymentsTable,
        eq(paymentAllocationsTable.paymentId, paymentsTable.id),
      )
      .where(eq(paymentAllocationsTable.saleId, saleId));

    return rows.map((r) => ({
      id: r.id,
      paymentId: r.paymentId,
      saleId: r.saleId,
      paymentNumber: r.paymentNumber,
      allocatedAmount: r.allocatedAmount,
      allocatedAt: r.allocatedAt,
    }));
  }
}
