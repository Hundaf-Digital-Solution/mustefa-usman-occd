import { Request } from "express";

/**
 * Express Request augmented with correlation and context metadata
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: string;
  branchId?: string | null;
}

export interface AppRequest extends Request {
  correlationId?: string;
  user?: AuthenticatedUser;
}
