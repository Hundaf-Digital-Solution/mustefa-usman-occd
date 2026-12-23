import { eq, and, count, desc, gte, lte, inArray } from "drizzle-orm";
import {
  vehicleReturnDocumentsTable,
  vehicleReturnLinesTable,
  VehicleReturnDocumentRow,
  VehicleReturnLineRow,
} from "../../../infrastructure/database/schema/fleet.schema.js";
import { VehicleReturnRepositoryPort } from "../application/ports/vehicle-return-repository.port.js";
import { VehicleReturnDocumentEntity } from "../domain/vehicle-return.entity.js";
import {
  VehicleReturnFilterOptions,
  PaginatedResult,
} from "../domain/fleet.types.js";
import { type DbClient } from "./fleet-infrastructure.types.js";

/**
 * Drizzle ORM implementation of VehicleReturnRepositoryPort
 */
export class DrizzleVehicleReturnRepository implements VehicleReturnRepositoryPort {
  constructor(private readonly db: DbClient) {}

  async findById(id: string): Promise<VehicleReturnDocumentEntity | null> {
    const docRows = await this.db
      .select()
      .from(vehicleReturnDocumentsTable)
      .where(eq(vehicleReturnDocumentsTable.id, id))
      .limit(1);

    if (docRows.length === 0) return null;

    const lineRows = await this.db
      .select()
      .from(vehicleReturnLinesTable)
      .where(eq(vehicleReturnLinesTable.returnDocumentId, id));

    return this.mapToEntity(docRows[0]!, lineRows);
  }

  async findByDocumentNumber(
    documentNumber: string,
  ): Promise<VehicleReturnDocumentEntity | null> {
    const docRows = await this.db
      .select()
      .from(vehicleReturnDocumentsTable)
      .where(
        eq(vehicleReturnDocumentsTable.documentNumber, documentNumber.trim()),
      )
      .limit(1);

    if (docRows.length === 0) return null;

    const lineRows = await this.db
      .select()
      .from(vehicleReturnLinesTable)
      .where(eq(vehicleReturnLinesTable.returnDocumentId, docRows[0]!.id));

    return this.mapToEntity(docRows[0]!, lineRows);
  }

  async list(
    filter?: VehicleReturnFilterOptions,
  ): Promise<PaginatedResult<VehicleReturnDocumentEntity>> {
    const page = Math.max(1, filter?.page || 1);
    const limit = Math.min(100, Math.max(1, filter?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filter?.branchId) {
      conditions.push(
        eq(vehicleReturnDocumentsTable.branchId, filter.branchId),
      );
    }
    if (filter?.vehicleId) {
      conditions.push(
        eq(vehicleReturnDocumentsTable.vehicleId, filter.vehicleId),
      );
    }
    if (filter?.driverId) {
      conditions.push(
        eq(vehicleReturnDocumentsTable.driverId, filter.driverId),
      );
    }
    if (filter?.startDate) {
      conditions.push(
        gte(vehicleReturnDocumentsTable.createdAt, filter.startDate),
      );
    }
    if (filter?.endDate) {
      conditions.push(
        lte(vehicleReturnDocumentsTable.createdAt, filter.endDate),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await this.db
      .select({ total: count() })
      .from(vehicleReturnDocumentsTable)
      .where(whereClause);

    const total = totalResult?.total || 0;
    const totalPages = Math.ceil(total / limit);

    const docRows = await this.db
      .select()
      .from(vehicleReturnDocumentsTable)
      .where(whereClause)
      .orderBy(desc(vehicleReturnDocumentsTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (docRows.length === 0) {
      return { items: [], total, page, limit, totalPages };
    }

    const docIds = docRows.map((d) => d.id);
    const lineRows = await this.db
      .select()
      .from(vehicleReturnLinesTable)
      .where(inArray(vehicleReturnLinesTable.returnDocumentId, docIds));

    const linesByDocId = new Map<string, VehicleReturnLineRow[]>();
    for (const line of lineRows) {
      const existing = linesByDocId.get(line.returnDocumentId) ?? [];
      existing.push(line);
      linesByDocId.set(line.returnDocumentId, existing);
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
    document: VehicleReturnDocumentEntity,
  ): Promise<VehicleReturnDocumentEntity> {
    const prim = document.toPrimitives();

    await this.db
      .insert(vehicleReturnDocumentsTable)
      .values({
        id: prim.id,
        documentNumber: prim.documentNumber,
        branchId: prim.branchId,
        vehicleId: prim.vehicleId,
        driverId: prim.driverId,
        status: prim.status,
        totalSaleableUnits: prim.totalSaleableUnits,
        totalDamagedUnits: prim.totalDamagedUnits,
        receivedByUserId: prim.receivedByUserId,
        notes: prim.notes,
        createdAt: prim.createdAt,
      })
      .onConflictDoUpdate({
        target: [vehicleReturnDocumentsTable.id],
        set: {
          totalSaleableUnits: prim.totalSaleableUnits,
          totalDamagedUnits: prim.totalDamagedUnits,
          notes: prim.notes,
        },
      });

    // Replace lines
    await this.db
      .delete(vehicleReturnLinesTable)
      .where(eq(vehicleReturnLinesTable.returnDocumentId, prim.id));

    if (prim.lines && prim.lines.length > 0) {
      await this.db.insert(vehicleReturnLinesTable).values(
        prim.lines.map((l) => ({
          id: l.id,
          returnDocumentId: l.returnDocumentId,
          variantId: l.variantId,
          returnType: l.returnType,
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
    const prefix = `VRD-${branchCode.trim().toUpperCase()}-${dateStr}-`;

    const [result] = await this.db
      .select({ total: count() })
      .from(vehicleReturnDocumentsTable)
      .where(
        gte(
          vehicleReturnDocumentsTable.createdAt,
          new Date(now.setHours(0, 0, 0, 0)),
        ),
      );

    const nextSeq = ((result?.total || 0) + 1).toString().padStart(4, "0");
    return `${prefix}${nextSeq}`;
  }

  private mapToEntity(
    docRow: VehicleReturnDocumentRow,
    lineRows: VehicleReturnLineRow[],
  ): VehicleReturnDocumentEntity {
    return VehicleReturnDocumentEntity.reconstitute({
      id: docRow.id,
      documentNumber: docRow.documentNumber,
      branchId: docRow.branchId,
      vehicleId: docRow.vehicleId,
      driverId: docRow.driverId,
      status: docRow.status,
      totalSaleableUnits: docRow.totalSaleableUnits,
      totalDamagedUnits: docRow.totalDamagedUnits,
      receivedByUserId: docRow.receivedByUserId,
      notes: docRow.notes,
      lines: lineRows.map((l) => ({
        id: l.id,
        returnDocumentId: l.returnDocumentId,
        variantId: l.variantId,
        returnType: l.returnType,
        crates: l.crates,
        looseUnits: l.looseUnits,
        totalUnits: l.totalUnits,
        batchNumber: l.batchNumber,
        createdAt: l.createdAt,
      })),
      createdAt: docRow.createdAt,
    });
  }
}
