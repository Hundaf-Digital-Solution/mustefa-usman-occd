import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { Expense } from "../domain/expense.entity.js";
import { type ExpenseRepositoryPort } from "../application/ports/expense.repository.port.js";
import {
  expensesTable,
  branchesTable,
  chartOfAccountsTable,
  financialAccountsTable,
  usersTable,
  documentSequencesTable,
} from "../../../infrastructure/database/schema/index.js";
import { eq, and, sql, desc, gte, lte, ilike, or } from "drizzle-orm";
import { type ExpenseDto, type ListExpensesQuery } from "@occd/contracts";
import { alias } from "drizzle-orm/pg-core";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

export class DrizzleExpenseRepository implements ExpenseRepositoryPort {
  constructor(private readonly defaultDb: DbClient) {}

  private getClient(client?: unknown): DbClient {
    return (client as DbClient) ?? this.defaultDb;
  }

  async save(expense: Expense, client?: unknown): Promise<Expense> {
    const db = this.getClient(client);

    await db
      .insert(expensesTable)
      .values({
        id: expense.id,
        expenseNumber: expense.expenseNumber,
        branchId: expense.branchId,
        categoryAccountId: expense.categoryAccountId,
        amount: expense.amount,
        financialAccountId: expense.financialAccountId,
        payee: expense.payee,
        description: expense.description,
        receiptReference: expense.receiptReference ?? null,
        status: expense.status,
        createdByUserId: expense.createdByUserId,
        approvedByUserId: expense.approvedByUserId ?? null,
        createdAt: expense.createdAt,
      })
      .onConflictDoUpdate({
        target: expensesTable.id,
        set: {
          status: expense.status,
          approvedByUserId: expense.approvedByUserId ?? null,
        },
      });

    return expense;
  }

  async findById(id: string, client?: unknown): Promise<Expense | null> {
    const db = this.getClient(client);
    const [row] = await db
      .select()
      .from(expensesTable)
      .where(eq(expensesTable.id, id))
      .limit(1);

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async findByIdForUpdate(
    id: string,
    client?: unknown,
  ): Promise<Expense | null> {
    const db = this.getClient(client);
    const [row] = await db
      .select()
      .from(expensesTable)
      .where(eq(expensesTable.id, id))
      .for("update")
      .limit(1);

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async findByExpenseNumber(
    expenseNumber: string,
    client?: unknown,
  ): Promise<Expense | null> {
    const db = this.getClient(client);
    const [row] = await db
      .select()
      .from(expensesTable)
      .where(eq(expensesTable.expenseNumber, expenseNumber))
      .limit(1);

    if (!row) return null;
    return this.mapToEntity(row);
  }

  async generateNextExpenseNumber(
    branchCode?: string | null,
    client?: unknown,
  ): Promise<string> {
    const db = this.getClient(client);
    const cleanBranch = branchCode
      ? branchCode
          .replace(/[^A-Za-z0-9]/g, "")
          .slice(0, 4)
          .toUpperCase()
      : "CENTRAL";
    const prefix = `EXP-${cleanBranch}-`;

    const result = await db
      .insert(documentSequencesTable)
      .values({
        branchCode: cleanBranch,
        documentType: "EXPENSE",
        currentValue: 1,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          documentSequencesTable.branchCode,
          documentSequencesTable.documentType,
        ],
        set: {
          currentValue: sql`${documentSequencesTable.currentValue} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning({ currentValue: documentSequencesTable.currentValue });

    const seq = result[0]?.currentValue ?? 1;
    return `${prefix}${seq.toString().padStart(5, "0")}`;
  }

  async list(
    params: ListExpensesQuery,
    client?: unknown,
  ): Promise<{ expenses: ExpenseDto[]; total: number }> {
    const db = this.getClient(client);

    const conditions = [];
    if (params.branchId) {
      conditions.push(eq(expensesTable.branchId, params.branchId));
    }
    if (params.status) {
      conditions.push(eq(expensesTable.status, params.status));
    }
    if (params.startDate) {
      conditions.push(
        gte(
          expensesTable.createdAt,
          new Date(`${params.startDate}T00:00:00.000Z`),
        ),
      );
    }
    if (params.endDate) {
      conditions.push(
        lte(
          expensesTable.createdAt,
          new Date(`${params.endDate}T23:59:59.999Z`),
        ),
      );
    }
    if (params.search) {
      const pattern = `%${params.search}%`;
      conditions.push(
        or(
          ilike(expensesTable.expenseNumber, pattern),
          ilike(expensesTable.payee, pattern),
          ilike(expensesTable.description, pattern),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Total count
    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(expensesTable)
      .where(whereClause);

    const total = Number(countResult?.count ?? 0);
    if (total === 0) {
      return { expenses: [], total: 0 };
    }

    const createdByUser = alias(usersTable, "creator");
    const approvedByUser = alias(usersTable, "approver");

    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const offset = (page - 1) * limit;

    const rows = await db
      .select({
        expense: expensesTable,
        branchName: branchesTable.name,
        categoryAccountCode: chartOfAccountsTable.code,
        categoryAccountName: chartOfAccountsTable.name,
        financialAccountName: financialAccountsTable.name,
        createdByName: createdByUser.fullName,
        approvedByName: approvedByUser.fullName,
      })
      .from(expensesTable)
      .leftJoin(branchesTable, eq(expensesTable.branchId, branchesTable.id))
      .leftJoin(
        chartOfAccountsTable,
        eq(expensesTable.categoryAccountId, chartOfAccountsTable.id),
      )
      .leftJoin(
        financialAccountsTable,
        eq(expensesTable.financialAccountId, financialAccountsTable.id),
      )
      .leftJoin(
        createdByUser,
        eq(expensesTable.createdByUserId, createdByUser.id),
      )
      .leftJoin(
        approvedByUser,
        eq(expensesTable.approvedByUserId, approvedByUser.id),
      )
      .where(whereClause)
      .orderBy(desc(expensesTable.createdAt))
      .limit(limit)
      .offset(offset);

    const expenses: ExpenseDto[] = rows.map((r) => ({
      id: r.expense.id,
      expenseNumber: r.expense.expenseNumber,
      branchId: r.expense.branchId,
      branchName: r.branchName,
      categoryAccountId: r.expense.categoryAccountId,
      categoryAccountCode: r.categoryAccountCode ?? "",
      categoryAccountName: r.categoryAccountName ?? "",
      amount: r.expense.amount,
      financialAccountId: r.expense.financialAccountId,
      financialAccountName: r.financialAccountName ?? "",
      payee: r.expense.payee,
      description: r.expense.description,
      receiptReference: r.expense.receiptReference,
      status: r.expense.status,
      createdByUserId: r.expense.createdByUserId,
      createdByName: r.createdByName,
      approvedByUserId: r.expense.approvedByUserId,
      approvedByName: r.approvedByName,
      createdAt: r.expense.createdAt.toISOString(),
    }));

    return { expenses, total };
  }

  async getDtoById(id: string, client?: unknown): Promise<ExpenseDto | null> {
    const db = this.getClient(client);

    const createdByUser = alias(usersTable, "creator");
    const approvedByUser = alias(usersTable, "approver");

    const [row] = await db
      .select({
        expense: expensesTable,
        branchName: branchesTable.name,
        categoryAccountCode: chartOfAccountsTable.code,
        categoryAccountName: chartOfAccountsTable.name,
        financialAccountName: financialAccountsTable.name,
        createdByName: createdByUser.fullName,
        approvedByName: approvedByUser.fullName,
      })
      .from(expensesTable)
      .leftJoin(branchesTable, eq(expensesTable.branchId, branchesTable.id))
      .leftJoin(
        chartOfAccountsTable,
        eq(expensesTable.categoryAccountId, chartOfAccountsTable.id),
      )
      .leftJoin(
        financialAccountsTable,
        eq(expensesTable.financialAccountId, financialAccountsTable.id),
      )
      .leftJoin(
        createdByUser,
        eq(expensesTable.createdByUserId, createdByUser.id),
      )
      .leftJoin(
        approvedByUser,
        eq(expensesTable.approvedByUserId, approvedByUser.id),
      )
      .where(eq(expensesTable.id, id))
      .limit(1);

    if (!row) return null;

    return {
      id: row.expense.id,
      expenseNumber: row.expense.expenseNumber,
      branchId: row.expense.branchId,
      branchName: row.branchName,
      categoryAccountId: row.expense.categoryAccountId,
      categoryAccountCode: row.categoryAccountCode ?? "",
      categoryAccountName: row.categoryAccountName ?? "",
      amount: row.expense.amount,
      financialAccountId: row.expense.financialAccountId,
      financialAccountName: row.financialAccountName ?? "",
      payee: row.expense.payee,
      description: row.expense.description,
      receiptReference: row.expense.receiptReference,
      status: row.expense.status,
      createdByUserId: row.expense.createdByUserId,
      createdByName: row.createdByName,
      approvedByUserId: row.expense.approvedByUserId,
      approvedByName: row.approvedByName,
      createdAt: row.expense.createdAt.toISOString(),
    };
  }

  private mapToEntity(row: typeof expensesTable.$inferSelect): Expense {
    return Expense.reconstitute({
      id: row.id,
      expenseNumber: row.expenseNumber,
      branchId: row.branchId,
      categoryAccountId: row.categoryAccountId,
      amount: row.amount,
      financialAccountId: row.financialAccountId,
      payee: row.payee,
      description: row.description,
      receiptReference: row.receiptReference,
      status: row.status,
      createdByUserId: row.createdByUserId,
      approvedByUserId: row.approvedByUserId,
      createdAt: row.createdAt,
    });
  }
}
