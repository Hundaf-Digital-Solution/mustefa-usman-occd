import { eq, and, count, desc, asc, gte, lte, sql, gt } from "drizzle-orm";
import {
  salesTable,
  saleItemsTable,
  SaleRow,
  SaleItemRow,
} from "../../../infrastructure/database/schema/sales.schema.js";
import { documentSequencesTable } from "../../../infrastructure/database/schema/document-sequences.schema.js";
import {
  SaleRepositoryPort,
  ListSalesParams,
} from "../application/ports/sale-repository.port.js";
import { Sale } from "../domain/sale.entity.js";
import { SaleItem } from "../domain/sale-item.entity.js";
import { type PaymentStatus } from "@occd/contracts";
import { type DbClient } from "./sales-infrastructure.types.js";

export class DrizzleSaleRepository implements SaleRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async findUnpaidByCustomerIdForUpdate(
    customerId: string,
    client?: unknown,
  ): Promise<Sale[]> {
    const db = this.getClient(client);
    const saleRows = await db
      .select()
      .from(salesTable)
      .where(
        and(
          eq(salesTable.customerId, customerId),
          gt(salesTable.outstandingAmount, "0.00"),
        ),
      )
      .orderBy(asc(salesTable.createdAt))
      .for("update");

    const sales: Sale[] = [];
    for (const sRow of saleRows) {
      const itemRows = await db
        .select()
        .from(saleItemsTable)
        .where(eq(saleItemsTable.saleId, sRow.id));
      sales.push(this.mapToEntity(sRow, itemRows));
    }

    return sales;
  }

  async findById(id: string, client?: unknown): Promise<Sale | null> {
    const db = this.getClient(client);
    const saleRows = await db
      .select()
      .from(salesTable)
      .where(eq(salesTable.id, id))
      .limit(1);

    if (saleRows.length === 0) return null;

    const itemRows = await db
      .select()
      .from(saleItemsTable)
      .where(eq(saleItemsTable.saleId, id));

    return this.mapToEntity(saleRows[0]!, itemRows);
  }

  async findByIdForUpdate(id: string, client?: unknown): Promise<Sale | null> {
    const db = this.getClient(client);
    const saleRows = await db
      .select()
      .from(salesTable)
      .where(eq(salesTable.id, id))
      .for("update")
      .limit(1);

    if (saleRows.length === 0) return null;

    const itemRows = await db
      .select()
      .from(saleItemsTable)
      .where(eq(saleItemsTable.saleId, id));

    return this.mapToEntity(saleRows[0]!, itemRows);
  }

  async findBySaleNumber(
    saleNumber: string,
    client?: unknown,
  ): Promise<Sale | null> {
    const db = this.getClient(client);
    const saleRows = await db
      .select()
      .from(salesTable)
      .where(eq(salesTable.saleNumber, saleNumber.trim()))
      .limit(1);

    if (saleRows.length === 0) return null;

    const itemRows = await db
      .select()
      .from(saleItemsTable)
      .where(eq(saleItemsTable.saleId, saleRows[0]!.id));

    return this.mapToEntity(saleRows[0]!, itemRows);
  }

  async list(
    params: ListSalesParams,
    client?: unknown,
  ): Promise<{ sales: Sale[]; total: number }> {
    const db = this.getClient(client);
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (params.branchId) {
      conditions.push(eq(salesTable.branchId, params.branchId));
    }
    if (params.channel) {
      conditions.push(eq(salesTable.channel, params.channel));
    }
    if (params.customerId) {
      conditions.push(eq(salesTable.customerId, params.customerId));
    }
    if (params.driverId) {
      conditions.push(eq(salesTable.driverId, params.driverId));
    }
    if (params.vehicleId) {
      conditions.push(eq(salesTable.vehicleId, params.vehicleId));
    }
    if (params.paymentStatus) {
      conditions.push(eq(salesTable.paymentStatus, params.paymentStatus));
    }
    if (params.startDate) {
      conditions.push(gte(salesTable.createdAt, new Date(params.startDate)));
    }
    if (params.endDate) {
      conditions.push(lte(salesTable.createdAt, new Date(params.endDate)));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ total: count() })
      .from(salesTable)
      .where(whereClause);

    const total = countResult?.total || 0;

    const orderCol =
      params.sortBy === "totalAmount"
        ? salesTable.totalAmount
        : params.sortBy === "netAmount"
          ? salesTable.netAmount
          : salesTable.createdAt;

    const orderDirection =
      params.sortOrder === "asc" ? asc(orderCol) : desc(orderCol);

    const saleRows = await db
      .select()
      .from(salesTable)
      .where(whereClause)
      .orderBy(orderDirection)
      .limit(limit)
      .offset(offset);

    if (saleRows.length === 0) {
      return { sales: [], total };
    }

    // Populate items for these sales
    const sales: Sale[] = [];
    for (const sRow of saleRows) {
      const itemRows = await db
        .select()
        .from(saleItemsTable)
        .where(eq(saleItemsTable.saleId, sRow.id));
      sales.push(this.mapToEntity(sRow, itemRows));
    }

    return {
      sales,
      total,
    };
  }

  async save(sale: Sale, client?: unknown): Promise<Sale> {
    const db = this.getClient(client);
    const json = sale.toJSON();

    await db
      .insert(salesTable)
      .values({
        id: json.id,
        saleNumber: json.saleNumber,
        branchId: json.branchId,
        channel: json.channel,
        vehicleId: json.vehicleId,
        driverId: json.driverId,
        soldByUserId: json.soldByUserId,
        customerId: json.customerId,
        totalAmount: json.totalAmount,
        discountAmount: json.discountAmount,
        netAmount: json.netAmount,
        paidAmount: json.paidAmount,
        outstandingAmount: json.outstandingAmount,
        paymentStatus: json.paymentStatus,
        notes: json.notes,
        createdAt: json.createdAt,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: [salesTable.id],
        set: {
          paidAmount: json.paidAmount,
          outstandingAmount: json.outstandingAmount,
          paymentStatus: json.paymentStatus,
          notes: json.notes,
          updatedAt: json.updatedAt,
        },
      });

    // Replace lines atomically
    await db.delete(saleItemsTable).where(eq(saleItemsTable.saleId, json.id));

    if (json.items && json.items.length > 0) {
      await db.insert(saleItemsTable).values(
        json.items.map((item) => ({
          id: item.id,
          saleId: json.id,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
          createdAt: item.createdAt ?? new Date(),
        })),
      );
    }

    return sale;
  }

  async generateNextSaleNumber(
    branchCode: string,
    client?: unknown,
  ): Promise<string> {
    const db = this.getClient(client);
    const cleanBranch = branchCode
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 4)
      .toUpperCase();
    const prefix = `SAL-${cleanBranch}-`;

    const result = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: cleanBranch,
        documentType: "SALE",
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

  private mapToEntity(row: SaleRow, itemRows: SaleItemRow[]): Sale {
    const items = itemRows.map(
      (i) =>
        new SaleItem({
          id: i.id,
          saleId: i.saleId,
          variantId: i.variantId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          subtotal: i.subtotal,
          createdAt: i.createdAt,
        }),
    );

    return new Sale(
      {
        id: row.id,
        saleNumber: row.saleNumber,
        branchId: row.branchId,
        channel: row.channel,
        vehicleId: row.vehicleId,
        driverId: row.driverId,
        soldByUserId: row.soldByUserId,
        customerId: row.customerId,
        totalAmount: row.totalAmount,
        discountAmount: row.discountAmount,
        netAmount: row.netAmount,
        paidAmount: row.paidAmount,
        outstandingAmount: row.outstandingAmount,
        paymentStatus: row.paymentStatus as PaymentStatus,
        notes: row.notes,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
      items,
    );
  }
}
