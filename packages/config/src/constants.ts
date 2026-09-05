/**
 * OCCD System Constants and Enums
 */

export const SYSTEM_INFO = {
  CLIENT_NAME: "Mustefa Usman OCCD",
  SYSTEM_TITLE: "Soft Drinks Distribution, Inventory & Mobile Sales Management System",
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
  DRIVER: "DRIVER",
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

export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

export const STOCK_MOVEMENT_TYPES = {
  OPENING_BALANCE: "OPENING_BALANCE",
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

export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[keyof typeof STOCK_MOVEMENT_TYPES];

export const VEHICLE_OPERATION_STATUS = {
  SCHEDULED: "SCHEDULED",
  ACTIVE: "ACTIVE",
  COMPLETED: "COMPLETED",
  RECONCILED: "RECONCILED",
  DISCREPANCY_FLAGGED: "DISCREPANCY_FLAGGED",
} as const;

export type VehicleOperationStatus =
  (typeof VEHICLE_OPERATION_STATUS)[keyof typeof VEHICLE_OPERATION_STATUS];
