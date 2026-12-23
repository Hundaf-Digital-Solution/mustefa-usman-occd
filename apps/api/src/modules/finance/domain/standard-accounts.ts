import { type AccountCategory, type NormalBalance } from "@occd/config";

export interface StandardAccountDef {
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
  description: string;
}

export const STANDARD_ACCOUNTS = {
  CASH_ON_HAND: {
    code: "1010",
    name: "Cash on Hand (Depot Vault / Drawer)",
    category: "ASSET",
    normalBalance: "DEBIT",
    description: "Physical cash in branch safe/drawer",
  },
  BANK_CBE: {
    code: "1020",
    name: "Commercial Bank of Ethiopia (CBE)",
    category: "ASSET",
    normalBalance: "DEBIT",
    description: "Main CBE operating account",
  },
  TELEBIRR: {
    code: "1025",
    name: "Telebirr Digital Wallet",
    category: "ASSET",
    normalBalance: "DEBIT",
    description: "Telebirr mobile money settlement account",
  },
  ACCOUNTS_RECEIVABLE: {
    code: "1030",
    name: "Accounts Receivable (Trade Debtors)",
    category: "ASSET",
    normalBalance: "DEBIT",
    description: "Customer credit receivable for delivered beverages",
  },
  CUSTOMER_ADVANCE: {
    code: "2020",
    name: "Customer Advance Payments (Liability)",
    category: "LIABILITY",
    normalBalance: "CREDIT",
    description:
      "Prepayments received from customers before billing/settlement",
  },
  BEVERAGE_REVENUE: {
    code: "4010",
    name: "Beverage Sales Revenue",
    category: "REVENUE",
    normalBalance: "CREDIT",
    description: "Gross revenue from wholesale beverage sales",
  },
  OPERATING_EXPENSE: {
    code: "6010",
    name: "General & Administrative Expenses",
    category: "EXPENSE",
    normalBalance: "DEBIT",
    description: "Office, administrative and operating expenses",
  },
  FUEL_MAINTENANCE_EXPENSE: {
    code: "6020",
    name: "Fuel & Fleet Maintenance Expenses",
    category: "EXPENSE",
    normalBalance: "DEBIT",
    description: "Fuel, oil, and repair expenses for delivery fleet",
  },
  UTILITIES_EXPENSE: {
    code: "6030",
    name: "Utilities & Depot Rent Expenses",
    category: "EXPENSE",
    normalBalance: "DEBIT",
    description: "Depot warehouse rent, electricity, and water",
  },
  MERCHANDISE_INVENTORY: {
    code: "1040",
    name: "Merchandise Inventory (Beverage Stock)",
    category: "ASSET",
    normalBalance: "DEBIT",
    description: "Capitalized acquisition cost basis of beverage stock on hand",
  },
  SUPPLIER_ADVANCE: {
    code: "1035",
    name: "Supplier Advance Payments (Prepayments)",
    category: "ASSET",
    normalBalance: "DEBIT",
    description:
      "Advance payments deposited with beverage suppliers prior to billing",
  },
  ACCOUNTS_PAYABLE: {
    code: "2010",
    name: "Accounts Payable (Trade Creditors)",
    category: "LIABILITY",
    normalBalance: "CREDIT",
    description: "Trade debts owed to beverage suppliers for received goods",
  },
  COGS: {
    code: "5010",
    name: "Cost of Goods Sold (COGS)",
    category: "EXPENSE",
    normalBalance: "DEBIT",
    description:
      "Direct acquisition cost of beverage inventory sold to customers",
  },
  INVENTORY_DAMAGE_EXPENSE: {
    code: "5020",
    name: "Inventory Damage & Breakage Write-off",
    category: "EXPENSE",
    normalBalance: "DEBIT",
    description: "Loss from broken, expired, or damaged bottles written off",
  },
  OPENING_BALANCE_EQUITY: {
    code: "3010",
    name: "Opening Balance Equity",
    category: "EQUITY",
    normalBalance: "CREDIT",
    description:
      "Equity offset for initial inventory valuation and historical cutover",
  },
} as const satisfies Record<string, StandardAccountDef>;
