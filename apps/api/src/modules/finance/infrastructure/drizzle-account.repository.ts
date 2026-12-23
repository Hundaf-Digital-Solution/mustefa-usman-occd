import { eq, and, or, ilike, count } from "drizzle-orm";
import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { chartOfAccountsTable } from "../../../infrastructure/database/schema/index.js";
import { Account } from "../domain/account.entity.js";
import {
  type AccountRepositoryPort,
  type ListAccountsFilters,
} from "../application/ports/account.repository.port.js";
import { Money } from "@occd/contracts";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class DrizzleAccountRepository implements AccountRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async save(account: Account, client?: unknown): Promise<Account> {
    const db = this.getClient(client);
    const props = account.toProps();

    await db
      .insert(chartOfAccountsTable)
      .values({
        id: props.id,
        code: props.code,
        name: props.name,
        category: props.category,
        normalBalance: props.normalBalance,
        isActive: props.isActive,
        description: props.description,
        createdAt: props.createdAt ?? new Date(),
        updatedAt: props.updatedAt ?? new Date(),
      })
      .onConflictDoUpdate({
        target: chartOfAccountsTable.id,
        set: {
          name: props.name,
          category: props.category,
          normalBalance: props.normalBalance,
          isActive: props.isActive,
          description: props.description,
          updatedAt: new Date(),
        },
      });

    return account;
  }

  async findById(id: string, client?: unknown): Promise<Account | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(chartOfAccountsTable)
      .where(eq(chartOfAccountsTable.id, id))
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToEntity(rows[0]);
  }

  async findByCode(code: string, client?: unknown): Promise<Account | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(chartOfAccountsTable)
      .where(eq(chartOfAccountsTable.code, code.trim()))
      .limit(1);

    if (rows.length === 0 || !rows[0]) return null;
    return this.mapToEntity(rows[0]);
  }

  async list(
    params: ListAccountsFilters,
    client?: unknown,
  ): Promise<{ accounts: Account[]; total: number }> {
    const db = this.getClient(client);
    const limit = Math.min(100, Math.max(1, params.limit ?? 50));
    const offset = Math.max(0, params.offset ?? 0);

    const conditions = [];

    if (params.category) {
      conditions.push(eq(chartOfAccountsTable.category, params.category));
    }
    if (params.isActive !== undefined) {
      conditions.push(eq(chartOfAccountsTable.isActive, params.isActive));
    }
    if (params.search && params.search.trim()) {
      const term = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(chartOfAccountsTable.code, term),
          ilike(chartOfAccountsTable.name, term),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ val: count() })
      .from(chartOfAccountsTable)
      .where(whereClause);

    const total = Number(countResult?.val ?? 0);

    const rows = await db
      .select()
      .from(chartOfAccountsTable)
      .where(whereClause)
      .orderBy(chartOfAccountsTable.code)
      .limit(limit)
      .offset(offset);

    const accounts = rows.map((r) => this.mapToEntity(r));

    return { accounts, total };
  }

  async updateBalance(
    id: string,
    netDebitDelta: Money,
    client?: unknown,
  ): Promise<void> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(chartOfAccountsTable)
      .where(eq(chartOfAccountsTable.id, id))
      .for("update")
      .limit(1);

    if (rows.length === 0 || !rows[0]) {
      throw new Error(`Account with ID ${id} not found for balance update.`);
    }

    const entity = this.mapToEntity(rows[0]);
    entity.applyBalanceDelta(netDebitDelta);

    await db
      .update(chartOfAccountsTable)
      .set({
        updatedAt: new Date(),
      })
      .where(eq(chartOfAccountsTable.id, id));
  }

  private mapToEntity(row: typeof chartOfAccountsTable.$inferSelect): Account {
    return new Account({
      id: row.id,
      code: row.code,
      name: row.name,
      category: row.category,
      normalBalance: row.normalBalance,
      isActive: row.isActive,
      description: row.description,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
