import { type SystemRole } from "@occd/config";

/**
 * Minimal authenticated principal attached by requireAuth
 * Stateless; contains only subject and session claims verified from JWT
 */
export interface AuthenticatedPrincipal {
  userId: string;
  sessionId: string;
}

/**
 * Server-side resolved authoritative user identity
 * Fetched on-demand from PostgreSQL when role or branch authorization is required
 */
export interface AuthoritativeUser {
  id: string;
  fullName: string;
  username: string;
  email: string | null;
  role: SystemRole;
  branchId: string | null;
  isActive: boolean;
}

/**
 * Access Token Payload stored inside signed JWTs
 * Strictly minimized per ADR 003: contains only sub, sid, iat, exp
 * Authoritative role and branch scoping are resolved server-side
 */
export interface AccessTokenPayload {
  sub: string; // User UUID
  sid: string; // Session UUID
  iat?: number;
  exp?: number;
}

/**
 * Domain Auth Session representation
 */
export interface AuthSession {
  id: string;
  userId: string;
  tokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  isRevoked: boolean;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
