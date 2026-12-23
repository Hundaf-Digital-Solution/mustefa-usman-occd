import { eq, and } from "drizzle-orm";
import { createHash } from "node:crypto";
import { idempotencyKeysTable } from "../../../infrastructure/database/schema/idempotency-keys.schema.js";
import { type DbClient } from "./sales-infrastructure.types.js";
import {
  ConflictError,
  AuthorizationError,
} from "../../../shared/errors/app-error.js";

export function computeRequestHash(payload: unknown): string {
  function canonicalize(val: unknown): unknown {
    if (val === null || typeof val !== "object") return val;
    if (Array.isArray(val)) return val.map(canonicalize);
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(val as Record<string, unknown>).sort()) {
      if (key !== "idempotencyKey") {
        sorted[key] = canonicalize((val as Record<string, unknown>)[key]);
      }
    }
    return sorted;
  }
  const canonical = canonicalize(payload);
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

export interface ExistingIdempotencyResult<T> {
  cached: boolean;
  data: T;
}

export class DrizzleIdempotencyRepository {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async findExisting<T>(
    operationType: string,
    idempotencyKey: string,
    currentUserId: string,
    currentRequestHash: string,
    client?: unknown,
  ): Promise<T | null> {
    const db = this.getClient(client);

    const rows = await db
      .select()
      .from(idempotencyKeysTable)
      .where(
        and(
          eq(idempotencyKeysTable.operationType, operationType),
          eq(idempotencyKeysTable.idempotencyKey, idempotencyKey.trim()),
        ),
      )
      .limit(1);

    if (rows.length === 0) return null;

    const record = rows[0]!;

    // Verify ownership
    if (record.userId !== currentUserId) {
      throw new AuthorizationError(
        "Idempotency key belongs to another user. Cannot reuse idempotency keys across user accounts.",
      );
    }

    // Verify deterministic payload equality
    if (record.requestHash !== currentRequestHash) {
      throw new ConflictError(
        "Idempotency key collision: This idempotency key was already used with a different request payload.",
      );
    }

    if (record.status === "COMPLETED" && record.responseData) {
      return JSON.parse(record.responseData) as T;
    }

    if (record.status === "PROCESSING") {
      throw new ConflictError(
        "A request with this idempotency key is currently being processed. Please retry shortly.",
      );
    }

    return null;
  }

  async saveCompleted(
    params: {
      operationType: string;
      idempotencyKey: string;
      userId: string;
      branchId: string | null;
      requestHash: string;
      responseCode: number;
      responseData: unknown;
      resourceId: string | null;
    },
    client?: unknown,
  ): Promise<void> {
    const db = this.getClient(client);

    await db
      .insert(idempotencyKeysTable)
      .values({
        operationType: params.operationType,
        idempotencyKey: params.idempotencyKey.trim(),
        userId: params.userId,
        branchId: params.branchId,
        requestHash: params.requestHash,
        status: "COMPLETED",
        responseCode: params.responseCode,
        responseData: JSON.stringify(params.responseData),
        resourceId: params.resourceId,
        completedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          idempotencyKeysTable.operationType,
          idempotencyKeysTable.idempotencyKey,
        ],
        set: {
          status: "COMPLETED",
          responseCode: params.responseCode,
          responseData: JSON.stringify(params.responseData),
          resourceId: params.resourceId,
          completedAt: new Date(),
        },
      });
  }
}
