/**
 * OCCD System Constants and Enums
 */

export const SYSTEM_INFO = {
  CLIENT_NAME: "Mustefa Usman OCCD",
  SYSTEM_TITLE:
    "Soft Drinks Distribution, Inventory & Mobile Sales Management System",
  VERSION: "1.0.0-mvp",
  DEFAULT_CURRENCY: "ETB",
} as const;

export const INITIAL_BRANCHES = [
  { code: "BALE_ROBE", name: "Bale Robe Branch" },
  { code: "GINIR", name: "Ginir Branch" },
] as const;

export const SYSTEM_ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  BRANCH_ADMIN: "BRANCH_ADMIN",
  SALES: "SALES",
  DRIVER: "DRIVER",
  CASHIER: "CASHIER",
  FINANCE: "FINANCE",
} as const;

export type SystemRole = (typeof SYSTEM_ROLES)[keyof typeof SYSTEM_ROLES];

export const SALES_CHANNELS = {
  VEHICLE: "VEHICLE",
  BRANCH_COUNTER: "BRANCH_COUNTER",
} as const;

export type SalesChannel = (typeof SALES_CHANNELS)[keyof typeof SALES_CHANNELS];

export const PAYMENT_METHODS = {
  CASH: "CASH",
  CREDIT: "CREDIT",
  BANK_TRANSFER: "BANK_TRANSFER",
  MOBILE_TRANSFER: "MOBILE_TRANSFER",
} as const;

export type PaymentMethod =
  (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

export const STOCK_MOVEMENT_TYPES = {
  OPENING_BALANCE: "OPENING_BALANCE",
  PURCHASE_RECEIPT: "PURCHASE_RECEIPT",
  LOAD_VEHICLE: "LOAD_VEHICLE",
  UNLOAD_VEHICLE: "UNLOAD_VEHICLE",
  SALE_VEHICLE: "SALE_VEHICLE",
  SALE_COUNTER: "SALE_COUNTER",
  RETURN_DAMAGE: "RETURN_DAMAGE",
  RETURN_STOCK: "RETURN_STOCK",
  ADJUSTMENT_ADD: "ADJUSTMENT_ADD",
  ADJUSTMENT_SUBTRACT: "ADJUSTMENT_SUBTRACT",
  TRANSFER_IN: "TRANSFER_IN",
  TRANSFER_OUT: "TRANSFER_OUT",
} as const;

export type StockMovementType =
  (typeof STOCK_MOVEMENT_TYPES)[keyof typeof STOCK_MOVEMENT_TYPES];

export const STOCK_TRANSFER_STATUS = {
  DRAFT: "DRAFT",
  REQUESTED: "REQUESTED",
  APPROVED: "APPROVED",
  IN_TRANSIT: "IN_TRANSIT",
  RECEIVED: "RECEIVED",
  CANCELLED: "CANCELLED",
} as const;

export type StockTransferStatus =
  (typeof STOCK_TRANSFER_STATUS)[keyof typeof STOCK_TRANSFER_STATUS];

export const VEHICLE_OPERATION_STATUS = {
  SCHEDULED: "SCHEDULED",
  ACTIVE: "ACTIVE",
  COMPLETED: "COMPLETED",
  RECONCILED: "RECONCILED",
  DISCREPANCY_FLAGGED: "DISCREPANCY_FLAGGED",
} as const;

export type VehicleOperationStatus =
  (typeof VEHICLE_OPERATION_STATUS)[keyof typeof VEHICLE_OPERATION_STATUS];

export const VEHICLE_STATUS = {
  ACTIVE: "ACTIVE",
  MAINTENANCE: "MAINTENANCE",
  INACTIVE: "INACTIVE",
  RETIRED: "RETIRED",
} as const;

export type VehicleStatus =
  (typeof VEHICLE_STATUS)[keyof typeof VEHICLE_STATUS];

export const VEHICLE_LOADING_STATUS = {
  DRAFT: "DRAFT",
  CONFIRMED: "CONFIRMED",
  CANCELLED: "CANCELLED",
} as const;

export type VehicleLoadingStatus =
  (typeof VEHICLE_LOADING_STATUS)[keyof typeof VEHICLE_LOADING_STATUS];

export const VEHICLE_RETURN_TYPE = {
  SALEABLE: "SALEABLE",
  DAMAGED: "DAMAGED",
} as const;

export type VehicleReturnType =
  (typeof VEHICLE_RETURN_TYPE)[keyof typeof VEHICLE_RETURN_TYPE];

export const STOCK_SESSION_STATUS = {
  OPEN: "OPEN",
  RECONCILED: "RECONCILED",
  CLOSED: "CLOSED",
  CANCELLED: "CANCELLED",
} as const;

export type StockSessionStatus =
  (typeof STOCK_SESSION_STATUS)[keyof typeof STOCK_SESSION_STATUS];

export const STOCK_ALLOCATION_STATUS = {
  REQUESTED: "REQUESTED",
  APPROVED: "APPROVED",
  DISPATCHED: "DISPATCHED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
} as const;

export type StockAllocationStatus =
  (typeof STOCK_ALLOCATION_STATUS)[keyof typeof STOCK_ALLOCATION_STATUS];

export const STOCK_ALLOCATION_TYPE = {
  MORNING_LOAD: "MORNING_LOAD",
  MIDDAY_TOPUP: "MIDDAY_TOPUP",
} as const;

export type StockAllocationType =
  (typeof STOCK_ALLOCATION_TYPE)[keyof typeof STOCK_ALLOCATION_TYPE];

/**
 * ============================================================
 * Milestone 6: Finance, Accounting & Banking Constants & Enums
 * ============================================================
 */

export const ACCOUNT_CATEGORIES = {
  ASSET: "ASSET",
  LIABILITY: "LIABILITY",
  EQUITY: "EQUITY",
  REVENUE: "REVENUE",
  EXPENSE: "EXPENSE",
} as const;

export type AccountCategory =
  (typeof ACCOUNT_CATEGORIES)[keyof typeof ACCOUNT_CATEGORIES];

export const NORMAL_BALANCES = {
  DEBIT: "DEBIT",
  CREDIT: "CREDIT",
} as const;

export type NormalBalance =
  (typeof NORMAL_BALANCES)[keyof typeof NORMAL_BALANCES];

export const JOURNAL_STATUS = {
  DRAFT: "DRAFT",
  POSTED: "POSTED",
  REVERSED: "REVERSED",
} as const;

export type JournalStatus =
  (typeof JOURNAL_STATUS)[keyof typeof JOURNAL_STATUS];

export const JOURNAL_SOURCE_MODULES = {
  SALES: "SALES",
  PAYMENTS: "PAYMENTS",
  EXPENSES: "EXPENSES",
  BANKING: "BANKING",
  PROCUREMENT: "PROCUREMENT",
  INVENTORY: "INVENTORY",
  MANUAL: "MANUAL",
} as const;

export type JournalSourceModule =
  (typeof JOURNAL_SOURCE_MODULES)[keyof typeof JOURNAL_SOURCE_MODULES];

export const FISCAL_CALENDAR_TYPES = {
  GREGORIAN: "GREGORIAN",
  ETHIOPIAN: "ETHIOPIAN",
} as const;

export type FiscalCalendarType =
  (typeof FISCAL_CALENDAR_TYPES)[keyof typeof FISCAL_CALENDAR_TYPES];

export const PERIOD_STATUS = {
  OPEN: "OPEN",
  CLOSED: "CLOSED",
  LOCKED: "LOCKED",
} as const;

export type PeriodStatus = (typeof PERIOD_STATUS)[keyof typeof PERIOD_STATUS];

export const FINANCIAL_ACCOUNT_TYPES = {
  CASH_DRAWER: "CASH_DRAWER",
  BANK_ACCOUNT: "BANK_ACCOUNT",
  DIGITAL_WALLET: "DIGITAL_WALLET",
} as const;

export type FinancialAccountType =
  (typeof FINANCIAL_ACCOUNT_TYPES)[keyof typeof FINANCIAL_ACCOUNT_TYPES];

export const FINANCIAL_TX_TYPES = {
  DEPOSIT: "DEPOSIT",
  WITHDRAWAL: "WITHDRAWAL",
  TRANSFER_IN: "TRANSFER_IN",
  TRANSFER_OUT: "TRANSFER_OUT",
} as const;

export type FinancialTxType =
  (typeof FINANCIAL_TX_TYPES)[keyof typeof FINANCIAL_TX_TYPES];

export const EXPENSE_STATUS = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  PAID: "PAID",
} as const;

export type ExpenseStatus =
  (typeof EXPENSE_STATUS)[keyof typeof EXPENSE_STATUS];

export const TRANSFER_STATUS = {
  COMPLETED: "COMPLETED",
  REVERSED: "REVERSED",
} as const;

export type TransferStatus =
  (typeof TRANSFER_STATUS)[keyof typeof TRANSFER_STATUS];

export const RECONCILIATION_STATUS = {
  IN_PROGRESS: "IN_PROGRESS",
  RECONCILED: "RECONCILED",
} as const;

export type ReconciliationStatus =
  (typeof RECONCILIATION_STATUS)[keyof typeof RECONCILIATION_STATUS];

/**
 * ============================================================
 * Milestone 7: Procurement, Costing & Supplier Payables Enums
 * ============================================================
 */

export const PURCHASE_ORDER_STATUS = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  APPROVED: "APPROVED",
  PARTIALLY_RECEIVED: "PARTIALLY_RECEIVED",
  FULLY_RECEIVED: "FULLY_RECEIVED",
  CANCELLED: "CANCELLED",
} as const;

export type PurchaseOrderStatus =
  (typeof PURCHASE_ORDER_STATUS)[keyof typeof PURCHASE_ORDER_STATUS];

export const GOODS_RECEIPT_STATUS = {
  RECEIVED: "RECEIVED",
  CANCELLED: "CANCELLED",
} as const;

export type GoodsReceiptStatus =
  (typeof GOODS_RECEIPT_STATUS)[keyof typeof GOODS_RECEIPT_STATUS];

export const PURCHASE_INVOICE_STATUS = {
  UNPAID: "UNPAID",
  PARTIAL: "PARTIAL",
  PAID: "PAID",
  CANCELLED: "CANCELLED",
} as const;

export type PurchaseInvoiceStatus =
  (typeof PURCHASE_INVOICE_STATUS)[keyof typeof PURCHASE_INVOICE_STATUS];

export const SUPPLIER_ADVANCE_STATUS = {
  ACTIVE: "ACTIVE",
  PARTIALLY_CONSUMED: "PARTIALLY_CONSUMED",
  FULLY_CONSUMED: "FULLY_CONSUMED",
  CANCELLED: "CANCELLED",
} as const;

export type SupplierAdvanceStatus =
  (typeof SUPPLIER_ADVANCE_STATUS)[keyof typeof SUPPLIER_ADVANCE_STATUS];
