import { eq, and, or, ilike, count, desc } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import {
  usersTable,
  UserRow,
  NewUserRow,
} from "../../../infrastructure/database/schema/users.schema.js";
import { branchesTable } from "../../../infrastructure/database/schema/branches.schema.js";
import { driversTable } from "../../../infrastructure/database/schema/drivers.schema.js";
import { SYSTEM_ROLES } from "@occd/config";
import {
  UserRepositoryPort,
  UserListFilters,
} from "../application/ports/user-repository.port.js";
import { UserDto } from "@occd/contracts";

export class DrizzleUserRepository implements UserRepositoryPort {
  constructor(private readonly db: DatabaseInstance) {}

  async findMany(
    filters: UserListFilters,
  ): Promise<{ items: UserDto[]; total: number }> {
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const limit = filters.limit && filters.limit > 0 ? filters.limit : 50;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filters.branchId) {
      conditions.push(eq(usersTable.branchId, filters.branchId));
    }

    if (filters.role) {
      conditions.push(
        eq(usersTable.role, filters.role as typeof usersTable.$inferSelect.role),
      );
    }

    if (filters.isActive !== undefined) {
      conditions.push(eq(usersTable.isActive, filters.isActive));
    }

    if (filters.search && filters.search.trim()) {
      const s = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(usersTable.fullName, s),
          ilike(usersTable.username, s),
          ilike(usersTable.email, s),
          ilike(usersTable.phone, s),
          ilike(usersTable.role, s),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalResult] = await this.db
      .select({ total: count(usersTable.id) })
      .from(usersTable)
      .where(whereClause);

    const total = Number(totalResult?.total || 0);

    const rows = await this.db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        username: usersTable.username,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
        branchId: usersTable.branchId,
        isActive: usersTable.isActive,
        createdAt: usersTable.createdAt,
        updatedAt: usersTable.updatedAt,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
      })
      .from(usersTable)
      .leftJoin(branchesTable, eq(usersTable.branchId, branchesTable.id))
      .where(whereClause)
      .orderBy(desc(usersTable.createdAt))
      .limit(limit)
      .offset(offset);

    const items: UserDto[] = rows.map((r) => ({
      id: r.id,
      fullName: r.fullName,
      username: r.username,
      email: r.email,
      phone: r.phone,
      role: r.role as UserDto["role"],
      branchId: r.branchId,
      branchName: r.branchName,
      branchCode: r.branchCode,
      isActive: r.isActive,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));

    return { items, total };
  }

  async findById(id: string): Promise<UserDto | null> {
    const [row] = await this.db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        username: usersTable.username,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
        branchId: usersTable.branchId,
        isActive: usersTable.isActive,
        createdAt: usersTable.createdAt,
        updatedAt: usersTable.updatedAt,
        branchName: branchesTable.name,
        branchCode: branchesTable.code,
      })
      .from(usersTable)
      .leftJoin(branchesTable, eq(usersTable.branchId, branchesTable.id))
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!row) return null;

    return {
      id: row.id,
      fullName: row.fullName,
      username: row.username,
      email: row.email,
      phone: row.phone,
      role: row.role as UserDto["role"],
      branchId: row.branchId,
      branchName: row.branchName,
      branchCode: row.branchCode,
      isActive: row.isActive,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async findByUsername(username: string): Promise<UserRow | null> {
    const normalized = username.trim().toLowerCase();
    const user = await this.db.query.usersTable.findFirst({
      where: (u) => eq(u.username, normalized),
    });
    return user || null;
  }

  async findByEmail(email: string): Promise<UserRow | null> {
    const normalized = email.trim().toLowerCase();
    const user = await this.db.query.usersTable.findFirst({
      where: (u) => eq(u.email, normalized),
    });
    return user || null;
  }

  async create(data: NewUserRow): Promise<UserRow> {
    const [inserted] = await this.db
      .insert(usersTable)
      .values(data)
      .returning();
    if (
      inserted &&
      inserted.role === SYSTEM_ROLES.DRIVER &&
      inserted.branchId
    ) {
      try {
        const licenseNumber = `DL-${inserted.username.toUpperCase()}`;
        await this.db
          .insert(driversTable)
          .values({
            userId: inserted.id,
            branchId: inserted.branchId,
            licenseNumber,
            isActive: inserted.isActive ?? true,
          })
          .onConflictDoNothing();
      } catch (err) {
        console.error("Failed to auto-provision driver profile:", err);
      }
    }
    return inserted!;
  }

  async update(
    id: string,
    data: Partial<Omit<NewUserRow, "id" | "createdAt">>,
  ): Promise<UserRow> {
    const [updated] = await this.db
      .update(usersTable)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, id))
      .returning();

    if (updated && updated.role === SYSTEM_ROLES.DRIVER && updated.branchId) {
      try {
        const licenseNumber = `DL-${updated.username.toUpperCase()}`;
        await this.db
          .insert(driversTable)
          .values({
            userId: updated.id,
            branchId: updated.branchId,
            licenseNumber,
            isActive: updated.isActive ?? true,
          })
          .onConflictDoNothing();
      } catch (err) {
        // Ignore if conflict
      }
    }

    if (updated && data.branchId) {
      try {
        await this.db
          .update(driversTable)
          .set({ branchId: data.branchId })
          .where(eq(driversTable.userId, id));
      } catch (err) {
        // Ignore if user is not in driversTable
      }
    }

    return updated!;
  }

  async resetPassword(id: string, passwordHash: string): Promise<void> {
    await this.db
      .update(usersTable)
      .set({
        passwordHash,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, id));
  }

  async countByRole(branchId?: string): Promise<Record<string, number>> {
    const conditions = [];
    if (branchId) {
      conditions.push(eq(usersTable.branchId, branchId));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await this.db
      .select({
        role: usersTable.role,
        count: count(usersTable.id),
      })
      .from(usersTable)
      .where(whereClause)
      .groupBy(usersTable.role);

    const counts: Record<string, number> = {};
    for (const r of rows) {
      counts[r.role] = Number(r.count);
    }
    return counts;
  }
}
