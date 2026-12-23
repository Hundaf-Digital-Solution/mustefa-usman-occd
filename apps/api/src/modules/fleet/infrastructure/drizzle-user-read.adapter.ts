import { eq, inArray } from "drizzle-orm";
import { usersTable } from "../../../infrastructure/database/schema/users.schema.js";
import {
  UserReadPort,
  UserReadModel,
} from "../application/ports/user-read.port.js";
import { type DbClient } from "./fleet-infrastructure.types.js";

export class DrizzleUserReadAdapter implements UserReadPort {
  constructor(private readonly db: DbClient) {}

  async getUserById(id: string): Promise<UserReadModel | null> {
    const rows = await this.db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        username: usersTable.username,
        phone: usersTable.phone,
        email: usersTable.email,
      })
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return rows[0]!;
  }

  async getUsersByIds(ids: string[]): Promise<UserReadModel[]> {
    if (ids.length === 0) return [];

    const rows = await this.db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        username: usersTable.username,
        phone: usersTable.phone,
        email: usersTable.email,
      })
      .from(usersTable)
      .where(inArray(usersTable.id, ids));

    return rows;
  }
}
