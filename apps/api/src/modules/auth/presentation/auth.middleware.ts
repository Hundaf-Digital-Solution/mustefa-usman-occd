import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import {
  AuthenticationError,
  AuthorizationError,
} from "../../../shared/errors/app-error.js";
import { TokenServicePort } from "../application/ports/token-service.port.js";
import { AuthUserRepositoryPort } from "../application/ports/auth-user-repository.port.js";
import { SYSTEM_ROLES, type SystemRole } from "@occd/config";

export function createAuthMiddleware(
  tokenService: TokenServicePort,
  userRepository: AuthUserRepositoryPort,
) {
  /**
   * Primary Stateless Authentication Guard (Section 12 & 13)
   * Statelessly verifies access token signature and expiration in-memory.
   * Does NOT automatically query PostgreSQL on every ordinary request.
   * Attaches minimal authenticated principal (userId, sessionId) to request context.
   */
  const requireAuth = (
    req: AppRequest,
    _res: Response,
    next: NextFunction,
  ): void => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new AuthenticationError(
          "Authentication required: Missing Bearer token",
        );
      }

      const token = authHeader.substring(7).trim();
      if (!token) {
        throw new AuthenticationError(
          "Authentication required: Empty Bearer token",
        );
      }

      // Verify JWT signature and expiration statelessly in memory
      const payload = tokenService.verifyAccessToken(token);

      // Attach minimal authenticated principal
      req.user = {
        userId: payload.sub,
        sessionId: payload.sid,
      };

      next();
    } catch (error) {
      next(error);
    }
  };

  /**
   * Resolves the authoritative server-side user record on-demand
   * when role or branch authorization is required (Section 13, 14, 15)
   */
  const getAuthoritativeUser = async (req: AppRequest) => {
    if (!req.user?.userId) {
      throw new AuthenticationError(
        "Authentication required before authorization",
      );
    }

    if (req.user.resolved) {
      return req.user.resolved;
    }

    const user = await userRepository.findById(req.user.userId);
    if (!user) {
      throw new AuthenticationError(
        "Authentication failed: User identity no longer exists",
      );
    }

    if (!user.isActive) {
      throw new AuthenticationError(
        "Authentication failed: User account is inactive",
      );
    }

    req.user.resolved = {
      id: user.id,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      role: user.role,
      branchId: user.branchId,
      isActive: user.isActive,
    };

    return req.user.resolved;
  };

  /**
   * Role-Based Access Control (RBAC) Guard (Section 14)
   * Resolves server-side user and verifies authoritative role matches allowed roles
   */
  const requireRole = (...allowedRoles: SystemRole[]) => {
    return async (
      req: AppRequest,
      _res: Response,
      next: NextFunction,
    ): Promise<void> => {
      try {
        const user = await getAuthoritativeUser(req);

        if (!allowedRoles.includes(user.role as SystemRole)) {
          throw new AuthorizationError(
            `Access forbidden: Role '${user.role}' does not possess required privileges`,
          );
        }

        next();
      } catch (error) {
        next(error);
      }
    };
  };

  /**
   * Branch Scoping & Multi-Tenant Isolation Guard (Section 15 & 16)
   * Resolves server-side user and enforces authoritative branch boundaries.
   * SUPER_ADMIN is granted organization-wide access.
   * BRANCH_ADMIN and DRIVER are strictly bound to their assigned branch.
   */
  const requireBranchAccess = (
    extractBranchId: (req: AppRequest) => string | undefined | null,
  ) => {
    return async (
      req: AppRequest,
      _res: Response,
      next: NextFunction,
    ): Promise<void> => {
      try {
        const user = await getAuthoritativeUser(req);

        // SUPER_ADMIN has organization-wide privileges
        if (user.role === SYSTEM_ROLES.SUPER_ADMIN) {
          return next();
        }

        const requestedBranchId = extractBranchId(req);
        if (!requestedBranchId) {
          return next();
        }

        // User must have an assigned branch
        if (!user.branchId) {
          throw new AuthorizationError(
            "Forbidden: User does not have an assigned branch context",
          );
        }

        // Must match assigned branch
        if (user.branchId !== requestedBranchId) {
          throw new AuthorizationError(
            "Forbidden: You are not authorized to access operational data for this branch",
          );
        }

        next();
      } catch (error) {
        next(error);
      }
    };
  };

  return {
    requireAuth,
    requireRole,
    requireBranchAccess,
    getAuthoritativeUser,
  };
}
