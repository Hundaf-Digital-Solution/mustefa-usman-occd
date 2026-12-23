import { AuthSession } from "../../domain/auth.types.js";

/**
 * Persistence Port for Server-side Refresh Sessions
 */
export interface AuthSessionRepositoryPort {
  /**
   * Persists a newly initiated hashed refresh session
   */
  create(session: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    userAgent?: string | null;
    ipAddress?: string | null;
  }): Promise<AuthSession>;

  /**
   * Finds an active or historical session by its hashed token
   */
  findByTokenHash(tokenHash: string): Promise<AuthSession | null>;

  /**
   * Rotates a session's token hash and updates its expiration timestamp
   */
  rotate(
    sessionId: string,
    newTokenHash: string,
    newExpiresAt: Date,
  ): Promise<void>;

  /**
   * Marks a session as revoked
   */
  revoke(sessionId: string): Promise<void>;

  /**
   * Revokes all active sessions belonging to a specific user (e.g. on credential reset or status deactivation)
   */
  revokeAllForUser(userId: string): Promise<void>;
}
