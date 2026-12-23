import { eq } from "drizzle-orm";
import { DatabaseInstance } from "../../../infrastructure/database/client.js";
import {
  systemSettingsTable,
  customersTable,
  usersTable,
} from "../../../infrastructure/database/schema/index.js";
import {
  SystemSettingsRepositoryPort,
  UniversalCreditLimitResult,
} from "../application/ports/system-settings-repository.port.js";

const DEFAULT_UNIVERSAL_CREDIT_LIMIT = "25000.00";
const UNIVERSAL_CREDIT_LIMIT_KEY = "UNIVERSAL_CREDIT_LIMIT";

export class DrizzleSystemSettingsRepository implements SystemSettingsRepositoryPort {
  constructor(private readonly db: DatabaseInstance) {}

  async getUniversalCreditLimit(): Promise<UniversalCreditLimitResult> {
    const [row] = await this.db
      .select({
        value: systemSettingsTable.value,
        updatedAt: systemSettingsTable.updatedAt,
        updatedByUserId: systemSettingsTable.updatedByUserId,
        updatedByName: usersTable.fullName,
      })
      .from(systemSettingsTable)
      .leftJoin(
        usersTable,
        eq(systemSettingsTable.updatedByUserId, usersTable.id),
      )
      .where(eq(systemSettingsTable.key, UNIVERSAL_CREDIT_LIMIT_KEY))
      .limit(1);

    if (!row) {
      return {
        universalCreditLimit: DEFAULT_UNIVERSAL_CREDIT_LIMIT,
        updatedAt: new Date().toISOString(),
        updatedBy: null,
      };
    }

    return {
      universalCreditLimit: parseFloat(row.value).toFixed(2),
      updatedAt: row.updatedAt.toISOString(),
      updatedBy: row.updatedByName || row.updatedByUserId || null,
    };
  }

  async updateUniversalCreditLimit(
    amount: string,
    updatedByUserId?: string,
  ): Promise<UniversalCreditLimitResult> {
    const formattedAmount = parseFloat(amount).toFixed(2);
    const now = new Date();

    return await this.db.transaction(async (tx) => {
      // 1. Upsert system_settings entry
      await tx
        .insert(systemSettingsTable)
        .values({
          key: UNIVERSAL_CREDIT_LIMIT_KEY,
          value: formattedAmount,
          description:
            "Universal customer credit limit ceiling enforced enterprise-wide",
          updatedByUserId: updatedByUserId || null,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: systemSettingsTable.key,
          set: {
            value: formattedAmount,
            updatedByUserId: updatedByUserId || null,
            updatedAt: now,
          },
        });

      // 2. Enforce strictly flat credit limit across all existing customer profiles
      await tx.update(customersTable).set({
        creditLimit: formattedAmount,
        updatedAt: now,
      });

      // 3. Resolve user display name if available
      let updatedByName: string | null = null;
      if (updatedByUserId) {
        const [user] = await tx
          .select({ fullName: usersTable.fullName })
          .from(usersTable)
          .where(eq(usersTable.id, updatedByUserId))
          .limit(1);
        if (user) {
          updatedByName = user.fullName;
        }
      }

      return {
        universalCreditLimit: formattedAmount,
        updatedAt: now.toISOString(),
        updatedBy: updatedByName,
      };
    });
  }
}
