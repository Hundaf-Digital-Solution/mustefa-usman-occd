import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { type SystemRole } from "@occd/config";

/**
 * Users Table - Core user directory supporting branch assignment and system roles
 * (Authentication credentials will be integrated in the upcoming Auth milestone)
 */
export const usersTable = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    branchId: uuid("branch_id").references(() => branchesTable.id, {
      onDelete: "restrict",
    }),
    fullName: varchar("full_name", { length: 150 }).notNull(),
    username: varchar("username", { length: 64 }).notNull().unique(),
    email: varchar("email", { length: 255 }).unique(),
    phone: varchar("phone", { length: 50 }),
    role: varchar("role", { length: 50 }).$type<SystemRole>().notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("users_branch_idx").on(table.branchId),
    index("users_role_idx").on(table.role),
    index("users_username_idx").on(table.username),
  ],
);

export type UserRow = typeof usersTable.$inferSelect;
export type NewUserRow = typeof usersTable.$inferInsert;
