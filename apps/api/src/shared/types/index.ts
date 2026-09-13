import { Request } from "express";

/**
 * Minimal authenticated principal attached by requireAuth (stateless JWT verification)
 */
export interface AuthenticatedUser {
  userId: string;
  sessionId: string;
  // Resolved on-demand when authoritative role/branch verification is performed
  resolved?: {
    id: string;
    fullName: string;
    username: string;
    email: string | null;
    role: string;
    branchId?: string | null;
    isActive: boolean;
  };
}

export interface AppRequest extends Request {
  correlationId?: string;
  user?: AuthenticatedUser;
}
