import { Router, Response, NextFunction } from "express";
import { z } from "zod";
import { AppRequest } from "../../../shared/types/index.js";
import { ApiResponse } from "@occd/contracts";
import { SYSTEM_ROLES } from "@occd/config";
import {
  authMiddleware,
  userRepository,
} from "../../auth/presentation/auth.routes.js";
import { logger } from "../../../config/logger.js";
import {
  auditLogRepository,
  type AuditLogListFilters,
} from "../infrastructure/drizzle-audit-log.repository.js";
import type { NewAuditLogRow } from "../../../infrastructure/database/schema/audit-logs.schema.js";

// ============================================================
// Audit Trail Recording Middleware
// ============================================================

/**
 * Request paths that are too noisy or carry no audit value.
 * Everything else that mutates state (POST/PUT/PATCH/DELETE) is recorded.
 */
const AUDIT_EXCLUDED_PATHS = ["/auth/refresh"];

function shouldAudit(method: string, path: string): boolean {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS")
    return false;
  return !AUDIT_EXCLUDED_PATHS.some((p) => path.endsWith(p));
}

/**
 * Fail-safe audit writer: an audit failure must never break or delay the
 * response it describes. Errors are logged and swallowed.
 */
async function recordAuditEntry(entry: NewAuditLogRow): Promise<void> {
  try {
    await auditLogRepository.record(entry);
  } catch (error) {
    logger.error({ err: error }, "Failed to write audit log entry");
  }
}

/**
 * Records every authenticated (or attempted) state-changing API request to
 * the immutable audit trail once the response finishes. Actor details are
 * enriched from the resolved principal when RBAC middleware populated it,
 * otherwise a single user lookup is performed after the response is sent.
 */
export function auditTrailMiddleware(
  req: AppRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!shouldAudit(req.method, req.path)) {
    next();
    return;
  }

  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    void (async () => {
      let actorUserId: string | undefined;
      let actorUsername: string | undefined;
      let actorRole: string | undefined;
      let branchId: string | undefined;

      const resolved = req.user?.resolved;
      if (resolved) {
        actorUserId = resolved.id;
        actorUsername = resolved.username;
        actorRole = resolved.role;
        branchId = resolved.branchId ?? undefined;
      } else if (req.user?.userId) {
        actorUserId = req.user.userId;
        try {
          const user = await userRepository.findById(req.user.userId);
          if (user) {
            actorUsername = user.username;
            actorRole = user.role;
            branchId = user.branchId ?? undefined;
          }
        } catch {
          // Actor enrichment is best-effort; the event is still recorded.
        }
      }

      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

      await recordAuditEntry({
        actorUserId,
        actorUsername,
        actorRole,
        branchId,
        method: req.method,
        path: req.originalUrl.slice(0, 500),
        statusCode: res.statusCode,
        durationMs: Math.round(durationMs),
        ipAddress:
          (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
          req.socket.remoteAddress ||
          undefined,
        userAgent:
          (req.headers["user-agent"] as string)?.slice(0, 500) || undefined,
        correlationId: req.correlationId,
        details:
          req.query && Object.keys(req.query).length > 0
            ? { query: req.query as Record<string, unknown> }
            : undefined,
      });
    })();
  });

  next();
}

// ============================================================
// Audit Log Query Router (/api/v1/audit-logs)
// ============================================================

const AuditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  branchId: z.string().uuid().optional(),
  actorUserId: z.string().uuid().optional(),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).optional(),
  path: z.string().max(200).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

const auditLogRouter: Router = Router();

auditLogRouter.get(
  "/",
  authMiddleware.requireAuth,
  authMiddleware.requireRole(
    SYSTEM_ROLES.SUPER_ADMIN,
    SYSTEM_ROLES.BRANCH_ADMIN,
  ),
  async (req: AppRequest, res: Response, next: NextFunction) => {
    try {
      const query = AuditLogQuerySchema.parse(req.query);
      const user = req.user?.resolved;

      const filters: AuditLogListFilters = {
        page: query.page,
        limit: query.limit,
        actorUserId: query.actorUserId,
        method: query.method,
        path: query.path,
        startDate: query.startDate,
        endDate: query.endDate,
      };

      // SUPER_ADMIN sees the whole organization; BRANCH_ADMIN is scoped
      // to their own branch's audit trail.
      if (user?.role === SYSTEM_ROLES.SUPER_ADMIN) {
        filters.branchId = query.branchId;
      } else {
        if (!user?.branchId) {
          res.status(403).json({
            success: false,
            error: { code: "FORBIDDEN", message: "No branch context assigned" },
          });
          return;
        }
        filters.branchId = user.branchId;
      }

      const result = await auditLogRepository.list(filters);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  },
);

export const auditLogRoutes: Router = auditLogRouter;
