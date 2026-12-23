import { eq, and, gt, asc, sql } from "drizzle-orm";
import {
  customerAdvancesTable,
  customerAdvanceApplicationsTable,
  CustomerAdvanceRow,
} from "../../../infrastructure/database/schema/customer-advances.schema.js";
import { type DbClient } from "./sales-infrastructure.types.js";
import { Money } from "@occd/contracts";
import {
  BusinessRuleError,
  NotFoundError,
} from "../../../shared/errors/app-error.js";

export class DrizzleCustomerAdvanceRepository {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async createAdvance(
    data: {
      customerId: string;
      paymentId: string;
      amount: string;
    },
    client?: unknown,
  ): Promise<CustomerAdvanceRow> {
    const db = this.getClient(client);
    const amt = Money.fromDecimal(data.amount);
    if (!amt.isPositive()) {
      throw new BusinessRuleError(
        "Advance amount must be strictly greater than zero.",
      );
    }

    const [row] = await db
      .insert(customerAdvancesTable)
      .values({
        customerId: data.customerId,
        paymentId: data.paymentId,
        initialAmount: amt.toFixed(2),
        consumedAmount: "0.00",
        remainingAmount: amt.toFixed(2),
        status: "ACTIVE",
      })
      .returning();

    if (!row) {
      throw new Error("Failed to create customer advance record.");
    }
    return row;
  }

  async findActiveByCustomerIdForUpdate(
    customerId: string,
    client: unknown,
  ): Promise<CustomerAdvanceRow[]> {
    const db = this.getClient(client);
    return db
      .select()
      .from(customerAdvancesTable)
      .where(
        and(
          eq(customerAdvancesTable.customerId, customerId),
          eq(customerAdvancesTable.status, "ACTIVE"),
          gt(customerAdvancesTable.remainingAmount, "0.00"),
        ),
      )
      .orderBy(asc(customerAdvancesTable.createdAt))
      .for("update");
  }

  async applyAdvance(
    advanceId: string,
    deltaAmount: string,
    client: unknown,
  ): Promise<CustomerAdvanceRow> {
    const db = this.getClient(client);
    const delta = Money.fromDecimal(deltaAmount);
    if (!delta.isPositive()) {
      throw new BusinessRuleError("Applied advance delta must be positive.");
    }

    const [row] = await db
      .select()
      .from(customerAdvancesTable)
      .where(eq(customerAdvancesTable.id, advanceId))
      .for("update")
      .limit(1);

    if (!row) {
      throw new NotFoundError(
        `Customer advance record '${advanceId}' not found.`,
      );
    }

    const remaining = Money.fromDecimal(row.remainingAmount);
    if (delta.greaterThan(remaining)) {
      throw new BusinessRuleError(
        `Cannot apply ${delta.toFixed(2)} ETB against advance tranche with only ${remaining.toFixed(2)} ETB remaining.`,
      );
    }

    const newRemaining = remaining.subtract(delta);
    const newConsumed = Money.fromDecimal(row.consumedAmount).add(delta);
    const newStatus = newRemaining.isZero() ? "FULLY_CONSUMED" : "ACTIVE";

    const [updated] = await db
      .update(customerAdvancesTable)
      .set({
        remainingAmount: newRemaining.toFixed(2),
        consumedAmount: newConsumed.toFixed(2),
        status: newStatus,
        updatedAt: new Date(),
      })
      .where(eq(customerAdvancesTable.id, advanceId))
      .returning();

    return updated!;
  }

  async recordApplication(
    data: {
      advanceId: string;
      saleId: string;
      appliedAmount: string;
      appliedByUserId: string;
    },
    client: unknown,
  ): Promise<void> {
    const db = this.getClient(client);
    await db.insert(customerAdvanceApplicationsTable).values({
      advanceId: data.advanceId,
      saleId: data.saleId,
      appliedAmount: data.appliedAmount,
      appliedByUserId: data.appliedByUserId,
    });
  }

  async getTotalAvailableAdvance(
    customerId: string,
    client?: unknown,
  ): Promise<Money> {
    const db = this.getClient(client);
    const [result] = await db
      .select({
        total: sql<string>`COALESCE(SUM(${customerAdvancesTable.remainingAmount}), '0.00')`,
      })
      .from(customerAdvancesTable)
      .where(
        and(
          eq(customerAdvancesTable.customerId, customerId),
          eq(customerAdvancesTable.status, "ACTIVE"),
        ),
      );

    return Money.fromDecimal(result?.total || "0.00");
  }
}
