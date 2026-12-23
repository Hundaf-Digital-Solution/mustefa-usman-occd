import { eq } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import { authSessionsTable } from "../../../infrastructure/database/schema/auth-sessions.schema.js";
import { AuthSessionRepositoryPort } from "../application/ports/auth-session-repository.port.js";
import { AuthSession } from "../domain/auth.types.js";

export class DrizzleAuthSessionRepository implements AuthSessionRepositoryPort {
  constructor(private readonly db: DatabaseInstance) {}

  async create(session: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    userAgent?: string | null;
    ipAddress?: string | null;
  }): Promise<AuthSession> {
    const [inserted] = await this.db
      .insert(authSessionsTable)
      .values({
        userId: session.userId,
        tokenHash: session.tokenHash,
        expiresAt: session.expiresAt,
        userAgent: session.userAgent || null,
        ipAddress: session.ipAddress || null,
      })
      .returning();

    return this.mapToDomain(inserted!);
  }

  async findByTokenHash(tokenHash: string): Promise<AuthSession | null> {
    const session = await this.db.query.authSessionsTable.findFirst({
      where: (s) => eq(s.tokenHash, tokenHash),
    });

    if (!session) return null;
    return this.mapToDomain(session);
  }

  async rotate(
    sessionId: string,
    newTokenHash: string,
    newExpiresAt: Date,
  ): Promise<void> {
    await this.db
      .update(authSessionsTable)
      .set({
        tokenHash: newTokenHash,
        expiresAt: newExpiresAt,
        updatedAt: new Date(),
      })
      .where(eq(authSessionsTable.id, sessionId));
  }

  async revoke(sessionId: string): Promise<void> {
    await this.db
      .update(authSessionsTable)
      .set({
        isRevoked: true,
        updatedAt: new Date(),
      })
      .where(eq(authSessionsTable.id, sessionId));
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.db
      .update(authSessionsTable)
      .set({
        isRevoked: true,
        updatedAt: new Date(),
      })
      .where(eq(authSessionsTable.userId, userId));
  }

  private mapToDomain(row: typeof authSessionsTable.$inferSelect): AuthSession {
    return {
      id: row.id,
      userId: row.userId,
      tokenHash: row.tokenHash,
      userAgent: row.userAgent,
      ipAddress: row.ipAddress,
      isRevoked: row.isRevoked,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
