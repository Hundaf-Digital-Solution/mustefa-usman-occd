import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  timestamp,
  date,
  index,
} from "drizzle-orm/pg-core";
import { branchesTable } from "./branches.schema.js";
import { suppliersTable } from "./suppliers.schema.js";
import { productVariantsTable } from "./products.schema.js";
import { usersTable } from "./users.schema.js";
import { financialAccountsTable } from "./financial-accounts.schema.js";
import { journalEntriesTable } from "./journals.schema.js";
import {
  type PurchaseOrderStatus,
  type GoodsReceiptStatus,
  type PurchaseInvoiceStatus,
  type SupplierAdvanceStatus,
} from "@occd/config";

/**
 * Purchase Orders Table - Commercial purchase contracts with suppliers
 */
export const purchaseOrdersTable = pgTable(
  "purchase_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    poNumber: varchar("po_number", { length: 50 }).notNull().unique(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliersTable.id, { onDelete: "restrict" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    status: varchar("status", { length: 30 })
      .$type<PurchaseOrderStatus>()
      .default("DRAFT")
      .notNull(),
    orderDate: date("order_date").notNull(),
    expectedDeliveryDate: date("expected_delivery_date"),
    totalQuantity: integer("total_quantity").default(0).notNull(),
    totalAmount: numeric("total_amount", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    notes: text("notes"),
    createdByUserId: uuid("created_by_user_id").references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    approvedByUserId: uuid("approved_by_user_id").references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("purchase_orders_branch_idx").on(table.branchId),
    index("purchase_orders_supplier_idx").on(table.supplierId),
    index("purchase_orders_status_idx").on(table.status),
    index("purchase_orders_po_number_idx").on(table.poNumber),
  ],
);

export type PurchaseOrderRow = typeof purchaseOrdersTable.$inferSelect;
export type NewPurchaseOrderRow = typeof purchaseOrdersTable.$inferInsert;

/**
 * Purchase Order Lines Table - Line items requested on a PO
 */
export const purchaseOrderLinesTable = pgTable(
  "purchase_order_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    purchaseOrderId: uuid("purchase_order_id")
      .notNull()
      .references(() => purchaseOrdersTable.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityOrdered: integer("quantity_ordered").notNull(),
    quantityReceived: integer("quantity_received").default(0).notNull(),
    crates: integer("crates").default(0).notNull(),
    looseUnits: integer("loose_units").default(0).notNull(),
    unitCost: numeric("unit_cost", { precision: 15, scale: 2 }).notNull(),
    subtotal: numeric("subtotal", { precision: 15, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("purchase_order_lines_po_idx").on(table.purchaseOrderId),
    index("purchase_order_lines_variant_idx").on(table.variantId),
  ],
);

export type PurchaseOrderLineRow = typeof purchaseOrderLinesTable.$inferSelect;
export type NewPurchaseOrderLineRow =
  typeof purchaseOrderLinesTable.$inferInsert;

/**
 * Goods Receipts Table (GRN) - Dock intake verification
 */
export const goodsReceiptsTable = pgTable(
  "goods_receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    grnNumber: varchar("grn_number", { length: 50 }).notNull().unique(),
    purchaseOrderId: uuid("purchase_order_id")
      .notNull()
      .references(() => purchaseOrdersTable.id, { onDelete: "restrict" }),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliersTable.id, { onDelete: "restrict" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    supplierDeliveryNote: varchar("supplier_delivery_note", { length: 100 }),
    receivedDate: date("received_date").notNull(),
    receivedByUserId: uuid("received_by_user_id").references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    status: varchar("status", { length: 30 })
      .$type<GoodsReceiptStatus>()
      .default("RECEIVED")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("goods_receipts_branch_idx").on(table.branchId),
    index("goods_receipts_supplier_idx").on(table.supplierId),
    index("goods_receipts_po_idx").on(table.purchaseOrderId),
    index("goods_receipts_grn_number_idx").on(table.grnNumber),
  ],
);

export type GoodsReceiptRow = typeof goodsReceiptsTable.$inferSelect;
export type NewGoodsReceiptRow = typeof goodsReceiptsTable.$inferInsert;

/**
 * Goods Receipt Lines Table - Accepted and rejected bottle/crate counts
 */
export const goodsReceiptLinesTable = pgTable(
  "goods_receipt_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    goodsReceiptId: uuid("goods_receipt_id")
      .notNull()
      .references(() => goodsReceiptsTable.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantityAccepted: integer("quantity_accepted").notNull(),
    quantityRejected: integer("quantity_rejected").default(0).notNull(),
    unitCost: numeric("unit_cost", { precision: 15, scale: 2 }).notNull(),
    batchNumber: varchar("batch_number", { length: 100 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("goods_receipt_lines_receipt_idx").on(table.goodsReceiptId),
    index("goods_receipt_lines_variant_idx").on(table.variantId),
  ],
);

export type GoodsReceiptLineRow = typeof goodsReceiptLinesTable.$inferSelect;
export type NewGoodsReceiptLineRow = typeof goodsReceiptLinesTable.$inferInsert;

/**
 * Purchase Invoices Table (PINV) - Supplier billing & AP liability
 */
export const purchaseInvoicesTable = pgTable(
  "purchase_invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceNumber: varchar("invoice_number", { length: 50 }).notNull().unique(),
    supplierInvoiceNumber: varchar("supplier_invoice_number", {
      length: 100,
    }).notNull(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliersTable.id, { onDelete: "restrict" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    goodsReceiptId: uuid("goods_receipt_id").references(
      () => goodsReceiptsTable.id,
      { onDelete: "set null" },
    ),
    invoiceDate: date("invoice_date").notNull(),
    dueDate: date("due_date").notNull(),
    subtotalAmount: numeric("subtotal_amount", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    freightAmount: numeric("freight_amount", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    totalAmount: numeric("total_amount", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    paidAmount: numeric("paid_amount", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    outstandingAmount: numeric("outstanding_amount", {
      precision: 15,
      scale: 2,
    })
      .default("0.00")
      .notNull(),
    paymentStatus: varchar("payment_status", { length: 30 })
      .$type<PurchaseInvoiceStatus>()
      .default("UNPAID")
      .notNull(),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntriesTable.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("purchase_invoices_branch_idx").on(table.branchId),
    index("purchase_invoices_supplier_idx").on(table.supplierId),
    index("purchase_invoices_grn_idx").on(table.goodsReceiptId),
    index("purchase_invoices_status_idx").on(table.paymentStatus),
    index("purchase_invoices_number_idx").on(table.invoiceNumber),
  ],
);

export type PurchaseInvoiceRow = typeof purchaseInvoicesTable.$inferSelect;
export type NewPurchaseInvoiceRow = typeof purchaseInvoicesTable.$inferInsert;

/**
 * Purchase Invoice Lines Table - Landed unit cost calculation
 */
export const purchaseInvoiceLinesTable = pgTable(
  "purchase_invoice_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    purchaseInvoiceId: uuid("purchase_invoice_id")
      .notNull()
      .references(() => purchaseInvoicesTable.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    unitCost: numeric("unit_cost", { precision: 15, scale: 2 }).notNull(),
    allocatedFreight: numeric("allocated_freight", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    landedUnitCost: numeric("landed_unit_cost", {
      precision: 15,
      scale: 4,
    }).notNull(),
    lineTotal: numeric("line_total", { precision: 15, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("purchase_invoice_lines_invoice_idx").on(table.purchaseInvoiceId),
    index("purchase_invoice_lines_variant_idx").on(table.variantId),
  ],
);

export type PurchaseInvoiceLineRow =
  typeof purchaseInvoiceLinesTable.$inferSelect;
export type NewPurchaseInvoiceLineRow =
  typeof purchaseInvoiceLinesTable.$inferInsert;

/**
 * Supplier Payments Table (SPAY) - Cash or Bank disbursements to suppliers
 */
export const supplierPaymentsTable = pgTable(
  "supplier_payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paymentNumber: varchar("payment_number", { length: 50 }).notNull().unique(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliersTable.id, { onDelete: "restrict" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    financialAccountId: uuid("financial_account_id")
      .notNull()
      .references(() => financialAccountsTable.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 15, scale: 2 }).notNull(),
    paymentMethod: varchar("payment_method", { length: 30 })
      .default("BANK_TRANSFER")
      .notNull(),
    transactionReference: varchar("transaction_reference", { length: 100 }),
    paymentDate: date("payment_date").notNull(),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntriesTable.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("supplier_payments_branch_idx").on(table.branchId),
    index("supplier_payments_supplier_idx").on(table.supplierId),
    index("supplier_payments_account_idx").on(table.financialAccountId),
    index("supplier_payments_number_idx").on(table.paymentNumber),
  ],
);

export type SupplierPaymentRow = typeof supplierPaymentsTable.$inferSelect;
export type NewSupplierPaymentRow = typeof supplierPaymentsTable.$inferInsert;

/**
 * Supplier Payment Allocations Table - AP settlement matching
 */
export const supplierPaymentAllocationsTable = pgTable(
  "supplier_payment_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => supplierPaymentsTable.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => purchaseInvoicesTable.id, { onDelete: "restrict" }),
    allocatedAmount: numeric("allocated_amount", {
      precision: 15,
      scale: 2,
    }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("supplier_payment_allocations_payment_idx").on(table.paymentId),
    index("supplier_payment_allocations_invoice_idx").on(table.invoiceId),
  ],
);

export type SupplierPaymentAllocationRow =
  typeof supplierPaymentAllocationsTable.$inferSelect;
export type NewSupplierPaymentAllocationRow =
  typeof supplierPaymentAllocationsTable.$inferInsert;

/**
 * Supplier Advances Table - Prepayments deposited to suppliers prior to invoicing
 */
export const supplierAdvancesTable = pgTable(
  "supplier_advances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    advanceNumber: varchar("advance_number", { length: 50 }).notNull().unique(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliersTable.id, { onDelete: "restrict" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branchesTable.id, { onDelete: "restrict" }),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => supplierPaymentsTable.id, { onDelete: "restrict" }),
    initialAmount: numeric("initial_amount", {
      precision: 15,
      scale: 2,
    }).notNull(),
    consumedAmount: numeric("consumed_amount", { precision: 15, scale: 2 })
      .default("0.00")
      .notNull(),
    remainingAmount: numeric("remaining_amount", {
      precision: 15,
      scale: 2,
    }).notNull(),
    status: varchar("status", { length: 30 })
      .$type<SupplierAdvanceStatus>()
      .default("ACTIVE")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("supplier_advances_branch_idx").on(table.branchId),
    index("supplier_advances_supplier_idx").on(table.supplierId),
    index("supplier_advances_payment_idx").on(table.paymentId),
    index("supplier_advances_status_idx").on(table.status),
  ],
);

export type SupplierAdvanceRow = typeof supplierAdvancesTable.$inferSelect;
export type NewSupplierAdvanceRow = typeof supplierAdvancesTable.$inferInsert;

/**
 * Supplier Advance Applications Table - Depletion of advance balances against purchase invoices
 */
export const supplierAdvanceApplicationsTable = pgTable(
  "supplier_advance_applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    advanceId: uuid("advance_id")
      .notNull()
      .references(() => supplierAdvancesTable.id, { onDelete: "restrict" }),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => purchaseInvoicesTable.id, { onDelete: "restrict" }),
    appliedAmount: numeric("applied_amount", {
      precision: 15,
      scale: 2,
    }).notNull(),
    journalEntryId: uuid("journal_entry_id").references(
      () => journalEntriesTable.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("supplier_advance_applications_advance_idx").on(table.advanceId),
    index("supplier_advance_applications_invoice_idx").on(table.invoiceId),
  ],
);

export type SupplierAdvanceApplicationRow =
  typeof supplierAdvanceApplicationsTable.$inferSelect;
export type NewSupplierAdvanceApplicationRow =
  typeof supplierAdvanceApplicationsTable.$inferInsert;
