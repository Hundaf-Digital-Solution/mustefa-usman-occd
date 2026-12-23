import { pgTable, varchar, text, uuid, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users.schema.js";

/**
 * System Settings Table - Company-wide operational policies and limits
 */
export const systemSettingsTable = pgTable("system_settings", {
  key: varchar("key", { length: 50 }).primaryKey(),
  value: text("value").notNull(),
  description: text("description"),
  updatedByUserId: uuid("updated_by_user_id").references(() => usersTable.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type SystemSettingRow = typeof systemSettingsTable.$inferSelect;
export type NewSystemSettingRow = typeof systemSettingsTable.$inferInsert;
