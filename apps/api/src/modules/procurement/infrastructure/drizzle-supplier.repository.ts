import { eq, and, count, desc, or, ilike } from "drizzle-orm";
import {
  suppliersTable,
  type SupplierRow,
} from "../../../infrastructure/database/schema/suppliers.schema.js";
import { type SupplierRepositoryPort } from "../application/ports/supplier-repository.port.js";
import { Supplier } from "../domain/supplier.entity.js";
import { Money, type ListSuppliersQuery } from "@occd/contracts";
import { type db } from "../../../infrastructure/database/client.js";

type DbClient = typeof db;

export class DrizzleSupplierRepository implements SupplierRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async findById(id: string, client?: unknown): Promise<Supplier | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(suppliersTable)
      .where(eq(suppliersTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByCode(code: string, client?: unknown): Promise<Supplier | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(suppliersTable)
      .where(eq(suppliersTable.code, code.trim().toUpperCase()))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async save(supplier: Supplier, client?: unknown): Promise<Supplier> {
    const db = this.getClient(client);
    const json = supplier.toJSON();

    await db
      .insert(suppliersTable)
      .values({
        id: json.id,
        code: json.code.toUpperCase(),
        name: json.name,
        tradeName: json.tradeName ?? null,
        tin: json.tin ?? null,
        contactPerson: json.contactPerson ?? null,
        phone: json.phone,
        email: json.email ?? null,
        address: json.address ?? null,
        paymentTermsDays: json.paymentTermsDays,
        creditLimit: json.creditLimit,
        currentPayableBalance: json.currentPayableBalance,
        advanceBalance: json.advanceBalance,
        isActive: json.isActive,
        createdAt: json.createdAt,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: suppliersTable.id,
        set: {
          code: json.code.toUpperCase(),
          name: json.name,
          tradeName: json.tradeName ?? null,
          tin: json.tin ?? null,
          contactPerson: json.contactPerson ?? null,
          phone: json.phone,
          email: json.email ?? null,
          address: json.address ?? null,
          paymentTermsDays: json.paymentTermsDays,
          creditLimit: json.creditLimit,
          currentPayableBalance: json.currentPayableBalance,
          advanceBalance: json.advanceBalance,
          isActive: json.isActive,
          updatedAt: json.updatedAt,
        },
      });

    return supplier;
  }

  async updateBalances(
    id: string,
    payableDeltaMinor: bigint,
    advanceDeltaMinor: bigint,
    client?: unknown,
  ): Promise<void> {
    const db = this.getClient(client);

    // Fetch with row-level lock
    const rows = await db
      .select()
      .from(suppliersTable)
      .where(eq(suppliersTable.id, id))
      .for("update")
      .limit(1);

    if (rows.length === 0) {
      throw new Error(`Supplier ${id} not found for balance update`);
    }

    const supplier = this.mapToEntity(rows[0]!);

    if (payableDeltaMinor > 0n) {
      supplier.recordPayable(Money.fromMinorUnits(payableDeltaMinor));
    } else if (payableDeltaMinor < 0n) {
      supplier.settlePayable(Money.fromMinorUnits(-payableDeltaMinor));
    }

    if (advanceDeltaMinor > 0n) {
      supplier.recordAdvance(Money.fromMinorUnits(advanceDeltaMinor));
    } else if (advanceDeltaMinor < 0n) {
      supplier.consumeAdvance(Money.fromMinorUnits(-advanceDeltaMinor));
    }

    await this.save(supplier, client);
  }

  async list(
    query: ListSuppliersQuery,
  ): Promise<{ suppliers: Supplier[]; total: number }> {
    const db = this.getClient();
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (query.isActive !== undefined) {
      conditions.push(eq(suppliersTable.isActive, query.isActive));
    }

    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(suppliersTable.name, pattern),
          ilike(suppliersTable.code, pattern),
          ilike(suppliersTable.phone, pattern),
          ilike(suppliersTable.tin, pattern),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ total: count() })
      .from(suppliersTable)
      .where(whereClause);

    const rows = await db
      .select()
      .from(suppliersTable)
      .where(whereClause)
      .orderBy(desc(suppliersTable.createdAt))
      .limit(limit)
      .offset(offset);

    return {
      suppliers: rows.map((row) => this.mapToEntity(row)),
      total: Number(countResult?.total ?? 0),
    };
  }

  private mapToEntity(row: SupplierRow): Supplier {
    return new Supplier({
      id: row.id,
      code: row.code,
      name: row.name,
      tradeName: row.tradeName,
      tin: row.tin,
      contactPerson: row.contactPerson,
      phone: row.phone,
      email: row.email,
      address: row.address,
      paymentTermsDays: row.paymentTermsDays,
      creditLimit: row.creditLimit,
      currentPayableBalance: row.currentPayableBalance,
      advanceBalance: row.advanceBalance,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
