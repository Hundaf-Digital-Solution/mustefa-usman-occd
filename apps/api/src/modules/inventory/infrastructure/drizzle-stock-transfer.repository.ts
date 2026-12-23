import { and, desc, eq, gte, lte, or, sql } from "drizzle-orm";
import { db } from "../../../infrastructure/database/client.js";
import {
  stockTransfersTable,
  stockTransferItemsTable,
} from "../../../infrastructure/database/schema/stock-transfers.schema.js";
import { vehiclesTable } from "../../../infrastructure/database/schema/vehicles.schema.js";
import { driversTable } from "../../../infrastructure/database/schema/drivers.schema.js";
import {
  productVariantsTable,
  productsTable,
} from "../../../infrastructure/database/schema/products.schema.js";
import { documentSequencesTable } from "../../../infrastructure/database/schema/document-sequences.schema.js";
import { StockTransferEntity } from "../domain/stock-transfer.entity.js";
import { StockTransferFilterOptions } from "../domain/inventory.types.js";
import { StockTransferRepositoryPort } from "../application/ports/stock-transfer-repository.port.js";
import { StockTransferDto, StockTransferItemDto } from "@occd/contracts";

type DbClient = typeof db;

export class DrizzleStockTransferRepository implements StockTransferRepositoryPort {
  constructor(private readonly defaultDb: DbClient = db) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async generateTransferNumber(
    branchCode: string,
    client?: unknown,
  ): Promise<string> {
    const clientDb = this.getClient(client);

    const [seq] = await clientDb
      .insert(documentSequencesTable)
      .values({
        branchCode: branchCode.toUpperCase(),
        documentType: "STOCK_TRANSFER",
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
    return `TRF-${branchCode.toUpperCase()}-${padded}`;
  }

  async findById(
    id: string,
    client?: unknown,
  ): Promise<StockTransferEntity | null> {
    const clientDb = this.getClient(client);

    const [row] = await clientDb
      .select()
      .from(stockTransfersTable)
      .where(eq(stockTransfersTable.id, id));

    if (!row) return null;

    const itemRows = await clientDb
      .select()
      .from(stockTransferItemsTable)
      .where(eq(stockTransferItemsTable.transferId, id));

    return StockTransferEntity.create({
      id: row.id,
      transferNumber: row.transferNumber,
      sourceBranchId: row.sourceBranchId,
      destinationBranchId: row.destinationBranchId,
      status: row.status as Parameters<typeof StockTransferEntity.create>[0]["status"],
      vehicleId: row.vehicleId,
      driverId: row.driverId,
      notes: row.notes,
      requestedByUserId: row.requestedByUserId,
      approvedByUserId: row.approvedByUserId,
      dispatchedByUserId: row.dispatchedByUserId,
      receivedByUserId: row.receivedByUserId,
      requestedAt: row.requestedAt,
      approvedAt: row.approvedAt,
      dispatchedAt: row.dispatchedAt,
      receivedAt: row.receivedAt,
      items: itemRows.map((i) => ({
        id: i.id,
        transferId: i.transferId,
        variantId: i.variantId,
        quantityRequested: i.quantityRequested,
        quantityDispatched: i.quantityDispatched,
        quantityReceived: i.quantityReceived,
        quantityDamaged: i.quantityDamaged,
        batchNumber: i.batchNumber,
        notes: i.notes,
        createdAt: i.createdAt,
        updatedAt: i.updatedAt,
      })),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  async findByTransferNumber(
    transferNumber: string,
    client?: unknown,
  ): Promise<StockTransferEntity | null> {
    const clientDb = this.getClient(client);

    const [row] = await clientDb
      .select()
      .from(stockTransfersTable)
      .where(eq(stockTransfersTable.transferNumber, transferNumber.trim()));

    if (!row) return null;

    return this.findById(row.id, client);
  }

  async findByIdWithDetails(
    id: string,
    client?: unknown,
  ): Promise<StockTransferDto | null> {
    const clientDb = this.getClient(client);

    const transferAlias = stockTransfersTable;
    const [row] = await clientDb
      .select({
        transfer: transferAlias,
        sourceBranchName: sql<string>`src_branch.name`,
        destinationBranchName: sql<string>`dest_branch.name`,
        vehiclePlate: vehiclesTable.plateNumber,
        driverName: sql<string>`driver_user.full_name`,
        requestedByName: sql<string>`req_user.full_name`,
        approvedByName: sql<string>`app_user.full_name`,
        dispatchedByName: sql<string>`disp_user.full_name`,
        receivedByName: sql<string>`rec_user.full_name`,
      })
      .from(transferAlias)
      .leftJoin(
        sql`branches AS src_branch`,
        sql`src_branch.id = ${transferAlias.sourceBranchId}`,
      )
      .leftJoin(
        sql`branches AS dest_branch`,
        sql`dest_branch.id = ${transferAlias.destinationBranchId}`,
      )
      .leftJoin(vehiclesTable, eq(transferAlias.vehicleId, vehiclesTable.id))
      .leftJoin(driversTable, eq(transferAlias.driverId, driversTable.id))
      .leftJoin(
        sql`users AS driver_user`,
        sql`driver_user.id = ${driversTable.userId}`,
      )
      .leftJoin(
        sql`users AS req_user`,
        sql`req_user.id = ${transferAlias.requestedByUserId}`,
      )
      .leftJoin(
        sql`users AS app_user`,
        sql`app_user.id = ${transferAlias.approvedByUserId}`,
      )
      .leftJoin(
        sql`users AS disp_user`,
        sql`disp_user.id = ${transferAlias.dispatchedByUserId}`,
      )
      .leftJoin(
        sql`users AS rec_user`,
        sql`rec_user.id = ${transferAlias.receivedByUserId}`,
      )
      .where(eq(transferAlias.id, id));

    if (!row) return null;

    const items = await clientDb
      .select({
        item: stockTransferItemsTable,
        variantSku: productVariantsTable.sku,
        variantName: productVariantsTable.name,
        productName: productsTable.name,
        unitsPerCrate: productVariantsTable.unitsPerCrate,
      })
      .from(stockTransferItemsTable)
      .innerJoin(
        productVariantsTable,
        eq(stockTransferItemsTable.variantId, productVariantsTable.id),
      )
      .innerJoin(
        productsTable,
        eq(productVariantsTable.productId, productsTable.id),
      )
      .where(eq(stockTransferItemsTable.transferId, id));

    const itemDtos: StockTransferItemDto[] = items.map((i) => ({
      id: i.item.id,
      transferId: i.item.transferId,
      variantId: i.item.variantId,
      variantSku: i.variantSku,
      variantName: i.variantName,
      productName: i.productName,
      unitsPerCrate: i.unitsPerCrate,
      quantityRequested: i.item.quantityRequested,
      quantityDispatched: i.item.quantityDispatched,
      quantityReceived: i.item.quantityReceived,
      quantityDamaged: i.item.quantityDamaged,
      batchNumber: i.item.batchNumber,
      notes: i.item.notes,
      createdAt: i.item.createdAt,
      updatedAt: i.item.updatedAt,
    }));

    return {
      id: row.transfer.id,
      transferNumber: row.transfer.transferNumber,
      sourceBranchId: row.transfer.sourceBranchId,
      sourceBranchName: row.sourceBranchName ?? undefined,
      destinationBranchId: row.transfer.destinationBranchId,
      destinationBranchName: row.destinationBranchName ?? undefined,
      status: row.transfer.status as StockTransferDto["status"],
      vehicleId: row.transfer.vehicleId,
      vehiclePlateNumber: row.vehiclePlate ?? undefined,
      driverId: row.transfer.driverId,
      driverName: row.driverName ?? undefined,
      notes: row.transfer.notes,
      requestedByUserId: row.transfer.requestedByUserId,
      requestedByUserName: row.requestedByName ?? undefined,
      approvedByUserId: row.transfer.approvedByUserId,
      approvedByUserName: row.approvedByName ?? undefined,
      dispatchedByUserId: row.transfer.dispatchedByUserId,
      dispatchedByUserName: row.dispatchedByName ?? undefined,
      receivedByUserId: row.transfer.receivedByUserId,
      receivedByUserName: row.receivedByName ?? undefined,
      requestedAt: row.transfer.requestedAt,
      approvedAt: row.transfer.approvedAt,
      dispatchedAt: row.transfer.dispatchedAt,
      receivedAt: row.transfer.receivedAt,
      items: itemDtos,
      totalRequestedUnits: itemDtos.reduce(
        (sum, i) => sum + i.quantityRequested,
        0,
      ),
      totalDispatchedUnits: itemDtos.reduce(
        (sum, i) => sum + i.quantityDispatched,
        0,
      ),
      totalReceivedUnits: itemDtos.reduce(
        (sum, i) => sum + i.quantityReceived,
        0,
      ),
      totalDamagedUnits: itemDtos.reduce(
        (sum, i) => sum + i.quantityDamaged,
        0,
      ),
      createdAt: row.transfer.createdAt,
      updatedAt: row.transfer.updatedAt,
    };
  }

  async save(
    transfer: StockTransferEntity,
    client?: unknown,
  ): Promise<StockTransferEntity> {
    const clientDb = this.getClient(client);

    await clientDb
      .insert(stockTransfersTable)
      .values({
        id: transfer.id,
        transferNumber: transfer.transferNumber,
        sourceBranchId: transfer.sourceBranchId,
        destinationBranchId: transfer.destinationBranchId,
        status: transfer.status,
        vehicleId: transfer.vehicleId,
        driverId: transfer.driverId,
        notes: transfer.notes,
        requestedByUserId: transfer.requestedByUserId,
        approvedByUserId: transfer.approvedByUserId,
        dispatchedByUserId: transfer.dispatchedByUserId,
        receivedByUserId: transfer.receivedByUserId,
        requestedAt: transfer.requestedAt,
        approvedAt: transfer.approvedAt,
        dispatchedAt: transfer.dispatchedAt,
        receivedAt: transfer.receivedAt,
        createdAt: transfer.createdAt,
        updatedAt: transfer.updatedAt,
      })
      .onConflictDoUpdate({
        target: stockTransfersTable.id,
        set: {
          status: transfer.status,
          vehicleId: transfer.vehicleId,
          driverId: transfer.driverId,
          notes: transfer.notes,
          approvedByUserId: transfer.approvedByUserId,
          dispatchedByUserId: transfer.dispatchedByUserId,
          receivedByUserId: transfer.receivedByUserId,
          approvedAt: transfer.approvedAt,
          dispatchedAt: transfer.dispatchedAt,
          receivedAt: transfer.receivedAt,
          updatedAt: new Date(),
        },
      });

    // Save or update items
    for (const item of transfer.items) {
      await clientDb
        .insert(stockTransferItemsTable)
        .values({
          id: item.id,
          transferId: transfer.id,
          variantId: item.variantId,
          quantityRequested: item.quantityRequested,
          quantityDispatched: item.quantityDispatched,
          quantityReceived: item.quantityReceived,
          quantityDamaged: item.quantityDamaged,
          batchNumber: item.batchNumber,
          notes: item.notes,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        })
        .onConflictDoUpdate({
          target: stockTransferItemsTable.id,
          set: {
            quantityDispatched: item.quantityDispatched,
            quantityReceived: item.quantityReceived,
            quantityDamaged: item.quantityDamaged,
            batchNumber: item.batchNumber,
            notes: item.notes,
            updatedAt: new Date(),
          },
        });
    }

    return (await this.findById(transfer.id, client))!;
  }

  async list(
    filters: StockTransferFilterOptions,
    client?: unknown,
  ): Promise<{ transfers: StockTransferDto[]; total: number }> {
    const clientDb = this.getClient(client);

    const conditions = [];

    if (filters.branchId) {
      conditions.push(
        or(
          eq(stockTransfersTable.sourceBranchId, filters.branchId),
          eq(stockTransfersTable.destinationBranchId, filters.branchId),
        ),
      );
    }
    if (filters.sourceBranchId) {
      conditions.push(
        eq(stockTransfersTable.sourceBranchId, filters.sourceBranchId),
      );
    }
    if (filters.destinationBranchId) {
      conditions.push(
        eq(
          stockTransfersTable.destinationBranchId,
          filters.destinationBranchId,
        ),
      );
    }
    if (filters.status) {
      conditions.push(
        eq(
          stockTransfersTable.status,
          filters.status as typeof stockTransfersTable.$inferSelect.status,
        ),
      );
    }
    if (filters.startDate) {
      conditions.push(gte(stockTransfersTable.createdAt, filters.startDate));
    }
    if (filters.endDate) {
      conditions.push(lte(stockTransfersTable.createdAt, filters.endDate));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countRow] = await clientDb
      .select({ count: sql<number>`count(*)::int` })
      .from(stockTransfersTable)
      .where(whereClause);

    const total = countRow?.count ?? 0;

    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const rows = await clientDb
      .select({ id: stockTransfersTable.id })
      .from(stockTransfersTable)
      .where(whereClause)
      .orderBy(desc(stockTransfersTable.createdAt))
      .limit(limit)
      .offset(offset);

    const transfers: StockTransferDto[] = [];
    for (const r of rows) {
      const detailed = await this.findByIdWithDetails(r.id, client);
      if (detailed) transfers.push(detailed);
    }

    return { transfers, total };
  }
}
