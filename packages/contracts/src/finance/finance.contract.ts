import { z } from "zod";
import {
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_STATUS,
  JOURNAL_SOURCE_MODULES,
  FISCAL_CALENDAR_TYPES,
  PERIOD_STATUS,
  FINANCIAL_ACCOUNT_TYPES,
  FINANCIAL_TX_TYPES,
  EXPENSE_STATUS,
  TRANSFER_STATUS,
  RECONCILIATION_STATUS,
  type AccountCategory,
  type NormalBalance,
  type JournalStatus,
  type JournalSourceModule,
  type FiscalCalendarType,
  type PeriodStatus,
  type FinancialAccountType,
  type FinancialTxType,
  type ExpenseStatus,
  type TransferStatus,
  type ReconciliationStatus,
} from "@occd/config";
import { PaginationQuerySchema } from "../common/api-response.dto.js";

export {
  ACCOUNT_CATEGORIES,
  NORMAL_BALANCES,
  JOURNAL_STATUS,
  JOURNAL_SOURCE_MODULES,
  FISCAL_CALENDAR_TYPES,
  PERIOD_STATUS,
  FINANCIAL_ACCOUNT_TYPES,
  FINANCIAL_TX_TYPES,
  EXPENSE_STATUS,
  TRANSFER_STATUS,
  RECONCILIATION_STATUS,
  type AccountCategory,
  type NormalBalance,
  type JournalStatus,
  type JournalSourceModule,
  type FiscalCalendarType,
  type PeriodStatus,
  type FinancialAccountType,
  type FinancialTxType,
  type ExpenseStatus,
  type TransferStatus,
  type ReconciliationStatus,
};

export const AccountCategoryEnum = z.nativeEnum(ACCOUNT_CATEGORIES);
export const NormalBalanceEnum = z.nativeEnum(NORMAL_BALANCES);
export const JournalStatusEnum = z.nativeEnum(JOURNAL_STATUS);
export const JournalSourceModuleEnum = z.nativeEnum(JOURNAL_SOURCE_MODULES);
export const FiscalCalendarTypeEnum = z.nativeEnum(FISCAL_CALENDAR_TYPES);
export const PeriodStatusEnum = z.nativeEnum(PERIOD_STATUS);
export const FinancialAccountTypeEnum = z.nativeEnum(FINANCIAL_ACCOUNT_TYPES);
export const FinancialTxTypeEnum = z.nativeEnum(FINANCIAL_TX_TYPES);
export const ExpenseStatusEnum = z.nativeEnum(EXPENSE_STATUS);
export const TransferStatusEnum = z.nativeEnum(TRANSFER_STATUS);
export const ReconciliationStatusEnum = z.nativeEnum(RECONCILIATION_STATUS);

const DecimalStringSchema = z
  .string()
  .trim()
  .regex(
    /^-?\d+(\.\d{1,2})?$/,
    "Must be a valid decimal amount with up to 2 decimal places",
  );

const NonNegativeDecimalStringSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(\.\d{1,2})?$/,
    "Must be a valid non-negative decimal amount with up to 2 decimal places",
  );

const PositiveDecimalStringSchema = z
  .string()
  .trim()
  .regex(
    /^(0*[1-9]\d*(\.\d{1,2})?|0*\.\d*[1-9]\d*)$/,
    "Must be a positive decimal amount greater than zero",
  );

/**
 * ============================================================
 * 1. Chart of Accounts (COA) Schemas
 * ============================================================
 */

export const CreateAccountInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Account code must be at least 3 digits")
    .max(10, "Account code cannot exceed 10 digits")
    .regex(/^\d{3,10}$/, "Account code must consist of digits only"),
  name: z
    .string()
    .trim()
    .min(3, "Account name must be at least 3 characters")
    .max(150),
  category: AccountCategoryEnum,
  normalBalance: NormalBalanceEnum,
  isActive: z.boolean().optional().default(true),
  description: z.string().trim().max(500).optional(),
});

export type CreateAccountInput = z.input<typeof CreateAccountInputSchema>;

export const AccountDtoSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  category: AccountCategoryEnum,
  normalBalance: NormalBalanceEnum,
  isActive: z.boolean(),
  description: z.string().nullable().optional(),
  currentBalance: DecimalStringSchema.default("0.00"),
});

export type AccountDto = z.infer<typeof AccountDtoSchema>;

export const ListAccountsQuerySchema = PaginationQuerySchema.extend({
  category: AccountCategoryEnum.optional(),
  isActive: z.coerce.boolean().optional(),
  search: z.string().trim().optional(),
});

export type ListAccountsQuery = z.input<typeof ListAccountsQuerySchema>;

/**
 * ============================================================
 * 2. Fiscal Years & Accounting Periods Schemas
 * ============================================================
 */

export const CreateFiscalYearInputSchema = z.object({
  name: z.string().trim().min(3).max(50),
  calendarType: FiscalCalendarTypeEnum,
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD"),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be YYYY-MM-DD"),
  numberOfPeriods: z.number().int().min(12).max(13).optional().default(12),
});

export type CreateFiscalYearInput = z.input<typeof CreateFiscalYearInputSchema>;

export const AccountingPeriodDtoSchema = z.object({
  id: z.string().uuid(),
  fiscalYearId: z.string().uuid(),
  periodNumber: z.number().int(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  status: PeriodStatusEnum,
  closedAt: z.string().nullable().optional(),
  closedByUserId: z.string().uuid().nullable().optional(),
});

export type AccountingPeriodDto = z.infer<typeof AccountingPeriodDtoSchema>;

export const FiscalYearDtoSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  calendarType: FiscalCalendarTypeEnum,
  startDate: z.string(),
  endDate: z.string(),
  status: PeriodStatusEnum,
  createdAt: z.string(),
  closedAt: z.string().nullable().optional(),
  closedByUserId: z.string().uuid().nullable().optional(),
  periods: z.array(AccountingPeriodDtoSchema).optional(),
});

export type FiscalYearDto = z.infer<typeof FiscalYearDtoSchema>;

export const ClosePeriodInputSchema = z.object({
  periodId: z.string().uuid("Invalid period UUID"),
});

export type ClosePeriodInput = z.infer<typeof ClosePeriodInputSchema>;

/**
 * ============================================================
 * 3. Journal Entry & Journal Line Schemas
 * ============================================================
 */

export const JournalLineInputSchema = z.object({
  accountId: z.string().uuid("Invalid account UUID"),
  accountCode: z.string().optional(),
  lineNumber: z.number().int().positive().optional(),
  debitAmount: NonNegativeDecimalStringSchema.default("0.00"),
  creditAmount: NonNegativeDecimalStringSchema.default("0.00"),
  branchId: z.string().uuid().nullable().optional(),
  customerId: z.string().uuid().nullable().optional(),
  memo: z.string().trim().max(255).nullable().optional(),
});

export type JournalLineInput = z.infer<typeof JournalLineInputSchema>;

export const CreateJournalEntryInputSchema = z.object({
  entryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Entry date must be YYYY-MM-DD"),
  branchId: z.string().uuid().nullable().optional(),
  sourceModule: JournalSourceModuleEnum,
  sourceReference: z.string().trim().min(1).max(100),
  narration: z
    .string()
    .trim()
    .min(3, "Narration must be at least 3 characters")
    .max(500),
  lines: z
    .array(JournalLineInputSchema)
    .min(2, "Journal entry must contain at least 2 lines"),
});

export type CreateJournalEntryInput = z.infer<
  typeof CreateJournalEntryInputSchema
>;

export const JournalLineDtoSchema = z.object({
  id: z.string().uuid(),
  journalEntryId: z.string().uuid(),
  accountId: z.string().uuid(),
  accountCode: z.string(),
  accountName: z.string(),
  lineNumber: z.number().int(),
  debitAmount: DecimalStringSchema,
  creditAmount: DecimalStringSchema,
  branchId: z.string().uuid().nullable().optional(),
  customerId: z.string().uuid().nullable().optional(),
  customerName: z.string().nullable().optional(),
  memo: z.string().nullable().optional(),
});

export type JournalLineDto = z.infer<typeof JournalLineDtoSchema>;

export const JournalEntryDtoSchema = z.object({
  id: z.string().uuid(),
  entryNumber: z.string(),
  branchId: z.string().uuid().nullable().optional(),
  branchName: z.string().nullable().optional(),
  periodId: z.string().uuid(),
  entryDate: z.string(),
  status: JournalStatusEnum,
  sourceModule: JournalSourceModuleEnum,
  sourceReference: z.string(),
  narration: z.string(),
  createdByUserId: z.string().uuid(),
  createdByName: z.string().nullable().optional(),
  reversedByEntryId: z.string().uuid().nullable().optional(),
  createdAt: z.string(),
  lines: z.array(JournalLineDtoSchema),
  totalDebit: DecimalStringSchema,
  totalCredit: DecimalStringSchema,
});

export type JournalEntryDto = z.infer<typeof JournalEntryDtoSchema>;

export const ListJournalsQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid().optional(),
  sourceModule: JournalSourceModuleEnum.optional(),
  status: JournalStatusEnum.optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  search: z.string().trim().optional(),
});

export type ListJournalsQuery = z.input<typeof ListJournalsQuerySchema>;

export const ReverseJournalInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Reversal reason must be at least 5 characters")
    .max(500),
});

export type ReverseJournalInput = z.infer<typeof ReverseJournalInputSchema>;

/**
 * ============================================================
 * 4. Financial Accounts (Cash, Bank, Digital Wallets) Schemas
 * ============================================================
 */

export const CreateFinancialAccountInputSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  accountType: FinancialAccountTypeEnum,
  name: z.string().trim().min(3).max(100),
  institutionName: z.string().trim().max(100).nullable().optional(),
  accountIdentifier: z.string().trim().max(100).nullable().optional(),
  glAccountId: z.string().uuid("Invalid GL account UUID"),
  isCentral: z.boolean().optional().default(false),
});

export type CreateFinancialAccountInput = z.input<
  typeof CreateFinancialAccountInputSchema
>;

export const FinancialAccountDtoSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid().nullable().optional(),
  branchName: z.string().nullable().optional(),
  accountType: FinancialAccountTypeEnum,
  name: z.string(),
  institutionName: z.string().nullable().optional(),
  accountIdentifier: z.string().nullable().optional(),
  glAccountId: z.string().uuid(),
  glAccountCode: z.string().optional(),
  glAccountName: z.string().optional(),
  currentBalance: DecimalStringSchema,
  currency: z.string().default("ETB"),
  isCentral: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.string(),
});

export type FinancialAccountDto = z.infer<typeof FinancialAccountDtoSchema>;

export const ListFinancialAccountsQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid().optional(),
  accountType: FinancialAccountTypeEnum.optional(),
  isActive: z.coerce.boolean().optional(),
});

export type ListFinancialAccountsQuery = z.input<
  typeof ListFinancialAccountsQuerySchema
>;

export const FinancialAccountTransactionDtoSchema = z.object({
  id: z.string().uuid(),
  financialAccountId: z.string().uuid(),
  journalEntryId: z.string().uuid(),
  transactionType: FinancialTxTypeEnum,
  amount: DecimalStringSchema,
  runningBalance: DecimalStringSchema,
  sourceReference: z.string(),
  reconciled: z.boolean(),
  reconciliationId: z.string().uuid().nullable().optional(),
  createdAt: z.string(),
});

export type FinancialAccountTransactionDto = z.infer<
  typeof FinancialAccountTransactionDtoSchema
>;

/**
 * ============================================================
 * 5. Accounts Receivable & Payment Allocation Schemas
 * ============================================================
 */

export const SingleAllocationInputSchema = z.object({
  saleId: z.string().uuid("Invalid sale UUID"),
  amount: PositiveDecimalStringSchema,
});

export type SingleAllocationInput = z.infer<typeof SingleAllocationInputSchema>;

export const AllocatePaymentInputSchema = z.object({
  paymentId: z.string().uuid("Invalid payment UUID"),
  allocations: z
    .array(SingleAllocationInputSchema)
    .min(1, "Must provide at least one allocation"),
});

export type AllocatePaymentInput = z.infer<typeof AllocatePaymentInputSchema>;

export const PaymentAllocationDtoSchema = z.object({
  id: z.string().uuid(),
  paymentId: z.string().uuid(),
  paymentNumber: z.string(),
  saleId: z.string().uuid(),
  saleNumber: z.string(),
  allocatedAmount: DecimalStringSchema,
  allocatedAt: z.string(),
});

export type PaymentAllocationDto = z.infer<typeof PaymentAllocationDtoSchema>;

export const CustomerAgingBucketDtoSchema = z.object({
  current: DecimalStringSchema,
  days31To60: DecimalStringSchema,
  days61To90: DecimalStringSchema,
  days90Plus: DecimalStringSchema,
  totalOutstanding: DecimalStringSchema,
  advanceBalance: DecimalStringSchema,
  netReceivable: DecimalStringSchema,
});

export type CustomerAgingBucketDto = z.infer<
  typeof CustomerAgingBucketDtoSchema
>;

export const CustomerAgingReportDtoSchema = z.object({
  customerId: z.string().uuid(),
  customerName: z.string(),
  branchId: z.string().uuid(),
  branchName: z.string(),
  creditLimit: DecimalStringSchema,
  currentCreditBalance: DecimalStringSchema,
  aging: CustomerAgingBucketDtoSchema,
});

export type CustomerAgingReportDto = z.infer<
  typeof CustomerAgingReportDtoSchema
>;

/**
 * ============================================================
 * 6. Operating Expenses Schemas
 * ============================================================
 */

export const CreateExpenseInputSchema = z.object({
  branchId: z.string().uuid("Invalid branch UUID"),
  categoryAccountId: z.string().uuid("Invalid expense category account UUID"),
  financialAccountId: z.string().uuid("Invalid financial account UUID"),
  amount: PositiveDecimalStringSchema,
  payee: z
    .string()
    .trim()
    .min(2, "Payee must be at least 2 characters")
    .max(150),
  description: z
    .string()
    .trim()
    .min(3, "Description must be at least 3 characters")
    .max(500),
  receiptReference: z.string().trim().max(100).nullable().optional(),
});

export type CreateExpenseInput = z.infer<typeof CreateExpenseInputSchema>;

export const ApproveExpenseInputSchema = z.object({
  notes: z.string().trim().max(255).optional(),
});

export type ApproveExpenseInput = z.infer<typeof ApproveExpenseInputSchema>;

export const ExpenseDtoSchema = z.object({
  id: z.string().uuid(),
  expenseNumber: z.string(),
  branchId: z.string().uuid(),
  branchName: z.string().nullable().optional(),
  categoryAccountId: z.string().uuid(),
  categoryAccountCode: z.string(),
  categoryAccountName: z.string(),
  amount: DecimalStringSchema,
  financialAccountId: z.string().uuid(),
  financialAccountName: z.string(),
  payee: z.string(),
  description: z.string(),
  receiptReference: z.string().nullable().optional(),
  status: ExpenseStatusEnum,
  createdByUserId: z.string().uuid(),
  createdByName: z.string().nullable().optional(),
  approvedByUserId: z.string().uuid().nullable().optional(),
  approvedByName: z.string().nullable().optional(),
  createdAt: z.string(),
});

export type ExpenseDto = z.infer<typeof ExpenseDtoSchema>;

export const ListExpensesQuerySchema = PaginationQuerySchema.extend({
  branchId: z.string().uuid().optional(),
  status: ExpenseStatusEnum.optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  search: z.string().trim().optional(),
});

export type ListExpensesQuery = z.input<typeof ListExpensesQuerySchema>;

/**
 * ============================================================
 * 7. Financial Transfers Schemas
 * ============================================================
 */

export const CreateTransferInputSchema = z.object({
  sourceAccountId: z.string().uuid("Invalid source financial account UUID"),
  destinationAccountId: z
    .string()
    .uuid("Invalid destination financial account UUID"),
  amount: PositiveDecimalStringSchema,
  transferDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  referenceNumber: z.string().trim().max(100).nullable().optional(),
  narration: z.string().trim().max(255).optional(),
});

export type CreateTransferInput = z.infer<typeof CreateTransferInputSchema>;

export const FinancialTransferDtoSchema = z.object({
  id: z.string().uuid(),
  transferNumber: z.string(),
  sourceAccountId: z.string().uuid(),
  sourceAccountName: z.string(),
  destinationAccountId: z.string().uuid(),
  destinationAccountName: z.string(),
  amount: DecimalStringSchema,
  transferDate: z.string(),
  referenceNumber: z.string().nullable().optional(),
  journalEntryId: z.string().uuid(),
  status: TransferStatusEnum,
  performedByUserId: z.string().uuid(),
  createdAt: z.string(),
});

export type FinancialTransferDto = z.infer<typeof FinancialTransferDtoSchema>;

/**
 * ============================================================
 * 8. Bank Statement Reconciliation Schemas
 * ============================================================
 */

export const SubmitReconciliationInputSchema = z.object({
  financialAccountId: z.string().uuid("Invalid financial account UUID"),
  periodId: z.string().uuid("Invalid accounting period UUID"),
  statementDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Statement date must be YYYY-MM-DD"),
  statementEndingBalance: DecimalStringSchema,
  matchedTransactionIds: z.array(z.string().uuid()).default([]),
});

export type SubmitReconciliationInput = z.infer<
  typeof SubmitReconciliationInputSchema
>;

export const ReconciliationDtoSchema = z.object({
  id: z.string().uuid(),
  financialAccountId: z.string().uuid(),
  financialAccountName: z.string().optional(),
  periodId: z.string().uuid(),
  periodName: z.string().optional(),
  statementDate: z.string(),
  statementEndingBalance: DecimalStringSchema,
  glEndingBalance: DecimalStringSchema,
  difference: DecimalStringSchema,
  status: ReconciliationStatusEnum,
  reconciledByUserId: z.string().uuid().nullable().optional(),
  completedAt: z.string().nullable().optional(),
});

export type ReconciliationDto = z.infer<typeof ReconciliationDtoSchema>;

/**
 * ============================================================
 * 9. Financial Reporting Schemas
 * ============================================================
 */

export const TrialBalanceRowSchema = z.object({
  accountId: z.string().uuid(),
  accountCode: z.string(),
  accountName: z.string(),
  category: AccountCategoryEnum,
  debit: DecimalStringSchema,
  credit: DecimalStringSchema,
  balance: DecimalStringSchema,
});

export type TrialBalanceRow = z.infer<typeof TrialBalanceRowSchema>;

export const TrialBalanceReportDtoSchema = z.object({
  asOfDate: z.string(),
  branchId: z.string().uuid().nullable().optional(),
  branchName: z.string().nullable().optional(),
  rows: z.array(TrialBalanceRowSchema),
  totalDebit: DecimalStringSchema,
  totalCredit: DecimalStringSchema,
  isBalanced: z.boolean(),
});

export type TrialBalanceReportDto = z.infer<typeof TrialBalanceReportDtoSchema>;

export const IncomeStatementCategoryRowSchema = z.object({
  code: z.string(),
  name: z.string(),
  amount: DecimalStringSchema,
});

export type IncomeStatementCategoryRow = z.infer<
  typeof IncomeStatementCategoryRowSchema
>;

export const IncomeStatementReportDtoSchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  branchId: z.string().uuid().nullable().optional(),
  branchName: z.string().nullable().optional(),
  revenueRows: z.array(IncomeStatementCategoryRowSchema),
  totalRevenue: DecimalStringSchema,
  expenseRows: z.array(IncomeStatementCategoryRowSchema),
  totalExpense: DecimalStringSchema,
  netIncome: DecimalStringSchema,
});

export type IncomeStatementReportDto = z.infer<
  typeof IncomeStatementReportDtoSchema
>;
