import { relations } from "drizzle-orm";
import { branchesTable } from "./branches.schema.js";
import {
  productCategoriesTable,
  brandsTable,
  productsTable,
  productVariantsTable,
} from "./products.schema.js";
import { usersTable } from "./users.schema.js";
import { authSessionsTable } from "./auth-sessions.schema.js";
import { vehiclesTable } from "./vehicles.schema.js";
import { driversTable } from "./drivers.schema.js";
import { customersTable } from "./customers.schema.js";
import {
  inventoryWarehouseBalancesTable,
  inventoryVehicleBalancesTable,
  inventoryMovementsTable,
} from "./inventory.schema.js";
import {
  stockTransfersTable,
  stockTransferItemsTable,
} from "./stock-transfers.schema.js";
import {
  dailyStockSessionsTable,
  dailyStockSessionItemsTable,
  stockAllocationRequestsTable,
  stockAllocationLinesTable,
} from "./daily-stock-sessions.schema.js";
import { salesTable, saleItemsTable } from "./sales.schema.js";
import { paymentsTable } from "./payments.schema.js";
import {
  vehicleLoadingDocumentsTable,
  vehicleLoadingLinesTable,
  vehicleReturnDocumentsTable,
  vehicleReturnLinesTable,
} from "./fleet.schema.js";
import {
  fiscalYearsTable,
  accountingPeriodsTable,
} from "./fiscal-calendar.schema.js";
import { chartOfAccountsTable } from "./chart-of-accounts.schema.js";
import { journalEntriesTable, journalLinesTable } from "./journals.schema.js";
import {
  financialAccountsTable,
  financialAccountTransactionsTable,
} from "./financial-accounts.schema.js";
import { paymentAllocationsTable } from "./payment-allocations.schema.js";
import { expensesTable, financialTransfersTable } from "./expenses.schema.js";
import { bankReconciliationsTable } from "./bank-reconciliations.schema.js";
import { suppliersTable } from "./suppliers.schema.js";
import {
  purchaseOrdersTable,
  purchaseOrderLinesTable,
  goodsReceiptsTable,
  goodsReceiptLinesTable,
  purchaseInvoicesTable,
  purchaseInvoiceLinesTable,
  supplierPaymentsTable,
  supplierPaymentAllocationsTable,
  supplierAdvancesTable,
  supplierAdvanceApplicationsTable,
} from "./procurement.schema.js";
import { inventoryValuationsTable } from "./inventory-valuations.schema.js";
import { systemSettingsTable } from "./system-settings.schema.js";

export const branchesRelations = relations(branchesTable, ({ many }) => ({
  users: many(usersTable),
  vehicles: many(vehiclesTable),
  drivers: many(driversTable),
  customers: many(customersTable),
  warehouseBalances: many(inventoryWarehouseBalancesTable),
  sales: many(salesTable),
  payments: many(paymentsTable),
}));

export const productCategoriesRelations = relations(
  productCategoriesTable,
  ({ many }) => ({
    products: many(productsTable),
  }),
);

export const brandsRelations = relations(brandsTable, ({ many }) => ({
  products: many(productsTable),
}));

export const productsRelations = relations(productsTable, ({ one, many }) => ({
  category: one(productCategoriesTable, {
    fields: [productsTable.categoryId],
    references: [productCategoriesTable.id],
  }),
  brand: one(brandsTable, {
    fields: [productsTable.brandId],
    references: [brandsTable.id],
  }),
  variants: many(productVariantsTable),
}));

export const productVariantsRelations = relations(
  productVariantsTable,
  ({ one, many }) => ({
    product: one(productsTable, {
      fields: [productVariantsTable.productId],
      references: [productsTable.id],
    }),
    warehouseBalances: many(inventoryWarehouseBalancesTable),
    vehicleBalances: many(inventoryVehicleBalancesTable),
    movements: many(inventoryMovementsTable),
    saleItems: many(saleItemsTable),
  }),
);

export const usersRelations = relations(usersTable, ({ one, many }) => ({
  branch: one(branchesTable, {
    fields: [usersTable.branchId],
    references: [branchesTable.id],
  }),
  driverProfile: one(driversTable),
  salesSold: many(salesTable),
  paymentsReceived: many(paymentsTable),
  authSessions: many(authSessionsTable),
}));

export const authSessionsRelations = relations(
  authSessionsTable,
  ({ one }) => ({
    user: one(usersTable, {
      fields: [authSessionsTable.userId],
      references: [usersTable.id],
    }),
  }),
);

export const vehiclesRelations = relations(vehiclesTable, ({ one, many }) => ({
  branch: one(branchesTable, {
    fields: [vehiclesTable.branchId],
    references: [branchesTable.id],
  }),
  assignedDriver: one(driversTable),
  vehicleBalances: many(inventoryVehicleBalancesTable),
  sales: many(salesTable),
}));

export const driversRelations = relations(driversTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [driversTable.userId],
    references: [usersTable.id],
  }),
  branch: one(branchesTable, {
    fields: [driversTable.branchId],
    references: [branchesTable.id],
  }),
  assignedVehicle: one(vehiclesTable, {
    fields: [driversTable.assignedVehicleId],
    references: [vehiclesTable.id],
  }),
  sales: many(salesTable),
}));

export const customersRelations = relations(
  customersTable,
  ({ one, many }) => ({
    branch: one(branchesTable, {
      fields: [customersTable.branchId],
      references: [branchesTable.id],
    }),
    sales: many(salesTable),
    payments: many(paymentsTable),
  }),
);

export const inventoryWarehouseBalancesRelations = relations(
  inventoryWarehouseBalancesTable,
  ({ one }) => ({
    branch: one(branchesTable, {
      fields: [inventoryWarehouseBalancesTable.branchId],
      references: [branchesTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [inventoryWarehouseBalancesTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const inventoryVehicleBalancesRelations = relations(
  inventoryVehicleBalancesTable,
  ({ one }) => ({
    vehicle: one(vehiclesTable, {
      fields: [inventoryVehicleBalancesTable.vehicleId],
      references: [vehiclesTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [inventoryVehicleBalancesTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const inventoryMovementsRelations = relations(
  inventoryMovementsTable,
  ({ one }) => ({
    variant: one(productVariantsTable, {
      fields: [inventoryMovementsTable.variantId],
      references: [productVariantsTable.id],
    }),
    sourceBranch: one(branchesTable, {
      fields: [inventoryMovementsTable.sourceBranchId],
      references: [branchesTable.id],
    }),
    destinationBranch: one(branchesTable, {
      fields: [inventoryMovementsTable.destinationBranchId],
      references: [branchesTable.id],
    }),
    sourceVehicle: one(vehiclesTable, {
      fields: [inventoryMovementsTable.sourceVehicleId],
      references: [vehiclesTable.id],
    }),
    destinationVehicle: one(vehiclesTable, {
      fields: [inventoryMovementsTable.destinationVehicleId],
      references: [vehiclesTable.id],
    }),
    performedByUser: one(usersTable, {
      fields: [inventoryMovementsTable.performedByUserId],
      references: [usersTable.id],
    }),
  }),
);

export const salesRelations = relations(salesTable, ({ one, many }) => ({
  branch: one(branchesTable, {
    fields: [salesTable.branchId],
    references: [branchesTable.id],
  }),
  customer: one(customersTable, {
    fields: [salesTable.customerId],
    references: [customersTable.id],
  }),
  soldByUser: one(usersTable, {
    fields: [salesTable.soldByUserId],
    references: [usersTable.id],
  }),
  vehicle: one(vehiclesTable, {
    fields: [salesTable.vehicleId],
    references: [vehiclesTable.id],
  }),
  driver: one(driversTable, {
    fields: [salesTable.driverId],
    references: [driversTable.id],
  }),
  items: many(saleItemsTable),
  payments: many(paymentsTable),
}));

export const saleItemsRelations = relations(saleItemsTable, ({ one }) => ({
  sale: one(salesTable, {
    fields: [saleItemsTable.saleId],
    references: [salesTable.id],
  }),
  variant: one(productVariantsTable, {
    fields: [saleItemsTable.variantId],
    references: [productVariantsTable.id],
  }),
}));

export const paymentsRelations = relations(paymentsTable, ({ one }) => ({
  sale: one(salesTable, {
    fields: [paymentsTable.saleId],
    references: [salesTable.id],
  }),
  customer: one(customersTable, {
    fields: [paymentsTable.customerId],
    references: [customersTable.id],
  }),
  branch: one(branchesTable, {
    fields: [paymentsTable.branchId],
    references: [branchesTable.id],
  }),
  receivedByUser: one(usersTable, {
    fields: [paymentsTable.receivedByUserId],
    references: [usersTable.id],
  }),
}));

export const vehicleLoadingDocumentsRelations = relations(
  vehicleLoadingDocumentsTable,
  ({ one, many }) => ({
    branch: one(branchesTable, {
      fields: [vehicleLoadingDocumentsTable.branchId],
      references: [branchesTable.id],
    }),
    vehicle: one(vehiclesTable, {
      fields: [vehicleLoadingDocumentsTable.vehicleId],
      references: [vehiclesTable.id],
    }),
    driver: one(driversTable, {
      fields: [vehicleLoadingDocumentsTable.driverId],
      references: [driversTable.id],
    }),
    loadedByUser: one(usersTable, {
      fields: [vehicleLoadingDocumentsTable.loadedByUserId],
      references: [usersTable.id],
    }),
    confirmedByUser: one(usersTable, {
      fields: [vehicleLoadingDocumentsTable.confirmedByUserId],
      references: [usersTable.id],
    }),
    lines: many(vehicleLoadingLinesTable),
  }),
);

export const vehicleLoadingLinesRelations = relations(
  vehicleLoadingLinesTable,
  ({ one }) => ({
    document: one(vehicleLoadingDocumentsTable, {
      fields: [vehicleLoadingLinesTable.loadingDocumentId],
      references: [vehicleLoadingDocumentsTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [vehicleLoadingLinesTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const vehicleReturnDocumentsRelations = relations(
  vehicleReturnDocumentsTable,
  ({ one, many }) => ({
    branch: one(branchesTable, {
      fields: [vehicleReturnDocumentsTable.branchId],
      references: [branchesTable.id],
    }),
    vehicle: one(vehiclesTable, {
      fields: [vehicleReturnDocumentsTable.vehicleId],
      references: [vehiclesTable.id],
    }),
    driver: one(driversTable, {
      fields: [vehicleReturnDocumentsTable.driverId],
      references: [driversTable.id],
    }),
    receivedByUser: one(usersTable, {
      fields: [vehicleReturnDocumentsTable.receivedByUserId],
      references: [usersTable.id],
    }),
    lines: many(vehicleReturnLinesTable),
  }),
);

export const vehicleReturnLinesRelations = relations(
  vehicleReturnLinesTable,
  ({ one }) => ({
    document: one(vehicleReturnDocumentsTable, {
      fields: [vehicleReturnLinesTable.returnDocumentId],
      references: [vehicleReturnDocumentsTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [vehicleReturnLinesTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

/**
 * ============================================================
 * Milestone 6: Finance & Accounting Relations
 * ============================================================
 */

export const fiscalYearsRelations = relations(fiscalYearsTable, ({ many }) => ({
  periods: many(accountingPeriodsTable),
}));

export const accountingPeriodsRelations = relations(
  accountingPeriodsTable,
  ({ one, many }) => ({
    fiscalYear: one(fiscalYearsTable, {
      fields: [accountingPeriodsTable.fiscalYearId],
      references: [fiscalYearsTable.id],
    }),
    journalEntries: many(journalEntriesTable),
  }),
);

export const chartOfAccountsRelations = relations(
  chartOfAccountsTable,
  ({ many }) => ({
    journalLines: many(journalLinesTable),
    financialAccounts: many(financialAccountsTable),
  }),
);

export const journalEntriesRelations = relations(
  journalEntriesTable,
  ({ one, many }) => ({
    period: one(accountingPeriodsTable, {
      fields: [journalEntriesTable.periodId],
      references: [accountingPeriodsTable.id],
    }),
    branch: one(branchesTable, {
      fields: [journalEntriesTable.branchId],
      references: [branchesTable.id],
    }),
    createdByUser: one(usersTable, {
      fields: [journalEntriesTable.createdByUserId],
      references: [usersTable.id],
    }),
    lines: many(journalLinesTable),
  }),
);

export const journalLinesRelations = relations(
  journalLinesTable,
  ({ one }) => ({
    journalEntry: one(journalEntriesTable, {
      fields: [journalLinesTable.journalEntryId],
      references: [journalEntriesTable.id],
    }),
    account: one(chartOfAccountsTable, {
      fields: [journalLinesTable.accountId],
      references: [chartOfAccountsTable.id],
    }),
    branch: one(branchesTable, {
      fields: [journalLinesTable.branchId],
      references: [branchesTable.id],
    }),
    customer: one(customersTable, {
      fields: [journalLinesTable.customerId],
      references: [customersTable.id],
    }),
  }),
);

export const financialAccountsRelations = relations(
  financialAccountsTable,
  ({ one, many }) => ({
    branch: one(branchesTable, {
      fields: [financialAccountsTable.branchId],
      references: [branchesTable.id],
    }),
    glAccount: one(chartOfAccountsTable, {
      fields: [financialAccountsTable.glAccountId],
      references: [chartOfAccountsTable.id],
    }),
    transactions: many(financialAccountTransactionsTable),
  }),
);

export const financialAccountTransactionsRelations = relations(
  financialAccountTransactionsTable,
  ({ one }) => ({
    financialAccount: one(financialAccountsTable, {
      fields: [financialAccountTransactionsTable.financialAccountId],
      references: [financialAccountsTable.id],
    }),
    journalEntry: one(journalEntriesTable, {
      fields: [financialAccountTransactionsTable.journalEntryId],
      references: [journalEntriesTable.id],
    }),
  }),
);

export const paymentAllocationsRelations = relations(
  paymentAllocationsTable,
  ({ one }) => ({
    payment: one(paymentsTable, {
      fields: [paymentAllocationsTable.paymentId],
      references: [paymentsTable.id],
    }),
    sale: one(salesTable, {
      fields: [paymentAllocationsTable.saleId],
      references: [salesTable.id],
    }),
  }),
);

export const expensesRelations = relations(expensesTable, ({ one }) => ({
  branch: one(branchesTable, {
    fields: [expensesTable.branchId],
    references: [branchesTable.id],
  }),
  categoryAccount: one(chartOfAccountsTable, {
    fields: [expensesTable.categoryAccountId],
    references: [chartOfAccountsTable.id],
  }),
  financialAccount: one(financialAccountsTable, {
    fields: [expensesTable.financialAccountId],
    references: [financialAccountsTable.id],
  }),
  createdByUser: one(usersTable, {
    fields: [expensesTable.createdByUserId],
    references: [usersTable.id],
  }),
}));

export const financialTransfersRelations = relations(
  financialTransfersTable,
  ({ one }) => ({
    sourceAccount: one(financialAccountsTable, {
      fields: [financialTransfersTable.sourceAccountId],
      references: [financialAccountsTable.id],
    }),
    destinationAccount: one(financialAccountsTable, {
      fields: [financialTransfersTable.destinationAccountId],
      references: [financialAccountsTable.id],
    }),
    performedByUser: one(usersTable, {
      fields: [financialTransfersTable.performedByUserId],
      references: [usersTable.id],
    }),
    journalEntry: one(journalEntriesTable, {
      fields: [financialTransfersTable.journalEntryId],
      references: [journalEntriesTable.id],
    }),
  }),
);

export const bankReconciliationsRelations = relations(
  bankReconciliationsTable,
  ({ one }) => ({
    financialAccount: one(financialAccountsTable, {
      fields: [bankReconciliationsTable.financialAccountId],
      references: [financialAccountsTable.id],
    }),
    period: one(accountingPeriodsTable, {
      fields: [bankReconciliationsTable.periodId],
      references: [accountingPeriodsTable.id],
    }),
  }),
);

/**
 * Milestone 7: Procurement & Inventory Valuation Relations
 */
export const suppliersRelations = relations(suppliersTable, ({ many }) => ({
  purchaseOrders: many(purchaseOrdersTable),
  goodsReceipts: many(goodsReceiptsTable),
  purchaseInvoices: many(purchaseInvoicesTable),
  payments: many(supplierPaymentsTable),
  advances: many(supplierAdvancesTable),
}));

export const purchaseOrdersRelations = relations(
  purchaseOrdersTable,
  ({ one, many }) => ({
    supplier: one(suppliersTable, {
      fields: [purchaseOrdersTable.supplierId],
      references: [suppliersTable.id],
    }),
    branch: one(branchesTable, {
      fields: [purchaseOrdersTable.branchId],
      references: [branchesTable.id],
    }),
    createdByUser: one(usersTable, {
      fields: [purchaseOrdersTable.createdByUserId],
      references: [usersTable.id],
    }),
    approvedByUser: one(usersTable, {
      fields: [purchaseOrdersTable.approvedByUserId],
      references: [usersTable.id],
    }),
    lines: many(purchaseOrderLinesTable),
    goodsReceipts: many(goodsReceiptsTable),
  }),
);

export const purchaseOrderLinesRelations = relations(
  purchaseOrderLinesTable,
  ({ one }) => ({
    purchaseOrder: one(purchaseOrdersTable, {
      fields: [purchaseOrderLinesTable.purchaseOrderId],
      references: [purchaseOrdersTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [purchaseOrderLinesTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const goodsReceiptsRelations = relations(
  goodsReceiptsTable,
  ({ one, many }) => ({
    purchaseOrder: one(purchaseOrdersTable, {
      fields: [goodsReceiptsTable.purchaseOrderId],
      references: [purchaseOrdersTable.id],
    }),
    supplier: one(suppliersTable, {
      fields: [goodsReceiptsTable.supplierId],
      references: [suppliersTable.id],
    }),
    branch: one(branchesTable, {
      fields: [goodsReceiptsTable.branchId],
      references: [branchesTable.id],
    }),
    receivedByUser: one(usersTable, {
      fields: [goodsReceiptsTable.receivedByUserId],
      references: [usersTable.id],
    }),
    lines: many(goodsReceiptLinesTable),
    purchaseInvoices: many(purchaseInvoicesTable),
  }),
);

export const goodsReceiptLinesRelations = relations(
  goodsReceiptLinesTable,
  ({ one }) => ({
    goodsReceipt: one(goodsReceiptsTable, {
      fields: [goodsReceiptLinesTable.goodsReceiptId],
      references: [goodsReceiptsTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [goodsReceiptLinesTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const purchaseInvoicesRelations = relations(
  purchaseInvoicesTable,
  ({ one, many }) => ({
    supplier: one(suppliersTable, {
      fields: [purchaseInvoicesTable.supplierId],
      references: [suppliersTable.id],
    }),
    branch: one(branchesTable, {
      fields: [purchaseInvoicesTable.branchId],
      references: [branchesTable.id],
    }),
    goodsReceipt: one(goodsReceiptsTable, {
      fields: [purchaseInvoicesTable.goodsReceiptId],
      references: [goodsReceiptsTable.id],
    }),
    journalEntry: one(journalEntriesTable, {
      fields: [purchaseInvoicesTable.journalEntryId],
      references: [journalEntriesTable.id],
    }),
    lines: many(purchaseInvoiceLinesTable),
    paymentAllocations: many(supplierPaymentAllocationsTable),
    advanceApplications: many(supplierAdvanceApplicationsTable),
  }),
);

export const purchaseInvoiceLinesRelations = relations(
  purchaseInvoiceLinesTable,
  ({ one }) => ({
    purchaseInvoice: one(purchaseInvoicesTable, {
      fields: [purchaseInvoiceLinesTable.purchaseInvoiceId],
      references: [purchaseInvoicesTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [purchaseInvoiceLinesTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const supplierPaymentsRelations = relations(
  supplierPaymentsTable,
  ({ one, many }) => ({
    supplier: one(suppliersTable, {
      fields: [supplierPaymentsTable.supplierId],
      references: [suppliersTable.id],
    }),
    branch: one(branchesTable, {
      fields: [supplierPaymentsTable.branchId],
      references: [branchesTable.id],
    }),
    financialAccount: one(financialAccountsTable, {
      fields: [supplierPaymentsTable.financialAccountId],
      references: [financialAccountsTable.id],
    }),
    journalEntry: one(journalEntriesTable, {
      fields: [supplierPaymentsTable.journalEntryId],
      references: [journalEntriesTable.id],
    }),
    allocations: many(supplierPaymentAllocationsTable),
    advances: many(supplierAdvancesTable),
  }),
);

export const supplierPaymentAllocationsRelations = relations(
  supplierPaymentAllocationsTable,
  ({ one }) => ({
    payment: one(supplierPaymentsTable, {
      fields: [supplierPaymentAllocationsTable.paymentId],
      references: [supplierPaymentsTable.id],
    }),
    invoice: one(purchaseInvoicesTable, {
      fields: [supplierPaymentAllocationsTable.invoiceId],
      references: [purchaseInvoicesTable.id],
    }),
  }),
);

export const supplierAdvancesRelations = relations(
  supplierAdvancesTable,
  ({ one, many }) => ({
    supplier: one(suppliersTable, {
      fields: [supplierAdvancesTable.supplierId],
      references: [suppliersTable.id],
    }),
    branch: one(branchesTable, {
      fields: [supplierAdvancesTable.branchId],
      references: [branchesTable.id],
    }),
    payment: one(supplierPaymentsTable, {
      fields: [supplierAdvancesTable.paymentId],
      references: [supplierPaymentsTable.id],
    }),
    applications: many(supplierAdvanceApplicationsTable),
  }),
);

export const supplierAdvanceApplicationsRelations = relations(
  supplierAdvanceApplicationsTable,
  ({ one }) => ({
    advance: one(supplierAdvancesTable, {
      fields: [supplierAdvanceApplicationsTable.advanceId],
      references: [supplierAdvancesTable.id],
    }),
    invoice: one(purchaseInvoicesTable, {
      fields: [supplierAdvanceApplicationsTable.invoiceId],
      references: [purchaseInvoicesTable.id],
    }),
    journalEntry: one(journalEntriesTable, {
      fields: [supplierAdvanceApplicationsTable.journalEntryId],
      references: [journalEntriesTable.id],
    }),
  }),
);

export const inventoryValuationsRelations = relations(
  inventoryValuationsTable,
  ({ one }) => ({
    branch: one(branchesTable, {
      fields: [inventoryValuationsTable.branchId],
      references: [branchesTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [inventoryValuationsTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const stockTransfersRelations = relations(
  stockTransfersTable,
  ({ one, many }) => ({
    sourceBranch: one(branchesTable, {
      fields: [stockTransfersTable.sourceBranchId],
      references: [branchesTable.id],
      relationName: "sourceBranch",
    }),
    destinationBranch: one(branchesTable, {
      fields: [stockTransfersTable.destinationBranchId],
      references: [branchesTable.id],
      relationName: "destinationBranch",
    }),
    vehicle: one(vehiclesTable, {
      fields: [stockTransfersTable.vehicleId],
      references: [vehiclesTable.id],
    }),
    driver: one(driversTable, {
      fields: [stockTransfersTable.driverId],
      references: [driversTable.id],
    }),
    requestedByUser: one(usersTable, {
      fields: [stockTransfersTable.requestedByUserId],
      references: [usersTable.id],
      relationName: "transferRequestedBy",
    }),
    approvedByUser: one(usersTable, {
      fields: [stockTransfersTable.approvedByUserId],
      references: [usersTable.id],
      relationName: "transferApprovedBy",
    }),
    dispatchedByUser: one(usersTable, {
      fields: [stockTransfersTable.dispatchedByUserId],
      references: [usersTable.id],
      relationName: "transferDispatchedBy",
    }),
    receivedByUser: one(usersTable, {
      fields: [stockTransfersTable.receivedByUserId],
      references: [usersTable.id],
      relationName: "transferReceivedBy",
    }),
    items: many(stockTransferItemsTable),
  }),
);

export const stockTransferItemsRelations = relations(
  stockTransferItemsTable,
  ({ one }) => ({
    transfer: one(stockTransfersTable, {
      fields: [stockTransferItemsTable.transferId],
      references: [stockTransfersTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [stockTransferItemsTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const dailyStockSessionsRelations = relations(
  dailyStockSessionsTable,
  ({ one, many }) => ({
    branch: one(branchesTable, {
      fields: [dailyStockSessionsTable.branchId],
      references: [branchesTable.id],
    }),
    vehicle: one(vehiclesTable, {
      fields: [dailyStockSessionsTable.vehicleId],
      references: [vehiclesTable.id],
    }),
    driver: one(driversTable, {
      fields: [dailyStockSessionsTable.driverId],
      references: [driversTable.id],
    }),
    openingLoadingDocument: one(vehicleLoadingDocumentsTable, {
      fields: [dailyStockSessionsTable.openingLoadingDocumentId],
      references: [vehicleLoadingDocumentsTable.id],
    }),
    openedByUser: one(usersTable, {
      fields: [dailyStockSessionsTable.openedByUserId],
      references: [usersTable.id],
      relationName: "sessionOpenedBy",
    }),
    closedByUser: one(usersTable, {
      fields: [dailyStockSessionsTable.closedByUserId],
      references: [usersTable.id],
      relationName: "sessionClosedBy",
    }),
    items: many(dailyStockSessionItemsTable),
    allocations: many(stockAllocationRequestsTable),
  }),
);

export const dailyStockSessionItemsRelations = relations(
  dailyStockSessionItemsTable,
  ({ one }) => ({
    session: one(dailyStockSessionsTable, {
      fields: [dailyStockSessionItemsTable.sessionId],
      references: [dailyStockSessionsTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [dailyStockSessionItemsTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const stockAllocationRequestsRelations = relations(
  stockAllocationRequestsTable,
  ({ one, many }) => ({
    session: one(dailyStockSessionsTable, {
      fields: [stockAllocationRequestsTable.sessionId],
      references: [dailyStockSessionsTable.id],
    }),
    branch: one(branchesTable, {
      fields: [stockAllocationRequestsTable.branchId],
      references: [branchesTable.id],
    }),
    vehicle: one(vehiclesTable, {
      fields: [stockAllocationRequestsTable.vehicleId],
      references: [vehiclesTable.id],
    }),
    driver: one(driversTable, {
      fields: [stockAllocationRequestsTable.driverId],
      references: [driversTable.id],
    }),
    loadingDocument: one(vehicleLoadingDocumentsTable, {
      fields: [stockAllocationRequestsTable.loadingDocumentId],
      references: [vehicleLoadingDocumentsTable.id],
    }),
    requestedByUser: one(usersTable, {
      fields: [stockAllocationRequestsTable.requestedByUserId],
      references: [usersTable.id],
      relationName: "allocationRequestedBy",
    }),
    reviewedByUser: one(usersTable, {
      fields: [stockAllocationRequestsTable.reviewedByUserId],
      references: [usersTable.id],
      relationName: "allocationReviewedBy",
    }),
    lines: many(stockAllocationLinesTable),
  }),
);

export const stockAllocationLinesRelations = relations(
  stockAllocationLinesTable,
  ({ one }) => ({
    request: one(stockAllocationRequestsTable, {
      fields: [stockAllocationLinesTable.requestId],
      references: [stockAllocationRequestsTable.id],
    }),
    variant: one(productVariantsTable, {
      fields: [stockAllocationLinesTable.variantId],
      references: [productVariantsTable.id],
    }),
  }),
);

export const systemSettingsRelations = relations(
  systemSettingsTable,
  ({ one }) => ({
    updatedByUser: one(usersTable, {
      fields: [systemSettingsTable.updatedByUserId],
      references: [usersTable.id],
    }),
  }),
);
