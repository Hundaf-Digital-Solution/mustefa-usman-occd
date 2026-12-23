import {
  pgTable,
  uuid,
  varchar,
  date,
  timestamp,
  integer,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users.schema.js";
import { type FiscalCalendarType, type PeriodStatus } from "@occd/config";

/**
 * Fiscal Years Table - Defines calendar system and annual boundaries for accounting
 */
export const fiscalYearsTable = pgTable(
  "fiscal_years",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 50 }).notNull().unique(),
    calendarType: varchar("calendar_type", { length: 30 })
      .$type<FiscalCalendarType>()
      .notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    status: varchar("status", { length: 20 })
      .$type<PeriodStatus>()
      .default("OPEN")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedByUserId: uuid("closed_by_user_id").references(() => usersTable.id, {
      onDelete: "restrict",
    }),
  },
  (table) => [
    index("idx_fiscal_years_status").on(table.status),
    index("idx_fiscal_years_dates").on(table.startDate, table.endDate),
  ],
);

/**
 * Accounting Periods Table - Monthly / period sub-intervals belonging to a fiscal year
 */
export const accountingPeriodsTable = pgTable(
  "accounting_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fiscalYearId: uuid("fiscal_year_id")
      .notNull()
      .references(() => fiscalYearsTable.id, { onDelete: "restrict" }),
    periodNumber: integer("period_number").notNull(),
    name: varchar("name", { length: 50 }).notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    status: varchar("status", { length: 20 })
      .$type<PeriodStatus>()
      .default("OPEN")
      .notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedByUserId: uuid("closed_by_user_id").references(() => usersTable.id, {
      onDelete: "restrict",
    }),
  },
  (table) => [
    uniqueIndex("idx_accounting_periods_year_num").on(
      table.fiscalYearId,
      table.periodNumber,
    ),
    index("idx_accounting_periods_dates").on(table.startDate, table.endDate),
    index("idx_accounting_periods_status").on(table.status),
  ],
);
