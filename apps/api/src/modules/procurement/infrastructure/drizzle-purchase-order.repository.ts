import { eq, and, count, desc, sql, inArray } from "drizzle-orm";
import {
  purchaseOrdersTable,
  purchaseOrderLinesTable,
  type PurchaseOrderRow,
  type PurchaseOrderLineRow,
} from "../../../infrastructure/database/schema/procurement.schema.js";
import { documentSequencesTable } from "../../../infrastructure/database/schema/document-sequences.schema.js";
import { suppliersTable } from "../../../infrastructure/database/schema/suppliers.schema.js";
import { branchesTable } from "../../../infrastructure/database/schema/branches.schema.js";
import { usersTable } from "../../../infrastructure/database/schema/users.schema.js";
import { productVariantsTable } from "../../../infrastructure/database/schema/products.schema.js";
import {
  type PurchaseOrderRepositoryPort,
  type ListPurchaseOrdersParams,
} from "../application/ports/purchase-order-repository.port.js";
import { PurchaseOrder } from "../domain/purchase-order.entity.js";
import { type PurchaseOrderItemProps } from "../domain/purchase-order.types.js";
import { type db } from "../../../infrastructure/database/client.js";

type DbClient = typeof db;

export class DrizzlePurchaseOrderRepository implements PurchaseOrderRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async generatePoNumber(branchCode: string, client?: unknown): Promise<string> {
    const db = this.getClient(client);

    const [seq] = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: branchCode.toUpperCase(),
        documentType: "PURCHASE_ORDER",
        currentValue: 1,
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
    return `PO-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string, client?: unknown): Promise<PurchaseOrder | null> {
    const db = this.getClient(client);

    const [poRow] = await db
      .select({
        po: purchaseOrdersTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        createdByName: usersTable.fullName,
      })
      .from(purchaseOrdersTable)
      .leftJoin(
        suppliersTable,
        eq(purchaseOrdersTable.supplierId, suppliersTable.id),
      )
      .leftJoin(
        branchesTable,
        eq(purchaseOrdersTable.branchId, branchesTable.id),
      )
      .leftJoin(
        usersTable,
        eq(purchaseOrdersTable.createdByUserId, usersTable.id),
      )
      .where(eq(purchaseOrdersTable.id, id))
      .limit(1);

    if (!poRow) return null;

    const lineRows = await db
      .select({
        line: purchaseOrderLinesTable,
        variantSku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(purchaseOrderLinesTable)
      .leftJoin(
        productVariantsTable,
        eq(purchaseOrderLinesTable.variantId, productVariantsTable.id),
      )
      .where(eq(purchaseOrderLinesTable.purchaseOrderId, id));

    return this.mapToEntity(poRow.po, lineRows, {
      supplierName: poRow.supplierName ?? undefined,
      branchName: poRow.branchName ?? undefined,
      branchCode: poRow.branchCode ?? undefined,
      createdByName: poRow.createdByName ?? undefined,
    });
  }

  async findByNumber(
    poNumber: string,
    client?: unknown,
  ): Promise<PurchaseOrder | null> {
    const db = this.getClient(client);

    const [poRow] = await db
      .select({
        po: purchaseOrdersTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        createdByName: usersTable.fullName,
      })
      .from(purchaseOrdersTable)
      .leftJoin(
        suppliersTable,
        eq(purchaseOrdersTable.supplierId, suppliersTable.id),
      )
      .leftJoin(
        branchesTable,
        eq(purchaseOrdersTable.branchId, branchesTable.id),
      )
      .leftJoin(
        usersTable,
        eq(purchaseOrdersTable.createdByUserId, usersTable.id),
      )
      .where(eq(purchaseOrdersTable.poNumber, poNumber))
      .limit(1);

    if (!poRow) return null;

    const lineRows = await db
      .select({
        line: purchaseOrderLinesTable,
        variantSku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(purchaseOrderLinesTable)
      .leftJoin(
        productVariantsTable,
        eq(purchaseOrderLinesTable.variantId, productVariantsTable.id),
      )
      .where(eq(purchaseOrderLinesTable.purchaseOrderId, poRow.po.id));

    return this.mapToEntity(poRow.po, lineRows, {
      supplierName: poRow.supplierName ?? undefined,
      branchName: poRow.branchName ?? undefined,
      branchCode: poRow.branchCode ?? undefined,
      createdByName: poRow.createdByName ?? undefined,
    });
  }

  async save(po: PurchaseOrder, client?: unknown): Promise<PurchaseOrder> {
    const db = this.getClient(client);
    const json = po.toJSON();

    await db
      .insert(purchaseOrdersTable)
      .values({
        id: json.id,
        poNumber: json.poNumber,
        supplierId: json.supplierId,
        branchId: json.branchId,
        status: json.status,
        orderDate: json.orderDate,
        expectedDeliveryDate: json.expectedDeliveryDate ?? null,
        totalQuantity: json.totalQuantity,
        totalAmount: json.totalAmount,
        notes: json.notes ?? null,
        createdByUserId: json.createdByUserId ?? null,
        approvedByUserId: json.approvedByUserId ?? null,
        approvedAt: json.approvedAt ? new Date(json.approvedAt) : null,
        createdAt: json.createdAt,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: purchaseOrdersTable.id,
        set: {
          status: json.status,
          expectedDeliveryDate: json.expectedDeliveryDate ?? null,
          totalQuantity: json.totalQuantity,
          totalAmount: json.totalAmount,
          notes: json.notes ?? null,
          approvedByUserId: json.approvedByUserId ?? null,
          approvedAt: json.approvedAt ? new Date(json.approvedAt) : null,
          updatedAt: json.updatedAt,
        },
      });

    // Replace lines atomically
    await db
      .delete(purchaseOrderLinesTable)
      .where(eq(purchaseOrderLinesTable.purchaseOrderId, json.id));

    if (json.items.length > 0) {
      await db.insert(purchaseOrderLinesTable).values(
        json.items.map((item) => ({
          id: item.id,
          purchaseOrderId: json.id,
          variantId: item.variantId,
          quantityOrdered: item.quantityOrdered,
          quantityReceived: item.quantityReceived,
          crates: item.crates ?? 0,
          looseUnits: item.looseUnits ?? 0,
          unitCost: item.unitCost,
          subtotal: item.subtotal,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        })),
      );
    }

    return po;
  }

  async list(
    params: ListPurchaseOrdersParams,
    client?: unknown,
  ): Promise<{ purchaseOrders: PurchaseOrder[]; total: number }> {
    const db = this.getClient(client);
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (params.branchId) {
      conditions.push(eq(purchaseOrdersTable.branchId, params.branchId));
    }
    if (params.supplierId) {
      conditions.push(eq(purchaseOrdersTable.supplierId, params.supplierId));
    }
    if (params.status) {
      conditions.push(
        eq(
          purchaseOrdersTable.status,
          params.status as typeof purchaseOrdersTable.$inferSelect.status,
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ total: count() })
      .from(purchaseOrdersTable)
      .where(whereClause);

    const poRows = await db
      .select({
        po: purchaseOrdersTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        createdByName: usersTable.fullName,
      })
      .from(purchaseOrdersTable)
      .leftJoin(
        suppliersTable,
        eq(purchaseOrdersTable.supplierId, suppliersTable.id),
      )
      .leftJoin(
        branchesTable,
        eq(purchaseOrdersTable.branchId, branchesTable.id),
      )
      .leftJoin(
        usersTable,
        eq(purchaseOrdersTable.createdByUserId, usersTable.id),
      )
      .where(whereClause)
      .orderBy(desc(purchaseOrdersTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (poRows.length === 0) {
      return { purchaseOrders: [], total: Number(countResult?.total ?? 0) };
    }

    const poIds = poRows.map((r) => r.po.id);

    const allLines = await db
      .select({
        line: purchaseOrderLinesTable,
        variantSku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(purchaseOrderLinesTable)
      .leftJoin(
        productVariantsTable,
        eq(purchaseOrderLinesTable.variantId, productVariantsTable.id),
      )
      .where(inArray(purchaseOrderLinesTable.purchaseOrderId, poIds));

    const linesByPoId = new Map<string, typeof allLines>();
    for (const l of allLines) {
      const existing = linesByPoId.get(l.line.purchaseOrderId) ?? [];
      existing.push(l);
      linesByPoId.set(l.line.purchaseOrderId, existing);
    }

    const purchaseOrders = poRows.map((r) =>
      this.mapToEntity(r.po, linesByPoId.get(r.po.id) ?? [], {
        supplierName: r.supplierName ?? undefined,
        branchName: r.branchName ?? undefined,
        branchCode: r.branchCode ?? undefined,
        createdByName: r.createdByName ?? undefined,
      }),
    );

    return {
      purchaseOrders,
      total: Number(countResult?.total ?? 0),
    };
  }

  private mapToEntity(
    poRow: PurchaseOrderRow,
    lineRows: Array<{
      line: PurchaseOrderLineRow;
      variantSku?: string | null;
      variantName?: string | null;
    }>,
    meta?: {
      supplierName?: string;
      branchName?: string;
      branchCode?: string;
      createdByName?: string;
    },
  ): PurchaseOrder {
    const items: PurchaseOrderItemProps[] = lineRows.map((r) => ({
      id: r.line.id,
      purchaseOrderId: r.line.purchaseOrderId,
      variantId: r.line.variantId,
      variantSku: r.variantSku ?? undefined,
      variantName: r.variantName ?? undefined,
      quantityOrdered: r.line.quantityOrdered,
      quantityReceived: r.line.quantityReceived,
      crates: r.line.crates,
      looseUnits: r.line.looseUnits,
      unitCost: r.line.unitCost,
      subtotal: r.line.subtotal,
      createdAt: r.line.createdAt,
      updatedAt: r.line.updatedAt,
    }));

    return new PurchaseOrder({
      id: poRow.id,
      poNumber: poRow.poNumber,
      supplierId: poRow.supplierId,
      supplierName: meta?.supplierName,
      branchId: poRow.branchId,
      branchName: meta?.branchName,
      branchCode: meta?.branchCode,
      status: poRow.status,
      orderDate: poRow.orderDate,
      expectedDeliveryDate: poRow.expectedDeliveryDate,
      totalQuantity: poRow.totalQuantity,
      totalAmount: poRow.totalAmount,
      notes: poRow.notes,
      createdByUserId: poRow.createdByUserId,
      createdByName: meta?.createdByName,
      approvedByUserId: poRow.approvedByUserId,
      approvedAt: poRow.approvedAt?.toISOString() ?? null,
      items,
      createdAt: poRow.createdAt,
      updatedAt: poRow.updatedAt,
    });
  }
}
