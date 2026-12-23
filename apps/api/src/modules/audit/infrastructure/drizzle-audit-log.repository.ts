import { and, desc, eq, gte, ilike, lte, sql, type SQL } from "drizzle-orm";
import { db } from "../../../infrastructure/database/client.js";
import {
  auditLogsTable,
  type AuditLogRow,
  type NewAuditLogRow,
} from "../../../infrastructure/database/schema/audit-logs.schema.js";

export interface AuditLogListFilters {
  branchId?: string;
  actorUserId?: string;
  method?: string;
  path?: string;
  startDate?: string;
  endDate?: string;
  page: number;
  limit: number;
}

export interface AuditLogListResult {
  items: AuditLogRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class DrizzleAuditLogRepository {
  /**
   * Append-only insert. Audit writes must never break the request they
   * describe, so callers wrap this in a fail-safe helper.
   */
  async record(entry: NewAuditLogRow): Promise<void> {
    await db.insert(auditLogsTable).values(entry);
  }

  async list(filters: AuditLogListFilters): Promise<AuditLogListResult> {
    const conditions: SQL[] = [];

    if (filters.branchId) {
      conditions.push(eq(auditLogsTable.branchId, filters.branchId));
    }
    if (filters.actorUserId) {
      conditions.push(eq(auditLogsTable.actorUserId, filters.actorUserId));
    }
    if (filters.method) {
      conditions.push(eq(auditLogsTable.method, filters.method.toUpperCase()));
    }
    if (filters.path) {
      conditions.push(ilike(auditLogsTable.path, `%${filters.path}%`));
    }
    if (filters.startDate) {
      conditions.push(
        gte(auditLogsTable.occurredAt, new Date(filters.startDate)),
      );
    }
    if (filters.endDate) {
      // Inclusive end-of-day when only a date is supplied
      const end = new Date(filters.endDate);
      end.setUTCHours(23, 59, 59, 999);
      conditions.push(lte(auditLogsTable.occurredAt, end));
    }

    const where = conditions.length ? and(...conditions) : undefined;
    const offset = (filters.page - 1) * filters.limit;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(auditLogsTable)
        .where(where)
        .orderBy(desc(auditLogsTable.occurredAt))
        .limit(filters.limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(auditLogsTable)
        .where(where),
    ]);

    const total = countRows[0]?.count ?? 0;
    return {
      items,
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    };
  }
}

export const auditLogRepository = new DrizzleAuditLogRepository();
