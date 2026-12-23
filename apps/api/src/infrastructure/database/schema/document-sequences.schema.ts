import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Document Sequences Table
 *
 * Provides database-backed atomic sequence allocation for documents
 * (Sales, Payments, Delivery Notes) scoped strictly per branch.
 * Eliminates COUNT-based scans and concurrency race conditions.
 */
export const documentSequencesTable = pgTable(
  "document_sequences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    branchCode: varchar("branch_code", { length: 20 }).notNull(),
    documentType: varchar("document_type", { length: 50 }).notNull(), // 'SALE', 'PAYMENT'
    currentValue: integer("current_value").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("idx_doc_seq_branch_type").on(
      table.branchCode,
      table.documentType,
    ),
  ],
);

export type DocumentSequenceRow = typeof documentSequencesTable.$inferSelect;
export type NewDocumentSequenceRow = typeof documentSequencesTable.$inferInsert;
