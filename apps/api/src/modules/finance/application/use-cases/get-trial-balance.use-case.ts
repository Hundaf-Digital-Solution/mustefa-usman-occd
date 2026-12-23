import { and, eq, inArray, lte, sql } from "drizzle-orm";
import { type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import {
  chartOfAccountsTable,
  journalEntriesTable,
  journalLinesTable,
  branchesTable,
} from "../../../../infrastructure/database/schema/index.js";
import {
  type TrialBalanceReportDto,
  type TrialBalanceRow,
  Money,
} from "@occd/contracts";
import { type AccountCategory, SYSTEM_ROLES } from "@occd/config";
import { AuthorizationError } from "../../../../shared/errors/app-error.js";

type DbClient = PostgresJsDatabase<Record<string, unknown>>;

interface UserContext {
  role?: string;
  branchId?: string;
}

export class GetTrialBalanceUseCase {
  constructor(private readonly db: DbClient) {}

  async execute(
    params: { asOfDate: string; branchId?: string },
    client?: unknown,
    userContext?: UserContext,
  ): Promise<TrialBalanceReportDto> {
    const dbClient = (client as DbClient) ?? this.db;

    // Enforce branch isolation for BRANCH_ADMIN
    if (userContext?.role === SYSTEM_ROLES.BRANCH_ADMIN) {
      if (!userContext.branchId) {
        throw new AuthorizationError(
          "Branch admin must be assigned to a branch.",
        );
      }
      if (params.branchId && params.branchId !== userContext.branchId) {
        throw new AuthorizationError(
          "Branch admin cannot request trial balance for another branch.",
        );
      }
      params.branchId = userContext.branchId;
    }

    // Optional branch name resolution
    let branchName: string | undefined;
    if (params.branchId) {
      const [branch] = await dbClient
        .select({ name: branchesTable.name })
        .from(branchesTable)
        .where(eq(branchesTable.id, params.branchId))
        .limit(1);
      branchName = branch?.name;
    }

    // Build conditions for posted journal lines (includes POSTED and compensated REVERSED entries)
    const conditions = [
      inArray(journalEntriesTable.status, ["POSTED", "REVERSED"]),
      lte(journalEntriesTable.entryDate, params.asOfDate),
    ];

    if (params.branchId) {
      conditions.push(eq(journalLinesTable.branchId, params.branchId));
    }

    const journalLinesSubquery = dbClient
      .select({
        accountId: journalLinesTable.accountId,
        totalDebit:
          sql<string>`COALESCE(SUM(${journalLinesTable.debitAmount}), '0.00')`.as(
            "sub_debit",
          ),
        totalCredit:
          sql<string>`COALESCE(SUM(${journalLinesTable.creditAmount}), '0.00')`.as(
            "sub_credit",
          ),
      })
      .from(journalLinesTable)
      .innerJoin(
        journalEntriesTable,
        eq(journalLinesTable.journalEntryId, journalEntriesTable.id),
      )
      .where(and(...conditions))
      .groupBy(journalLinesTable.accountId)
      .as("filtered_lines");

    // Aggregate debits and credits per account
    const aggregatedRows = await dbClient
      .select({
        accountId: chartOfAccountsTable.id,
        accountCode: chartOfAccountsTable.code,
        accountName: chartOfAccountsTable.name,
        category: chartOfAccountsTable.category,
        normalBalance: chartOfAccountsTable.normalBalance,
        totalDebit: sql<string>`COALESCE(${journalLinesSubquery.totalDebit}, '0.00')`,
        totalCredit: sql<string>`COALESCE(${journalLinesSubquery.totalCredit}, '0.00')`,
      })
      .from(chartOfAccountsTable)
      .leftJoin(
        journalLinesSubquery,
        eq(chartOfAccountsTable.id, journalLinesSubquery.accountId),
      )
      .where(eq(chartOfAccountsTable.isActive, true))
      .orderBy(chartOfAccountsTable.code);

    let sumDebit = Money.zero();
    let sumCredit = Money.zero();

    const rows: TrialBalanceRow[] = aggregatedRows.map((r) => {
      const debit = Money.fromDecimal(r.totalDebit ?? "0.00");
      const credit = Money.fromDecimal(r.totalCredit ?? "0.00");

      sumDebit = sumDebit.add(debit);
      sumCredit = sumCredit.add(credit);

      let balance: Money;
      if (r.normalBalance === "DEBIT") {
        balance = debit.subtract(credit);
      } else {
        balance = credit.subtract(debit);
      }

      return {
        accountId: r.accountId,
        accountCode: r.accountCode,
        accountName: r.accountName,
        category: r.category as AccountCategory,
        debit: debit.toFixed(2),
        credit: credit.toFixed(2),
        balance: balance.toFixed(2),
      };
    });

    return {
      asOfDate: params.asOfDate,
      branchId: params.branchId,
      branchName,
      rows,
      totalDebit: sumDebit.toFixed(2),
      totalCredit: sumCredit.toFixed(2),
      isBalanced: sumDebit.equals(sumCredit),
    };
  }
}
