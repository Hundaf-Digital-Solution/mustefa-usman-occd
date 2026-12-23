import { eq, or } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import {
  usersTable,
  UserRow,
  NewUserRow,
} from "../../../infrastructure/database/schema/users.schema.js";
import {
  AuthUserRepositoryPort,
  UserWithBranch,
} from "../application/ports/auth-user-repository.port.js";

export class DrizzleAuthUserRepository implements AuthUserRepositoryPort {
  constructor(private readonly db: DatabaseInstance) {}

  async findById(id: string): Promise<UserWithBranch | null> {
    const user = await this.db.query.usersTable.findFirst({
      where: (u) => eq(u.id, id),
      with: {
        branch: true,
      },
    });

    return user || null;
  }

  async findByUsernameOrEmail(
    identifier: string,
  ): Promise<UserWithBranch | null> {
    const normalized = identifier.trim().toLowerCase();
    const user = await this.db.query.usersTable.findFirst({
      where: (u) => or(eq(u.username, normalized), eq(u.email, normalized)),
      with: {
        branch: true,
      },
    });

    return user || null;
  }

  async createUser(data: NewUserRow): Promise<UserRow> {
    const [inserted] = await this.db
      .insert(usersTable)
      .values(data)
      .returning();

    return inserted!;
  }
}
