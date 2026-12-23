import { eq, and, count, desc, sql, gte, lte } from "drizzle-orm";
import {
  purchaseInvoicesTable,
  purchaseInvoiceLinesTable,
  goodsReceiptsTable,
  type PurchaseInvoiceRow,
  type PurchaseInvoiceLineRow,
} from "../../../infrastructure/database/schema/procurement.schema.js";
import { documentSequencesTable } from "../../../infrastructure/database/schema/document-sequences.schema.js";
import { suppliersTable } from "../../../infrastructure/database/schema/suppliers.schema.js";
import { branchesTable } from "../../../infrastructure/database/schema/branches.schema.js";
import { productVariantsTable } from "../../../infrastructure/database/schema/products.schema.js";
import {
  type PurchaseInvoiceRepositoryPort,
  type ListPurchaseInvoicesParams,
} from "../application/ports/purchase-invoice-repository.port.js";
import { PurchaseInvoice } from "../domain/purchase-invoice.entity.js";
import { type PurchaseInvoiceItemProps } from "../domain/purchase-invoice.types.js";
import { type db } from "../../../infrastructure/database/client.js";

type DbClient = typeof db;

export class DrizzlePurchaseInvoiceRepository implements PurchaseInvoiceRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async generateInvoiceNumber(
    branchCode: string,
    client?: unknown,
  ): Promise<string> {
    const db = this.getClient(client);

    const [seq] = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: branchCode.toUpperCase(),
        documentType: "PINV",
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
    return `PINV-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(id: string, client?: unknown): Promise<PurchaseInvoice | null> {
    const db = this.getClient(client);

    const [invRow] = await db
      .select({
        inv: purchaseInvoicesTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        grnNumber: goodsReceiptsTable.grnNumber,
      })
      .from(purchaseInvoicesTable)
      .innerJoin(
        suppliersTable,
        eq(purchaseInvoicesTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(purchaseInvoicesTable.branchId, branchesTable.id),
      )
      .leftJoin(
        goodsReceiptsTable,
        eq(purchaseInvoicesTable.goodsReceiptId, goodsReceiptsTable.id),
      )
      .where(eq(purchaseInvoicesTable.id, id))
      .limit(1);

    if (!invRow) return null;

    const lineRows = await db
      .select({
        line: purchaseInvoiceLinesTable,
        sku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(purchaseInvoiceLinesTable)
      .innerJoin(
        productVariantsTable,
        eq(purchaseInvoiceLinesTable.variantId, productVariantsTable.id),
      )
      .where(eq(purchaseInvoiceLinesTable.purchaseInvoiceId, id));

    return this.mapToEntity(invRow, lineRows);
  }

  async findByNumber(
    invoiceNumber: string,
    client?: unknown,
  ): Promise<PurchaseInvoice | null> {
    const db = this.getClient(client);

    const [invRow] = await db
      .select({
        inv: purchaseInvoicesTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        grnNumber: goodsReceiptsTable.grnNumber,
      })
      .from(purchaseInvoicesTable)
      .innerJoin(
        suppliersTable,
        eq(purchaseInvoicesTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(purchaseInvoicesTable.branchId, branchesTable.id),
      )
      .leftJoin(
        goodsReceiptsTable,
        eq(purchaseInvoicesTable.goodsReceiptId, goodsReceiptsTable.id),
      )
      .where(eq(purchaseInvoicesTable.invoiceNumber, invoiceNumber))
      .limit(1);

    if (!invRow) return null;

    const lineRows = await db
      .select({
        line: purchaseInvoiceLinesTable,
        sku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(purchaseInvoiceLinesTable)
      .innerJoin(
        productVariantsTable,
        eq(purchaseInvoiceLinesTable.variantId, productVariantsTable.id),
      )
      .where(eq(purchaseInvoiceLinesTable.purchaseInvoiceId, invRow.inv.id));

    return this.mapToEntity(invRow, lineRows);
  }

  async findBySupplierInvoiceNumber(
    supplierId: string,
    supplierInvoiceNumber: string,
    client?: unknown,
  ): Promise<PurchaseInvoice | null> {
    const db = this.getClient(client);

    const [invRow] = await db
      .select({
        inv: purchaseInvoicesTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        grnNumber: goodsReceiptsTable.grnNumber,
      })
      .from(purchaseInvoicesTable)
      .innerJoin(
        suppliersTable,
        eq(purchaseInvoicesTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(purchaseInvoicesTable.branchId, branchesTable.id),
      )
      .leftJoin(
        goodsReceiptsTable,
        eq(purchaseInvoicesTable.goodsReceiptId, goodsReceiptsTable.id),
      )
      .where(
        and(
          eq(purchaseInvoicesTable.supplierId, supplierId),
          eq(
            purchaseInvoicesTable.supplierInvoiceNumber,
            supplierInvoiceNumber,
          ),
        ),
      )
      .limit(1);

    if (!invRow) return null;

    const lineRows = await db
      .select({
        line: purchaseInvoiceLinesTable,
        sku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(purchaseInvoiceLinesTable)
      .innerJoin(
        productVariantsTable,
        eq(purchaseInvoiceLinesTable.variantId, productVariantsTable.id),
      )
      .where(eq(purchaseInvoiceLinesTable.purchaseInvoiceId, invRow.inv.id));

    return this.mapToEntity(invRow, lineRows);
  }

  async findByGoodsReceiptId(
    goodsReceiptId: string,
    client?: unknown,
  ): Promise<PurchaseInvoice | null> {
    const db = this.getClient(client);

    const [invRow] = await db
      .select({
        inv: purchaseInvoicesTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        grnNumber: goodsReceiptsTable.grnNumber,
      })
      .from(purchaseInvoicesTable)
      .innerJoin(
        suppliersTable,
        eq(purchaseInvoicesTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(purchaseInvoicesTable.branchId, branchesTable.id),
      )
      .leftJoin(
        goodsReceiptsTable,
        eq(purchaseInvoicesTable.goodsReceiptId, goodsReceiptsTable.id),
      )
      .where(eq(purchaseInvoicesTable.goodsReceiptId, goodsReceiptId))
      .limit(1);

    if (!invRow) return null;

    const lineRows = await db
      .select({
        line: purchaseInvoiceLinesTable,
        sku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(purchaseInvoiceLinesTable)
      .innerJoin(
        productVariantsTable,
        eq(purchaseInvoiceLinesTable.variantId, productVariantsTable.id),
      )
      .where(eq(purchaseInvoiceLinesTable.purchaseInvoiceId, invRow.inv.id));

    return this.mapToEntity(invRow, lineRows);
  }

  async save(invoice: PurchaseInvoice, client?: unknown): Promise<PurchaseInvoice> {
    const db = this.getClient(client);
    const json = invoice.toJSON();

    await db
      .insert(purchaseInvoicesTable)
      .values({
        id: json.id,
        invoiceNumber: json.invoiceNumber,
        supplierInvoiceNumber: json.supplierInvoiceNumber,
        supplierId: json.supplierId,
        branchId: json.branchId,
        goodsReceiptId: json.goodsReceiptId ?? null,
        invoiceDate: json.invoiceDate,
        dueDate: json.dueDate,
        subtotalAmount: json.subtotalAmount,
        freightAmount: json.freightAmount,
        totalAmount: json.totalAmount,
        paidAmount: json.paidAmount,
        outstandingAmount: json.outstandingAmount,
        paymentStatus: json.paymentStatus,
        journalEntryId: json.journalEntryId ?? null,
        createdAt: json.createdAt,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: purchaseInvoicesTable.id,
        set: {
          supplierInvoiceNumber: json.supplierInvoiceNumber,
          paidAmount: json.paidAmount,
          outstandingAmount: json.outstandingAmount,
          paymentStatus: json.paymentStatus,
          journalEntryId: json.journalEntryId ?? null,
          updatedAt: json.updatedAt,
        },
      });

    // Overwrite line items
    await db
      .delete(purchaseInvoiceLinesTable)
      .where(eq(purchaseInvoiceLinesTable.purchaseInvoiceId, json.id));

    if (json.items.length > 0) {
      await db.insert(purchaseInvoiceLinesTable).values(
        json.items.map((item: PurchaseInvoiceItemProps) => ({
          id: item.id,
          purchaseInvoiceId: json.id,
          variantId: item.variantId,
          quantity: item.quantity,
          unitCost: item.unitCost,
          allocatedFreight: item.allocatedFreight,
          landedUnitCost: item.landedUnitCost,
          lineTotal: item.lineTotal,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        })),
      );
    }

    return invoice;
  }

  async list(
    params: ListPurchaseInvoicesParams,
    client?: unknown,
  ): Promise<{ invoices: PurchaseInvoice[]; total: number }> {
    const db = this.getClient(client);
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (params.branchId) {
      conditions.push(eq(purchaseInvoicesTable.branchId, params.branchId));
    }
    if (params.supplierId) {
      conditions.push(eq(purchaseInvoicesTable.supplierId, params.supplierId));
    }
    if (params.paymentStatus) {
      conditions.push(
        eq(purchaseInvoicesTable.paymentStatus, params.paymentStatus),
      );
    }
    if (params.startDate) {
      conditions.push(gte(purchaseInvoicesTable.invoiceDate, params.startDate));
    }
    if (params.endDate) {
      conditions.push(lte(purchaseInvoicesTable.invoiceDate, params.endDate));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ total: count() })
      .from(purchaseInvoicesTable)
      .where(whereClause);

    const total = Number(countResult?.total ?? 0);

    const invRows = await db
      .select({
        inv: purchaseInvoicesTable,
        supplierName: suppliersTable.name,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
        grnNumber: goodsReceiptsTable.grnNumber,
      })
      .from(purchaseInvoicesTable)
      .innerJoin(
        suppliersTable,
        eq(purchaseInvoicesTable.supplierId, suppliersTable.id),
      )
      .innerJoin(
        branchesTable,
        eq(purchaseInvoicesTable.branchId, branchesTable.id),
      )
      .leftJoin(
        goodsReceiptsTable,
        eq(purchaseInvoicesTable.goodsReceiptId, goodsReceiptsTable.id),
      )
      .where(whereClause)
      .orderBy(desc(purchaseInvoicesTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (invRows.length === 0) {
      return { invoices: [], total };
    }

    const invoiceIds = invRows.map((r) => r.inv.id);
    const allLines = await db
      .select({
        line: purchaseInvoiceLinesTable,
        sku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
      })
      .from(purchaseInvoiceLinesTable)
      .innerJoin(
        productVariantsTable,
        eq(purchaseInvoiceLinesTable.variantId, productVariantsTable.id),
      )
      .where(
        sql`${purchaseInvoiceLinesTable.purchaseInvoiceId} IN ${invoiceIds}`,
      );

    const linesByInvoiceId = new Map<
      string,
      Array<{ line: PurchaseInvoiceLineRow; sku: string; variantName: string }>
    >();
    for (const lineRow of allLines) {
      const arr = linesByInvoiceId.get(lineRow.line.purchaseInvoiceId) ?? [];
      arr.push(lineRow);
      linesByInvoiceId.set(lineRow.line.purchaseInvoiceId, arr);
    }

    const invoices = invRows.map((r) =>
      this.mapToEntity(r, linesByInvoiceId.get(r.inv.id) ?? []),
    );

    return { invoices, total };
  }

  private mapToEntity(
    invRow: {
      inv: PurchaseInvoiceRow;
      supplierName: string;
      branchName: string;
      branchCode: string;
      grnNumber?: string | null;
    },
    lineRows: Array<{
      line: PurchaseInvoiceLineRow;
      sku: string;
      variantName: string;
    }>,
  ): PurchaseInvoice {
    const items: PurchaseInvoiceItemProps[] = lineRows.map((r) => ({
      id: r.line.id,
      purchaseInvoiceId: r.line.purchaseInvoiceId,
      variantId: r.line.variantId,
      variantSku: r.sku,
      variantName: r.variantName,
      quantity: r.line.quantity,
      unitCost: r.line.unitCost,
      allocatedFreight: r.line.allocatedFreight,
      landedUnitCost: r.line.landedUnitCost,
      lineTotal: r.line.lineTotal,
      createdAt: r.line.createdAt,
      updatedAt: r.line.updatedAt,
    }));

    return new PurchaseInvoice({
      id: invRow.inv.id,
      invoiceNumber: invRow.inv.invoiceNumber,
      supplierInvoiceNumber: invRow.inv.supplierInvoiceNumber,
      supplierId: invRow.inv.supplierId,
      supplierName: invRow.supplierName,
      branchId: invRow.inv.branchId,
      branchName: invRow.branchName,
      branchCode: invRow.branchCode,
      goodsReceiptId: invRow.inv.goodsReceiptId,
      grnNumber: invRow.grnNumber ?? undefined,
      invoiceDate: invRow.inv.invoiceDate,
      dueDate: invRow.inv.dueDate,
      subtotalAmount: invRow.inv.subtotalAmount,
      freightAmount: invRow.inv.freightAmount,
      totalAmount: invRow.inv.totalAmount,
      paidAmount: invRow.inv.paidAmount,
      outstandingAmount: invRow.inv.outstandingAmount,
      paymentStatus: invRow.inv.paymentStatus,
      journalEntryId: invRow.inv.journalEntryId,
      items,
      createdAt: invRow.inv.createdAt,
      updatedAt: invRow.inv.updatedAt,
    });
  }
}
