import {
  type AccountCategory,
  type NormalBalance,
  type JournalStatus,
  type JournalSourceModule,
  type FiscalCalendarType,
  type PeriodStatus,
  type FinancialAccountType,
  type FinancialTxType,
} from "@occd/config";

export interface AccountProps {
  id: string;
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
  isActive: boolean;
  description?: string | null;
  currentBalance?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface JournalLineProps {
  id: string;
  journalEntryId: string;
  accountId: string;
  accountCode?: string;
  accountName?: string;
  lineNumber: number;
  debitAmount: string;
  creditAmount: string;
  branchId?: string | null;
  customerId?: string | null;
  customerName?: string | null;
  memo?: string | null;
}

export interface JournalEntryProps {
  id: string;
  entryNumber: string;
  branchId?: string | null;
  branchName?: string | null;
  periodId: string;
  entryDate: Date;
  status: JournalStatus;
  sourceModule: JournalSourceModule;
  sourceReference: string;
  narration: string;
  createdByUserId: string;
  createdByName?: string | null;
  reversedByEntryId?: string | null;
  createdAt?: Date;
  lines?: JournalLineProps[];
}

export interface FiscalYearProps {
  id: string;
  name: string;
  calendarType: FiscalCalendarType;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  createdAt?: Date;
  closedAt?: Date | null;
  closedByUserId?: string | null;
}

export interface AccountingPeriodProps {
  id: string;
  fiscalYearId: string;
  periodNumber: number;
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  closedAt?: Date | null;
  closedByUserId?: string | null;
}

export interface FinancialAccountProps {
  id: string;
  branchId?: string | null;
  branchName?: string | null;
  accountType: FinancialAccountType;
  name: string;
  institutionName?: string | null;
  accountIdentifier?: string | null;
  glAccountId: string;
  glAccountCode?: string;
  glAccountName?: string;
  currentBalance: string;
  currency: string;
  isCentral: boolean;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface FinancialAccountTransactionProps {
  id: string;
  financialAccountId: string;
  journalEntryId: string;
  transactionType: FinancialTxType;
  amount: string;
  runningBalance: string;
  sourceReference: string;
  reconciled: boolean;
  reconciliationId?: string | null;
  createdAt?: Date;
}

export interface PaymentAllocationProps {
  id: string;
  paymentId: string;
  paymentNumber?: string;
  saleId: string;
  saleNumber?: string;
  allocatedAmount: string;
  allocatedAt?: Date;
}
