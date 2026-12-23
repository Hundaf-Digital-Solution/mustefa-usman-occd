import { eq, and, desc, sql, count, gte, lte, or, ilike } from "drizzle-orm";
import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import {
  journalEntriesTable,
  journalLinesTable,
  documentSequencesTable,
  chartOfAccountsTable,
} from "../../../infrastructure/database/schema/index.js";
import { JournalEntry, JournalLine } from "../domain/journal-entry.entity.js";
import {
  type JournalRepositoryPort,
  type ListJournalsFilters,
} from "../application/ports/journal.repository.port.js";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class DrizzleJournalRepository implements JournalRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async save(entry: JournalEntry, client?: unknown): Promise<JournalEntry> {
    const db = this.getClient(client);
    const props = entry.toProps();

    // 1. Upsert Journal Header
    await db
      .insert(journalEntriesTable)
      .values({
        id: props.id,
        entryNumber: props.entryNumber,
        branchId: props.branchId ?? null,
        periodId: props.periodId,
        entryDate:
          props.entryDate instanceof Date
            ? props.entryDate.toISOString().slice(0, 10)
            : String(props.entryDate),
        status: props.status,
        sourceModule: props.sourceModule,
        sourceReference: props.sourceReference,
        narration: props.narration,
        createdByUserId: props.createdByUserId,
        reversedByEntryId: props.reversedByEntryId ?? null,
        createdAt: props.createdAt ?? new Date(),
      })
      .onConflictDoUpdate({
        target: journalEntriesTable.id,
        set: {
          status: props.status,
          reversedByEntryId: props.reversedByEntryId ?? null,
        },
      });

    // 2. Insert lines (only if fresh lines not yet saved)
    if (props.lines && props.lines.length > 0) {
      await db
        .insert(journalLinesTable)
        .values(
          props.lines.map((l) => ({
            id: l.id,
            journalEntryId: props.id,
            accountId: l.accountId,
            lineNumber: l.lineNumber,
            debitAmount: l.debitAmount,
            creditAmount: l.creditAmount,
            branchId: l.branchId ?? null,
            customerId: l.customerId ?? null,
            memo: l.memo ?? null,
          })),
        )
        .onConflictDoNothing({ target: journalLinesTable.id });
    }

    return entry;
  }

  async findById(id: string, client?: unknown): Promise<JournalEntry | null> {
    const db = this.getClient(client);

    const entryRows = await db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.id, id))
      .limit(1);

    if (entryRows.length === 0 || !entryRows[0]) return null;

    const lineRows = await db
      .select({
        line: journalLinesTable,
        accountCode: chartOfAccountsTable.code,
        accountName: chartOfAccountsTable.name,
      })
      .from(journalLinesTable)
      .innerJoin(
        chartOfAccountsTable,
        eq(journalLinesTable.accountId, chartOfAccountsTable.id),
      )
      .where(eq(journalLinesTable.journalEntryId, id))
      .orderBy(journalLinesTable.lineNumber);

    return this.mapToEntity(entryRows[0], lineRows);
  }

  async findByNumber(
    entryNumber: string,
    client?: unknown,
  ): Promise<JournalEntry | null> {
    const db = this.getClient(client);

    const entryRows = await db
      .select()
      .from(journalEntriesTable)
      .where(eq(journalEntriesTable.entryNumber, entryNumber.trim()))
      .limit(1);

    if (entryRows.length === 0 || !entryRows[0]) return null;

    const lineRows = await db
      .select({
        line: journalLinesTable,
        accountCode: chartOfAccountsTable.code,
        accountName: chartOfAccountsTable.name,
      })
      .from(journalLinesTable)
      .innerJoin(
        chartOfAccountsTable,
        eq(journalLinesTable.accountId, chartOfAccountsTable.id),
      )
      .where(eq(journalLinesTable.journalEntryId, entryRows[0].id))
      .orderBy(journalLinesTable.lineNumber);

    return this.mapToEntity(entryRows[0], lineRows);
  }

  async list(
    params: ListJournalsFilters,
    client?: unknown,
  ): Promise<{ entries: JournalEntry[]; total: number }> {
    const db = this.getClient(client);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));
    const offset = Math.max(0, params.offset ?? 0);

    const conditions = [];

    if (params.branchId) {
      conditions.push(eq(journalEntriesTable.branchId, params.branchId));
    }
    if (params.sourceModule) {
      conditions.push(
        eq(journalEntriesTable.sourceModule, params.sourceModule),
      );
    }
    if (params.status) {
      conditions.push(eq(journalEntriesTable.status, params.status));
    }
    if (params.startDate) {
      conditions.push(gte(journalEntriesTable.entryDate, params.startDate));
    }
    if (params.endDate) {
      conditions.push(lte(journalEntriesTable.entryDate, params.endDate));
    }
    if (params.search && params.search.trim()) {
      const term = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(journalEntriesTable.entryNumber, term),
          ilike(journalEntriesTable.sourceReference, term),
          ilike(journalEntriesTable.narration, term),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ val: count() })
      .from(journalEntriesTable)
      .where(whereClause);

    const total = Number(countResult?.val ?? 0);

    const entryRows = await db
      .select()
      .from(journalEntriesTable)
      .where(whereClause)
      .orderBy(desc(journalEntriesTable.createdAt))
      .limit(limit)
      .offset(offset);

    if (entryRows.length === 0) {
      return { entries: [], total };
    }

    const entries: JournalEntry[] = [];
    for (const eRow of entryRows) {
      const lineRows = await db
        .select({
          line: journalLinesTable,
          accountCode: chartOfAccountsTable.code,
          accountName: chartOfAccountsTable.name,
        })
        .from(journalLinesTable)
        .innerJoin(
          chartOfAccountsTable,
          eq(journalLinesTable.accountId, chartOfAccountsTable.id),
        )
        .where(eq(journalLinesTable.journalEntryId, eRow.id))
        .orderBy(journalLinesTable.lineNumber);

      entries.push(this.mapToEntity(eRow, lineRows));
    }

    return { entries, total };
  }

  async generateNextJournalNumber(
    branchCode?: string | null,
    client?: unknown,
  ): Promise<string> {
    const db = this.getClient(client);
    const cleanBranch = branchCode
      ? branchCode
          .replace(/[^A-Za-z0-9]/g, "")
          .slice(0, 4)
          .toUpperCase()
      : "CENTRAL";
    const prefix = `JRN-${cleanBranch}-`;

    const result = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: cleanBranch,
        documentType: "JOURNAL",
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

    const nextSeq = (result[0]?.currentValue ?? 1).toString().padStart(5, "0");
    return `${prefix}${nextSeq}`;
  }

  private mapToEntity(
    row: typeof journalEntriesTable.$inferSelect,
    lineRows: Array<{
      line: typeof journalLinesTable.$inferSelect;
      accountCode: string;
      accountName: string;
    }>,
  ): JournalEntry {
    const lines = lineRows.map((r) =>
      JournalLine.create({
        id: r.line.id,
        journalEntryId: r.line.journalEntryId,
        accountId: r.line.accountId,
        accountCode: r.accountCode,
        accountName: r.accountName,
        lineNumber: r.line.lineNumber,
        debitAmount: r.line.debitAmount,
        creditAmount: r.line.creditAmount,
        branchId: r.line.branchId,
        customerId: r.line.customerId,
        memo: r.line.memo,
      }),
    );

    return new JournalEntry(
      {
        id: row.id,
        entryNumber: row.entryNumber,
        branchId: row.branchId,
        periodId: row.periodId,
        entryDate: new Date(row.entryDate),
        status: row.status,
        sourceModule: row.sourceModule,
        sourceReference: row.sourceReference,
        narration: row.narration,
        createdByUserId: row.createdByUserId,
        reversedByEntryId: row.reversedByEntryId,
        createdAt: row.createdAt,
      },
      lines,
    );
  }
}
