import { eq, and, count, desc, gte, lte, inArray } from "drizzle-orm";
import {
  vehicleLoadingDocumentsTable,
  vehicleLoadingLinesTable,
  VehicleLoadingDocumentRow,
  VehicleLoadingLineRow,
} from "../../../infrastructure/database/schema/fleet.schema.js";
import { VehicleLoadingRepositoryPort } from "../application/ports/vehicle-loading-repository.port.js";
import { VehicleLoadingDocumentEntity } from "../domain/vehicle-loading.entity.js";
import {
  VehicleLoadingFilterOptions,
  PaginatedResult,
} from "../domain/fleet.types.js";
import { type DbClient } from "./fleet-infrastructure.types.js";

/**
 * Drizzle ORM implementation of VehicleLoadingRepositoryPort
 */
export class DrizzleVehicleLoadingRepository implements VehicleLoadingRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findById(id: string): Promise<VehicleLoadingDocumentEntity | null> {
    const docRows = await this.db
      .select()
      .from(vehicleLoadingDocumentsTable)
      .where(eq(vehicleLoadingDocumentsTable.id, id))
      .limit(1);

    if (docRows.length === 0) return null;

    const lineRows = await this.db
      .select()
      .from(vehicleLoadingLinesTable)
      .where(eq(vehicleLoadingLinesTable.loadingDocumentId, id));

    return this.mapToEntity(docRows[0]!, lineRows);
  }

  async findByDocumentNumber(
    documentNumber: string,
  ): Promise<VehicleLoadingDocumentEntity | null> {
    const docRows = await this.db
      .select()
      .from(vehicleLoadingDocumentsTable)
      .where(
        eq(vehicleLoadingDocumentsTable.documentNumber, documentNumber.trim()),
      )
      .limit(1);

    if (docRows.length === 0) return null;

    const lineRows = await this.db
      .select()
      .from(vehicleLoadingLinesTable)
      .where(eq(vehicleLoadingLinesTable.loadingDocumentId, docRows[0]!.id));

    return this.mapToEntity(docRows[0]!, lineRows);
  }

  async list(
    filter?: VehicleLoadingFilterOptions,
  ): Promise<PaginatedResult<VehicleLoadingDocumentEntity>> {
    const page = Math.max(1, filter?.page || 1);
    const limit = Math.min(100, Math.max(1, filter?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filter?.branchId) {
      conditions.push(
        eq(vehicleLoadingDocumentsTable.branchId, filter.branchId),
      );
    }
    if (filter?.vehicleId) {
      conditions.push(
        eq(vehicleLoadingDocumentsTable.vehicleId, filter.vehicleId),
      );
    }
    if (filter?.driverId) {
      conditions.push(
        eq(vehicleLoadingDocumentsTable.driverId, filter.driverId),
      );
    }
    if (filter?.status) {
      conditions.push(eq(vehicleLoadingDocumentsTable.status, filter.status));
    }
    if (filter?.startDate) {
      conditions.push(
        gte(vehicleLoadingDocumentsTable.createdAt, filter.startDate),
      );
    }
    if (filter?.endDate) {
      conditions.push(
        lte(vehicleLoadingDocumentsTable.createdAt, filter.endDate),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await this.db
      .select({ total: count() })
      .from(vehicleLoadingDocumentsTable)
      .where(whereClause);

    const total = totalResult?.total || 0;
    const totalPages = Math.ceil(total / limit);

    const docRows = await this.db
      .select()
      .from(vehicleLoadingDocumentsTable)
      .where(whereClause)
      .orderBy(desc(vehicleLoadingDocumentsTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (docRows.length === 0) {
      return { items: [], total, page, limit, totalPages };
    }

    const docIds = docRows.map((d) => d.id);
    const lineRows = await this.db
      .select()
      .from(vehicleLoadingLinesTable)
      .where(inArray(vehicleLoadingLinesTable.loadingDocumentId, docIds));

    const linesByDocId = new Map<string, VehicleLoadingLineRow[]>();
    for (const line of lineRows) {
      const existing = linesByDocId.get(line.loadingDocumentId) ?? [];
      existing.push(line);
      linesByDocId.set(line.loadingDocumentId, existing);
    }

    const items = docRows.map((doc) =>
      this.mapToEntity(doc, linesByDocId.get(doc.id) ?? []),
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
    document: VehicleLoadingDocumentEntity,
  ): Promise<VehicleLoadingDocumentEntity> {
    const prim = document.toPrimitives();

    await this.db
      .insert(vehicleLoadingDocumentsTable)
      .values({
        id: prim.id,
        documentNumber: prim.documentNumber,
        branchId: prim.branchId,
        vehicleId: prim.vehicleId,
        driverId: prim.driverId,
        status: prim.status,
        totalCrates: prim.totalCrates,
        totalBaseUnits: prim.totalBaseUnits,
        loadedByUserId: prim.loadedByUserId,
        confirmedByUserId: prim.confirmedByUserId,
        confirmedAt: prim.confirmedAt,
        notes: prim.notes,
        createdAt: prim.createdAt,
        updatedAt: prim.updatedAt,
      })
      .onConflictDoUpdate({
        target: [vehicleLoadingDocumentsTable.id],
        set: {
          status: prim.status,
          totalCrates: prim.totalCrates,
          totalBaseUnits: prim.totalBaseUnits,
          confirmedByUserId: prim.confirmedByUserId,
          confirmedAt: prim.confirmedAt,
          notes: prim.notes,
          updatedAt: prim.updatedAt,
        },
      });

    // Replace lines
    await this.db
      .delete(vehicleLoadingLinesTable)
      .where(eq(vehicleLoadingLinesTable.loadingDocumentId, prim.id));

    if (prim.lines && prim.lines.length > 0) {
      await this.db.insert(vehicleLoadingLinesTable).values(
        prim.lines.map((l) => ({
          id: l.id,
          loadingDocumentId: l.loadingDocumentId,
          variantId: l.variantId,
          crates: l.crates,
          looseUnits: l.looseUnits,
          totalUnits: l.totalUnits,
          batchNumber: l.batchNumber,
          createdAt: l.createdAt,
        })),
      );
    }

    return document;
  }

  async generateNextDocumentNumber(branchCode: string): Promise<string> {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
    const prefix = `VLD-${branchCode.trim().toUpperCase()}-${dateStr}-`;

    const [result] = await this.db
      .select({ total: count() })
      .from(vehicleLoadingDocumentsTable)
      .where(
        gte(
          vehicleLoadingDocumentsTable.createdAt,
          new Date(now.setHours(0, 0, 0, 0)),
        ),
      );

    const nextSeq = ((result?.total || 0) + 1).toString().padStart(4, "0");
    return `${prefix}${nextSeq}`;
  }

  private mapToEntity(
    docRow: VehicleLoadingDocumentRow,
    lineRows: VehicleLoadingLineRow[],
  ): VehicleLoadingDocumentEntity {
    return VehicleLoadingDocumentEntity.reconstitute({
      id: docRow.id,
      documentNumber: docRow.documentNumber,
      branchId: docRow.branchId,
      vehicleId: docRow.vehicleId,
      driverId: docRow.driverId,
      status: docRow.status,
      totalCrates: docRow.totalCrates,
      totalBaseUnits: docRow.totalBaseUnits,
      loadedByUserId: docRow.loadedByUserId,
      confirmedByUserId: docRow.confirmedByUserId,
      confirmedAt: docRow.confirmedAt,
      notes: docRow.notes,
      lines: lineRows.map((l) => ({
        id: l.id,
        loadingDocumentId: l.loadingDocumentId,
        variantId: l.variantId,
        crates: l.crates,
        looseUnits: l.looseUnits,
        totalUnits: l.totalUnits,
        batchNumber: l.batchNumber,
        createdAt: l.createdAt,
      })),
      createdAt: docRow.createdAt,
      updatedAt: docRow.updatedAt,
    });
  }
}
