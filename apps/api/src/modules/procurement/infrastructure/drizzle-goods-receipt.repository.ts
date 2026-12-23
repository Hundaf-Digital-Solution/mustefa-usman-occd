import { eq, and, count, desc, sql, inArray } from "drizzle-orm";
import {
  goodsReceiptsTable,
  goodsReceiptLinesTable,
  type GoodsReceiptRow,
  type GoodsReceiptLineRow,
} from "../../../infrastructure/database/schema/procurement.schema.js";
import { documentSequencesTable } from "../../../infrastructure/database/schema/document-sequences.schema.js";
import { suppliersTable } from "../../../infrastructure/database/schema/suppliers.schema.js";
import { branchesTable } from "../../../infrastructure/database/schema/branches.schema.js";
import { usersTable } from "../../../infrastructure/database/schema/users.schema.js";
import { productVariantsTable } from "../../../infrastructure/database/schema/products.schema.js";
import {
  type GoodsReceiptRepositoryPort,
  type ListGoodsReceiptsParams,
} from "../application/ports/goods-receipt-repository.port.js";
import { GoodsReceipt } from "../domain/goods-receipt.entity.js";
import { type GoodsReceiptItemProps } from "../domain/goods-receipt.types.js";
import { type db } from "../../../infrastructure/database/client.js";

type DbClient = typeof db;

export class DrizzleGoodsReceiptRepository implements GoodsReceiptRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async generateGrnNumber(branchCode: string, client?: unknown): Promise<string> {
    const db = this.getClient(client);

    const [seq] = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: branchCode.toUpperCase(),
        documentType: "GOODS_RECEIPT",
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
    return `GRN-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string, client?: unknown): Promise<GoodsReceipt | null> {
    const db = this.getClient(client);

    const [grnRow] = await db
      .select({
        grn: goodsReceiptsTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        receivedByName: usersTable.fullName,
      })
      .from(goodsReceiptsTable)
      .leftJoin(
        suppliersTable,
        eq(goodsReceiptsTable.supplierId, suppliersTable.id),
      )
      .leftJoin(
        branchesTable,
        eq(goodsReceiptsTable.branchId, branchesTable.id),
      )
      .leftJoin(
        usersTable,
        eq(goodsReceiptsTable.receivedByUserId, usersTable.id),
      )
      .where(eq(goodsReceiptsTable.id, id))
      .limit(1);

    if (!grnRow) return null;

    const lineRows = await db
      .select({
        line: goodsReceiptLinesTable,
        variantSku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(goodsReceiptLinesTable)
      .leftJoin(
        productVariantsTable,
        eq(goodsReceiptLinesTable.variantId, productVariantsTable.id),
      )
      .where(eq(goodsReceiptLinesTable.goodsReceiptId, id));

    return this.mapToEntity(grnRow.grn, lineRows, {
      supplierName: grnRow.supplierName ?? undefined,
      branchName: grnRow.branchName ?? undefined,
      branchCode: grnRow.branchCode ?? undefined,
      receivedByName: grnRow.receivedByName ?? undefined,
    });
  }

  async findByNumber(
    grnNumber: string,
    client?: unknown,
  ): Promise<GoodsReceipt | null> {
    const db = this.getClient(client);

    const [grnRow] = await db
      .select({
        grn: goodsReceiptsTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        receivedByName: usersTable.fullName,
      })
      .from(goodsReceiptsTable)
      .leftJoin(
        suppliersTable,
        eq(goodsReceiptsTable.supplierId, suppliersTable.id),
      )
      .leftJoin(
        branchesTable,
        eq(goodsReceiptsTable.branchId, branchesTable.id),
      )
      .leftJoin(
        usersTable,
        eq(goodsReceiptsTable.receivedByUserId, usersTable.id),
      )
      .where(eq(goodsReceiptsTable.grnNumber, grnNumber))
      .limit(1);

    if (!grnRow) return null;

    const lineRows = await db
      .select({
        line: goodsReceiptLinesTable,
        variantSku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(goodsReceiptLinesTable)
      .leftJoin(
        productVariantsTable,
        eq(goodsReceiptLinesTable.variantId, productVariantsTable.id),
      )
      .where(eq(goodsReceiptLinesTable.goodsReceiptId, grnRow.grn.id));

    return this.mapToEntity(grnRow.grn, lineRows, {
      supplierName: grnRow.supplierName ?? undefined,
      branchName: grnRow.branchName ?? undefined,
      branchCode: grnRow.branchCode ?? undefined,
      receivedByName: grnRow.receivedByName ?? undefined,
    });
  }

  async save(grn: GoodsReceipt, client?: unknown): Promise<GoodsReceipt> {
    const db = this.getClient(client);
    const json = grn.toJSON();

    await db
      .insert(goodsReceiptsTable)
      .values({
        id: json.id,
        grnNumber: json.grnNumber,
        purchaseOrderId: json.purchaseOrderId,
        supplierId: json.supplierId,
        branchId: json.branchId,
        supplierDeliveryNote: json.supplierDeliveryNote ?? null,
        receivedDate: json.receivedDate,
        receivedByUserId: json.receivedByUserId ?? null,
        status: json.status,
        createdAt: json.createdAt,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: goodsReceiptsTable.id,
        set: {
          supplierDeliveryNote: json.supplierDeliveryNote ?? null,
          status: json.status,
          updatedAt: json.updatedAt,
        },
      });

    // Replace lines
    await db
      .delete(goodsReceiptLinesTable)
      .where(eq(goodsReceiptLinesTable.goodsReceiptId, json.id));

    if (json.items.length > 0) {
      await db.insert(goodsReceiptLinesTable).values(
        json.items.map((item: GoodsReceiptItemProps) => ({
          id: item.id,
          goodsReceiptId: json.id,
          variantId: item.variantId,
          quantityAccepted: item.quantityAccepted,
          quantityRejected: item.quantityRejected,
          unitCost: item.unitCost,
          batchNumber: item.batchNumber ?? null,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        })),
      );
    }

    return grn;
  }

  async list(
    params: ListGoodsReceiptsParams,
    client?: unknown,
  ): Promise<{ goodsReceipts: GoodsReceipt[]; total: number }> {
    const db = this.getClient(client);
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (params.branchId) {
      conditions.push(eq(goodsReceiptsTable.branchId, params.branchId));
    }
    if (params.purchaseOrderId) {
      conditions.push(
        eq(goodsReceiptsTable.purchaseOrderId, params.purchaseOrderId),
      );
    }
    if (params.supplierId) {
      conditions.push(eq(goodsReceiptsTable.supplierId, params.supplierId));
    }
    if (params.status) {
      conditions.push(
        eq(
          goodsReceiptsTable.status,
          params.status as typeof goodsReceiptsTable.$inferSelect.status,
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ total: count() })
      .from(goodsReceiptsTable)
      .where(whereClause);

    const grnRows = await db
      .select({
        grn: goodsReceiptsTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        receivedByName: usersTable.fullName,
      })
      .from(goodsReceiptsTable)
      .leftJoin(
        suppliersTable,
        eq(goodsReceiptsTable.supplierId, suppliersTable.id),
      )
      .leftJoin(
        branchesTable,
        eq(goodsReceiptsTable.branchId, branchesTable.id),
      )
      .leftJoin(
        usersTable,
        eq(goodsReceiptsTable.receivedByUserId, usersTable.id),
      )
      .where(whereClause)
      .orderBy(desc(goodsReceiptsTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (grnRows.length === 0) {
      return { goodsReceipts: [], total: Number(countResult?.total ?? 0) };
    }

    const grnIds = grnRows.map((r) => r.grn.id);

    const allLines = await db
      .select({
        line: goodsReceiptLinesTable,
        variantSku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(goodsReceiptLinesTable)
      .leftJoin(
        productVariantsTable,
        eq(goodsReceiptLinesTable.variantId, productVariantsTable.id),
      )
      .where(inArray(goodsReceiptLinesTable.goodsReceiptId, grnIds));

    const linesByGrnId = new Map<string, typeof allLines>();
    for (const l of allLines) {
      const existing = linesByGrnId.get(l.line.goodsReceiptId) ?? [];
      existing.push(l);
      linesByGrnId.set(l.line.goodsReceiptId, existing);
    }

    const goodsReceipts = grnRows.map((r) =>
      this.mapToEntity(r.grn, linesByGrnId.get(r.grn.id) ?? [], {
        supplierName: r.supplierName ?? undefined,
        branchName: r.branchName ?? undefined,
        branchCode: r.branchCode ?? undefined,
        receivedByName: r.receivedByName ?? undefined,
      }),
    );

    return {
      goodsReceipts,
      total: Number(countResult?.total ?? 0),
    };
  }

  private mapToEntity(
    grnRow: GoodsReceiptRow,
    lineRows: Array<{
      line: GoodsReceiptLineRow;
      variantSku?: string | null;
      variantName?: string | null;
    }>,
    meta?: {
      supplierName?: string;
      branchName?: string;
      branchCode?: string;
      receivedByName?: string;
    },
  ): GoodsReceipt {
    const items: GoodsReceiptItemProps[] = lineRows.map((r) => ({
      id: r.line.id,
      goodsReceiptId: r.line.goodsReceiptId,
      variantId: r.line.variantId,
      variantSku: r.variantSku ?? undefined,
      variantName: r.variantName ?? undefined,
      quantityAccepted: r.line.quantityAccepted,
      quantityRejected: r.line.quantityRejected,
      unitCost: r.line.unitCost,
      batchNumber: r.line.batchNumber,
      createdAt: r.line.createdAt,
      updatedAt: r.line.updatedAt,
    }));

    return new GoodsReceipt({
      id: grnRow.id,
      grnNumber: grnRow.grnNumber,
      purchaseOrderId: grnRow.purchaseOrderId,
      supplierId: grnRow.supplierId,
      supplierName: meta?.supplierName,
      branchId: grnRow.branchId,
      branchName: meta?.branchName,
      branchCode: meta?.branchCode,
      supplierDeliveryNote: grnRow.supplierDeliveryNote,
      receivedDate: grnRow.receivedDate,
      receivedByUserId: grnRow.receivedByUserId,
      receivedByName: meta?.receivedByName,
      status: grnRow.status,
      items,
      createdAt: grnRow.createdAt,
      updatedAt: grnRow.updatedAt,
    });
  }
}
