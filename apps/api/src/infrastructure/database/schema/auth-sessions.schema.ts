import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users.schema.js";

/**
 * Auth Sessions Table - Server-side tracked refresh tokens with SHA-256 token hashing
 */
export const authSessionsTable = pgTable(
  "auth_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    tokenHash: varchar("token_hash", { length: 255 }).notNull().unique(),
    userAgent: text("user_agent"),
    ipAddress: varchar("ip_address", { length: 64 }),
    isRevoked: boolean("is_revoked").default(false).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_auth_sessions_user").on(table.userId),
    index("idx_auth_sessions_token_hash").on(table.tokenHash),
    index("idx_auth_sessions_expires_at").on(table.expiresAt),
  ],
);

export type AuthSessionRow = typeof authSessionsTable.$inferSelect;
export type NewAuthSessionRow = typeof authSessionsTable.$inferInsert;
