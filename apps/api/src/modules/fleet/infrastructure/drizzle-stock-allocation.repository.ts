import { eq, and, count, desc, gte, inArray } from "drizzle-orm";
import {
  stockAllocationRequestsTable,
  stockAllocationLinesTable,
  StockAllocationRequestRow,
  StockAllocationLineRow,
} from "../../../infrastructure/database/schema/daily-stock-sessions.schema.js";
import {
  StockAllocationRepositoryPort,
  StockAllocationFilterOptions,
  PaginatedStockAllocations,
} from "../application/ports/stock-allocation-repository.port.js";
import {
  StockAllocationRequestEntity,
  StockAllocationLineEntity,
} from "../domain/stock-allocation.entity.js";
import { type DbClient } from "./fleet-infrastructure.types.js";

export class DrizzleStockAllocationRepository implements StockAllocationRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findById(id: string): Promise<StockAllocationRequestEntity | null> {
    const requestRows = await this.db
      .select()
      .from(stockAllocationRequestsTable)
      .where(eq(stockAllocationRequestsTable.id, id))
      .limit(1);

    if (requestRows.length === 0) return null;

    const lineRows = await this.db
      .select()
      .from(stockAllocationLinesTable)
      .where(eq(stockAllocationLinesTable.requestId, id));

    return this.mapToEntity(requestRows[0]!, lineRows);
  }

  async findByRequestNumber(
    requestNumber: string,
  ): Promise<StockAllocationRequestEntity | null> {
    const requestRows = await this.db
      .select()
      .from(stockAllocationRequestsTable)
      .where(
        eq(stockAllocationRequestsTable.requestNumber, requestNumber.trim()),
      )
      .limit(1);

    if (requestRows.length === 0) return null;

    const lineRows = await this.db
      .select()
      .from(stockAllocationLinesTable)
      .where(eq(stockAllocationLinesTable.requestId, requestRows[0]!.id));

    return this.mapToEntity(requestRows[0]!, lineRows);
  }

  async list(
    filter?: StockAllocationFilterOptions,
  ): Promise<PaginatedStockAllocations> {
    const page = Math.max(1, filter?.page || 1);
    const limit = Math.min(100, Math.max(1, filter?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filter?.sessionId) {
      conditions.push(
        eq(stockAllocationRequestsTable.sessionId, filter.sessionId),
      );
    }
    if (filter?.branchId) {
      conditions.push(
        eq(stockAllocationRequestsTable.branchId, filter.branchId),
      );
    }
    if (filter?.vehicleId) {
      conditions.push(
        eq(stockAllocationRequestsTable.vehicleId, filter.vehicleId),
      );
    }
    if (filter?.driverId) {
      conditions.push(
        eq(stockAllocationRequestsTable.driverId, filter.driverId),
      );
    }
    if (filter?.status) {
      conditions.push(eq(stockAllocationRequestsTable.status, filter.status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await this.db
      .select({ total: count() })
      .from(stockAllocationRequestsTable)
      .where(whereClause);

    const total = totalResult?.total || 0;
    const totalPages = Math.ceil(total / limit);

    const requestRows = await this.db
      .select()
      .from(stockAllocationRequestsTable)
      .where(whereClause)
      .orderBy(desc(stockAllocationRequestsTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (requestRows.length === 0) {
      return { items: [], total, page, limit, totalPages };
    }

    const requestIds = requestRows.map((r) => r.id);
    const lineRows = await this.db
      .select()
      .from(stockAllocationLinesTable)
      .where(inArray(stockAllocationLinesTable.requestId, requestIds));

    const linesByRequestId = new Map<string, StockAllocationLineRow[]>();
    for (const line of lineRows) {
      const existing = linesByRequestId.get(line.requestId) ?? [];
      existing.push(line);
      linesByRequestId.set(line.requestId, existing);
    }

    const items = requestRows.map((req) =>
      this.mapToEntity(req, linesByRequestId.get(req.id) ?? []),
    );

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async save(
    request: StockAllocationRequestEntity,
  ): Promise<StockAllocationRequestEntity> {
    await this.db
      .insert(stockAllocationRequestsTable)
      .values({
        id: request.id,
        requestNumber: request.requestNumber,
        sessionId: request.sessionId,
        branchId: request.branchId,
        vehicleId: request.vehicleId,
        driverId: request.driverId,
        status: request.status,
        loadingDocumentId: request.loadingDocumentId,
        totalCrates: request.totalCrates,
        totalUnits: request.totalUnits,
        requestedByUserId: request.requestedByUserId,
        reviewedByUserId: request.reviewedByUserId,
        reviewedAt: request.reviewedAt,
        rejectionReason: request.rejectionReason,
        notes: request.notes,
        createdAt: request.createdAt,
        updatedAt: request.updatedAt,
      })
      .onConflictDoUpdate({
        target: [stockAllocationRequestsTable.id],
        set: {
          status: request.status,
          loadingDocumentId: request.loadingDocumentId,
          totalCrates: request.totalCrates,
          totalUnits: request.totalUnits,
          reviewedByUserId: request.reviewedByUserId,
          reviewedAt: request.reviewedAt,
          rejectionReason: request.rejectionReason,
          notes: request.notes,
          updatedAt: request.updatedAt,
        },
      });

    // Delete lines and re-insert
    await this.db
      .delete(stockAllocationLinesTable)
      .where(eq(stockAllocationLinesTable.requestId, request.id));

    if (request.lines.length > 0) {
      await this.db.insert(stockAllocationLinesTable).values(
        request.lines.map((l) => ({
          id: l.id,
          requestId: request.id,
          variantId: l.variantId,
          requestedCrates: l.requestedCrates,
          requestedLooseUnits: l.requestedLooseUnits,
          requestedTotalUnits: l.requestedTotalUnits,
          approvedTotalUnits: l.approvedTotalUnits,
        })),
      );
    }

    return request;
  }

  async generateNextRequestNumber(branchCode: string): Promise<string> {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
    const prefix = `TOP-${branchCode.trim().toUpperCase()}-${dateStr}-`;

    const [result] = await this.db
      .select({ total: count() })
      .from(stockAllocationRequestsTable)
      .where(
        gte(
          stockAllocationRequestsTable.createdAt,
          new Date(now.setHours(0, 0, 0, 0)),
        ),
      );

    const nextSeq = ((result?.total || 0) + 1).toString().padStart(4, "0");
    return `${prefix}${nextSeq}`;
  }

  private mapToEntity(
    reqRow: StockAllocationRequestRow,
    lineRows: StockAllocationLineRow[],
  ): StockAllocationRequestEntity {
    return StockAllocationRequestEntity.create({
      id: reqRow.id,
      requestNumber: reqRow.requestNumber,
      sessionId: reqRow.sessionId,
      branchId: reqRow.branchId,
      vehicleId: reqRow.vehicleId,
      driverId: reqRow.driverId,
      status: reqRow.status,
      loadingDocumentId: reqRow.loadingDocumentId,
      totalCrates: reqRow.totalCrates,
      totalUnits: reqRow.totalUnits,
      requestedByUserId: reqRow.requestedByUserId,
      reviewedByUserId: reqRow.reviewedByUserId,
      reviewedAt: reqRow.reviewedAt,
      rejectionReason: reqRow.rejectionReason,
      notes: reqRow.notes,
      createdAt: reqRow.createdAt,
      updatedAt: reqRow.updatedAt,
      lines: lineRows.map((l) =>
        StockAllocationLineEntity.create({
          id: l.id,
          requestId: l.requestId,
          variantId: l.variantId,
          requestedCrates: l.requestedCrates,
          requestedLooseUnits: l.requestedLooseUnits,
          requestedTotalUnits: l.requestedTotalUnits,
          approvedTotalUnits: l.approvedTotalUnits,
        }),
      ),
    });
  }
}
