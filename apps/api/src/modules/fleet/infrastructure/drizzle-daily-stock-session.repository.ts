import { eq, and, count, desc, gte, inArray } from "drizzle-orm";
import {
  dailyStockSessionsTable,
  dailyStockSessionItemsTable,
  DailyStockSessionRow,
  DailyStockSessionItemRow,
} from "../../../infrastructure/database/schema/daily-stock-sessions.schema.js";
import {
  DailyStockSessionRepositoryPort,
  DailyStockSessionFilterOptions,
  PaginatedDailyStockSessions,
} from "../application/ports/daily-stock-session-repository.port.js";
import {
  DailyStockSessionEntity,
  DailyStockSessionItemEntity,
} from "../domain/daily-stock-session.entity.js";
import { type DbClient } from "./fleet-infrastructure.types.js";
import { STOCK_SESSION_STATUS } from "@occd/config";

export class DrizzleDailyStockSessionRepository implements DailyStockSessionRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findById(id: string): Promise<DailyStockSessionEntity | null> {
    const sessionRows = await this.db
      .select()
      .from(dailyStockSessionsTable)
      .where(eq(dailyStockSessionsTable.id, id))
      .limit(1);

    if (sessionRows.length === 0) return null;

    const itemRows = await this.db
      .select()
      .from(dailyStockSessionItemsTable)
      .where(eq(dailyStockSessionItemsTable.sessionId, id));

    return this.mapToEntity(sessionRows[0]!, itemRows);
  }

  async findBySessionNumber(
    sessionNumber: string,
  ): Promise<DailyStockSessionEntity | null> {
    const sessionRows = await this.db
      .select()
      .from(dailyStockSessionsTable)
      .where(eq(dailyStockSessionsTable.sessionNumber, sessionNumber.trim()))
      .limit(1);

    if (sessionRows.length === 0) return null;

    const itemRows = await this.db
      .select()
      .from(dailyStockSessionItemsTable)
      .where(eq(dailyStockSessionItemsTable.sessionId, sessionRows[0]!.id));

    return this.mapToEntity(sessionRows[0]!, itemRows);
  }

  async findActiveSession(
    branchId: string,
    vehicleId: string,
    date: string,
  ): Promise<DailyStockSessionEntity | null> {
    const sessionRows = await this.db
      .select()
      .from(dailyStockSessionsTable)
      .where(
        and(
          eq(dailyStockSessionsTable.branchId, branchId),
          eq(dailyStockSessionsTable.vehicleId, vehicleId),
          eq(dailyStockSessionsTable.sessionDate, date),
          eq(dailyStockSessionsTable.status, STOCK_SESSION_STATUS.OPEN),
        ),
      )
      .limit(1);

    if (sessionRows.length === 0) return null;

    const itemRows = await this.db
      .select()
      .from(dailyStockSessionItemsTable)
      .where(eq(dailyStockSessionItemsTable.sessionId, sessionRows[0]!.id));

    return this.mapToEntity(sessionRows[0]!, itemRows);
  }

  async findActiveByVehicleId(
    vehicleId: string,
  ): Promise<DailyStockSessionEntity | null> {
    const sessionRows = await this.db
      .select()
      .from(dailyStockSessionsTable)
      .where(
        and(
          eq(dailyStockSessionsTable.vehicleId, vehicleId),
          eq(dailyStockSessionsTable.status, STOCK_SESSION_STATUS.OPEN),
        ),
      )
      .limit(1);

    if (sessionRows.length === 0) return null;

    const itemRows = await this.db
      .select()
      .from(dailyStockSessionItemsTable)
      .where(eq(dailyStockSessionItemsTable.sessionId, sessionRows[0]!.id));

    return this.mapToEntity(sessionRows[0]!, itemRows);
  }

  async list(
    filter?: DailyStockSessionFilterOptions,
  ): Promise<PaginatedDailyStockSessions> {
    const page = Math.max(1, filter?.page || 1);
    const limit = Math.min(100, Math.max(1, filter?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filter?.branchId) {
      conditions.push(eq(dailyStockSessionsTable.branchId, filter.branchId));
    }
    if (filter?.vehicleId) {
      conditions.push(eq(dailyStockSessionsTable.vehicleId, filter.vehicleId));
    }
    if (filter?.driverId) {
      conditions.push(eq(dailyStockSessionsTable.driverId, filter.driverId));
    }
    if (filter?.status) {
      conditions.push(eq(dailyStockSessionsTable.status, filter.status));
    }
    if (filter?.date) {
      conditions.push(eq(dailyStockSessionsTable.sessionDate, filter.date));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await this.db
      .select({ total: count() })
      .from(dailyStockSessionsTable)
      .where(whereClause);

    const total = totalResult?.total || 0;
    const totalPages = Math.ceil(total / limit);

    const sessionRows = await this.db
      .select()
      .from(dailyStockSessionsTable)
      .where(whereClause)
      .orderBy(desc(dailyStockSessionsTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (sessionRows.length === 0) {
      return { items: [], total, page, limit, totalPages };
    }

    const sessionIds = sessionRows.map((s) => s.id);
    const itemRows = await this.db
      .select()
      .from(dailyStockSessionItemsTable)
      .where(inArray(dailyStockSessionItemsTable.sessionId, sessionIds));

    const itemsBySessionId = new Map<string, DailyStockSessionItemRow[]>();
    for (const item of itemRows) {
      const existing = itemsBySessionId.get(item.sessionId) ?? [];
      existing.push(item);
      itemsBySessionId.set(item.sessionId, existing);
    }

    const items = sessionRows.map((session) =>
      this.mapToEntity(session, itemsBySessionId.get(session.id) ?? []),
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
    session: DailyStockSessionEntity,
  ): Promise<DailyStockSessionEntity> {
    await this.db
      .insert(dailyStockSessionsTable)
      .values({
        id: session.id,
        sessionNumber: session.sessionNumber,
        sessionDate: session.sessionDate,
        branchId: session.branchId,
        vehicleId: session.vehicleId,
        driverId: session.driverId,
        status: session.status,
        openingLoadingDocumentId: session.openingLoadingDocumentId,
        totalMorningLoadedCrates: session.totalMorningLoadedCrates,
        totalMorningLoadedUnits: session.totalMorningLoadedUnits,
        totalTopUpCrates: session.totalTopUpCrates,
        totalTopUpUnits: session.totalTopUpUnits,
        totalSoldCrates: session.totalSoldCrates,
        totalSoldUnits: session.totalSoldUnits,
        totalSalesAmount: session.totalSalesAmount,
        totalReturnedSaleableCrates: session.totalReturnedSaleableCrates,
        totalReturnedSaleableUnits: session.totalReturnedSaleableUnits,
        totalReturnedDamagedCrates: session.totalReturnedDamagedCrates,
        totalReturnedDamagedUnits: session.totalReturnedDamagedUnits,
        expectedEmptiesBottles: session.expectedEmptiesBottles,
        returnedEmptiesBottles: session.returnedEmptiesBottles,
        emptiesDiscrepancyBottles: session.emptiesDiscrepancyBottles,
        stockDiscrepancyUnits: session.stockDiscrepancyUnits,
        cashCollected: session.cashCollected,
        bankCollected: session.bankCollected,
        telebirrCollected: session.telebirrCollected,
        notes: session.notes,
        openedByUserId: session.openedByUserId,
        closedByUserId: session.closedByUserId,
        openedAt: session.openedAt,
        closedAt: session.closedAt,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      })
      .onConflictDoUpdate({
        target: [dailyStockSessionsTable.id],
        set: {
          status: session.status,
          openingLoadingDocumentId: session.openingLoadingDocumentId,
          totalMorningLoadedCrates: session.totalMorningLoadedCrates,
          totalMorningLoadedUnits: session.totalMorningLoadedUnits,
          totalTopUpCrates: session.totalTopUpCrates,
          totalTopUpUnits: session.totalTopUpUnits,
          totalSoldCrates: session.totalSoldCrates,
          totalSoldUnits: session.totalSoldUnits,
          totalSalesAmount: session.totalSalesAmount,
          totalReturnedSaleableCrates: session.totalReturnedSaleableCrates,
          totalReturnedSaleableUnits: session.totalReturnedSaleableUnits,
          totalReturnedDamagedCrates: session.totalReturnedDamagedCrates,
          totalReturnedDamagedUnits: session.totalReturnedDamagedUnits,
          expectedEmptiesBottles: session.expectedEmptiesBottles,
          returnedEmptiesBottles: session.returnedEmptiesBottles,
          emptiesDiscrepancyBottles: session.emptiesDiscrepancyBottles,
          stockDiscrepancyUnits: session.stockDiscrepancyUnits,
          cashCollected: session.cashCollected,
          bankCollected: session.bankCollected,
          telebirrCollected: session.telebirrCollected,
          notes: session.notes,
          closedByUserId: session.closedByUserId,
          closedAt: session.closedAt,
          updatedAt: session.updatedAt,
        },
      });

    // Delete existing lines and re-insert
    await this.db
      .delete(dailyStockSessionItemsTable)
      .where(eq(dailyStockSessionItemsTable.sessionId, session.id));

    if (session.items.length > 0) {
      await this.db.insert(dailyStockSessionItemsTable).values(
        session.items.map((item) => ({
          id: item.id,
          sessionId: session.id,
          variantId: item.variantId,
          morningLoadedUnits: item.morningLoadedUnits,
          topUpUnits: item.topUpUnits,
          soldUnits: item.soldUnits,
          returnedSaleableUnits: item.returnedSaleableUnits,
          returnedDamagedUnits: item.returnedDamagedUnits,
          stockDiscrepancyUnits: item.stockDiscrepancyUnits,
          notes: item.notes,
        })),
      );
    }

    return session;
  }

  async generateNextSessionNumber(branchCode: string): Promise<string> {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
    const prefix = `SES-${branchCode.trim().toUpperCase()}-${dateStr}-`;

    const [result] = await this.db
      .select({ total: count() })
      .from(dailyStockSessionsTable)
      .where(
        gte(
          dailyStockSessionsTable.createdAt,
          new Date(now.setHours(0, 0, 0, 0)),
        ),
      );

    const nextSeq = ((result?.total || 0) + 1).toString().padStart(4, "0");
    return `${prefix}${nextSeq}`;
  }

  private mapToEntity(
    sessionRow: DailyStockSessionRow,
    itemRows: DailyStockSessionItemRow[],
  ): DailyStockSessionEntity {
    return DailyStockSessionEntity.create({
      id: sessionRow.id,
      sessionNumber: sessionRow.sessionNumber,
      sessionDate: sessionRow.sessionDate,
      branchId: sessionRow.branchId,
      vehicleId: sessionRow.vehicleId,
      driverId: sessionRow.driverId,
      status: sessionRow.status,
      openingLoadingDocumentId: sessionRow.openingLoadingDocumentId,
      totalMorningLoadedCrates: sessionRow.totalMorningLoadedCrates,
      totalMorningLoadedUnits: sessionRow.totalMorningLoadedUnits,
      totalTopUpCrates: sessionRow.totalTopUpCrates,
      totalTopUpUnits: sessionRow.totalTopUpUnits,
      totalSoldCrates: sessionRow.totalSoldCrates,
      totalSoldUnits: sessionRow.totalSoldUnits,
      totalSalesAmount: sessionRow.totalSalesAmount,
      totalReturnedSaleableCrates: sessionRow.totalReturnedSaleableCrates,
      totalReturnedSaleableUnits: sessionRow.totalReturnedSaleableUnits,
      totalReturnedDamagedCrates: sessionRow.totalReturnedDamagedCrates,
      totalReturnedDamagedUnits: sessionRow.totalReturnedDamagedUnits,
      expectedEmptiesBottles: sessionRow.expectedEmptiesBottles,
      returnedEmptiesBottles: sessionRow.returnedEmptiesBottles,
      emptiesDiscrepancyBottles: sessionRow.emptiesDiscrepancyBottles,
      stockDiscrepancyUnits: sessionRow.stockDiscrepancyUnits,
      cashCollected: sessionRow.cashCollected,
      bankCollected: sessionRow.bankCollected,
      telebirrCollected: sessionRow.telebirrCollected,
      notes: sessionRow.notes,
      openedByUserId: sessionRow.openedByUserId,
      closedByUserId: sessionRow.closedByUserId,
      openedAt: sessionRow.openedAt,
      closedAt: sessionRow.closedAt,
      createdAt: sessionRow.createdAt,
      updatedAt: sessionRow.updatedAt,
      items: itemRows.map((i) =>
        DailyStockSessionItemEntity.create({
          id: i.id,
          sessionId: i.sessionId,
          variantId: i.variantId,
          morningLoadedUnits: i.morningLoadedUnits,
          topUpUnits: i.topUpUnits,
          soldUnits: i.soldUnits,
          returnedSaleableUnits: i.returnedSaleableUnits,
          returnedDamagedUnits: i.returnedDamagedUnits,
          stockDiscrepancyUnits: i.stockDiscrepancyUnits,
          notes: i.notes,
        }),
      ),
    });
  }
}
