import { eq, and, count, desc, asc, or, ilike, gt } from "drizzle-orm";
import {
  customersTable,
  CustomerRow,
} from "../../../infrastructure/database/schema/customers.schema.js";
import {
  CustomerRepositoryPort,
  ListCustomersParams,
} from "../application/ports/customer-repository.port.js";
import { Customer } from "../domain/customer.entity.js";
import { type DbClient } from "./sales-infrastructure.types.js";

export class DrizzleCustomerRepository implements CustomerRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async findById(id: string, client?: unknown): Promise<Customer | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(customersTable)
      .where(eq(customersTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByIdForUpdate(
    id: string,
    client?: unknown,
  ): Promise<Customer | null> {
    const db = this.getClient(client);
    const rows = await db
      .select()
      .from(customersTable)
      .where(eq(customersTable.id, id))
      .for("update")
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async findByPhone(
    phone: string,
    branchId?: string,
    client?: unknown,
  ): Promise<Customer | null> {
    const db = this.getClient(client);
    const conditions = [eq(customersTable.phone, phone.trim())];
    if (branchId) {
      conditions.push(eq(customersTable.branchId, branchId));
    }

    const rows = await db
      .select()
      .from(customersTable)
      .where(and(...conditions))
      .limit(1);

    if (rows.length === 0) return null;
    return this.mapToEntity(rows[0]!);
  }

  async list(
    params: ListCustomersParams,
    client?: unknown,
  ): Promise<{ customers: Customer[]; total: number }> {
    const db = this.getClient(client);
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (params.branchId) {
      conditions.push(eq(customersTable.branchId, params.branchId));
    }

    if (params.isActive !== undefined) {
      conditions.push(eq(customersTable.isActive, params.isActive));
    }

    if (params.hasCreditBalance !== undefined) {
      if (params.hasCreditBalance) {
        conditions.push(gt(customersTable.currentCreditBalance, "0.00"));
      } else {
        conditions.push(eq(customersTable.currentCreditBalance, "0.00"));
      }
    }

    if (params.search) {
      const s = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(customersTable.name, s),
          ilike(customersTable.businessName, s),
          ilike(customersTable.phone, s),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult] = await db
      .select({ total: count() })
      .from(customersTable)
      .where(whereClause);

    const total = countResult?.total || 0;

    const orderCol =
      params.sortBy === "name"
        ? customersTable.name
        : params.sortBy === "currentCreditBalance"
          ? customersTable.currentCreditBalance
          : customersTable.createdAt;

    const orderDirection =
      params.sortOrder === "asc" ? asc(orderCol) : desc(orderCol);

    const rows = await db
      .select()
      .from(customersTable)
      .where(whereClause)
      .orderBy(orderDirection)
      .limit(limit)
      .offset(offset);

    return {
      customers: rows.map((r) => this.mapToEntity(r)),
      total,
    };
  }

  async save(customer: Customer, client?: unknown): Promise<Customer> {
    const db = this.getClient(client);
    const json = customer.toJSON();

    await db
      .insert(customersTable)
      .values({
        id: json.id,
        branchId: json.branchId,
        name: json.name,
        businessName: json.businessName ?? null,
        phone: json.phone,
        alternatePhone: json.alternatePhone ?? null,
        address: json.address ?? null,
        creditLimit: json.creditLimit,
        currentCreditBalance: json.currentCreditBalance,
        advanceBalance: json.advanceBalance ?? "0.00",
        isActive: json.isActive,
        createdAt: json.createdAt,
        updatedAt: json.updatedAt,
      })
      .onConflictDoUpdate({
        target: [customersTable.id],
        set: {
          name: json.name,
          businessName: json.businessName ?? null,
          phone: json.phone,
          alternatePhone: json.alternatePhone ?? null,
          address: json.address ?? null,
          creditLimit: json.creditLimit,
          currentCreditBalance: json.currentCreditBalance,
          advanceBalance: json.advanceBalance ?? "0.00",
          isActive: json.isActive,
          updatedAt: json.updatedAt,
        },
      });

    return customer;
  }

  async exists(id: string, client?: unknown): Promise<boolean> {
    const db = this.getClient(client);
    const rows = await db
      .select({ id: customersTable.id })
      .from(customersTable)
      .where(eq(customersTable.id, id))
      .limit(1);

    return rows.length > 0;
  }

  private mapToEntity(row: CustomerRow): Customer {
    return new Customer({
      id: row.id,
      branchId: row.branchId,
      name: row.name,
      businessName: row.businessName,
      phone: row.phone,
      alternatePhone: row.alternatePhone,
      address: row.address,
      creditLimit: row.creditLimit,
      currentCreditBalance: row.currentCreditBalance,
      advanceBalance: row.advanceBalance ?? "0.00",
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
