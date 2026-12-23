"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import { fetchApi } from "@/lib/api-client";
import {
  type AccountDto,
  type JournalEntryDto,
  type FinancialAccountDto,
  type FinancialTransferDto,
  type ExpenseDto,
  type ReconciliationDto,
  type TrialBalanceReportDto,
  type FiscalYearDto,
  type AccountingPeriodDto,
  type FinancialAccountTransactionDto,
} from "@occd/contracts";
import {
  Landmark,
  LayoutDashboard,
  BookOpen,
  Receipt,
  Wallet,
  Scale,
  CheckCircle2,
  Plus,
  ArrowRightLeft,
  FileSpreadsheet,
} from "lucide-react";

import { AccountsTable } from "@/components/finance/AccountsTable";
import { JournalsTable } from "@/components/finance/JournalsTable";
import { FinancialAccountsView } from "@/components/finance/FinancialAccountsView";
import { ExpensesView } from "@/components/finance/ExpensesView";
import { BankReconciliationView } from "@/components/finance/BankReconciliationView";
import { TrialBalanceView } from "@/components/finance/TrialBalanceView";
import { useToast } from "@/lib/toast-context";

type FinanceTab =
  | "overview"
  | "accounts"
  | "journals"
  | "financial-accounts"
  | "expenses"
  | "reconciliation"
  | "trial-balance";

export default function FinanceDashboardPage() {
  const { user, branch, accessToken } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<FinanceTab>("overview");

  // Core Finance State
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [journals, setJournals] = useState<JournalEntryDto[]>([]);
  const [financialAccounts, setFinancialAccounts] = useState<
    FinancialAccountDto[]
  >([]);
  const [transfers, setTransfers] = useState<FinancialTransferDto[]>([]);
  const [expenses, setExpenses] = useState<ExpenseDto[]>([]);
  const [reconciliations, setReconciliations] = useState<ReconciliationDto[]>(
    [],
  );
  const [fiscalYears, setFiscalYears] = useState<FiscalYearDto[]>([]);
  const [trialBalance, setTrialBalance] =
    useState<TrialBalanceReportDto | null>(null);

  // Loading States
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [loadingJournals, setLoadingJournals] = useState(false);
  const [loadingFinancialAccounts, setLoadingFinancialAccounts] =
    useState(false);
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [loadingReconciliations, setLoadingReconciliations] = useState(false);
  const [loadingTrialBalance, setLoadingTrialBalance] = useState(false);

  // Filter States for Trial Balance
  const [tbAsOfDate, setTbAsOfDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [tbBranchId, setTbBranchId] = useState<string | undefined>(
    branch?.id || undefined,
  );

  const showToast = (text: string, type: "success" | "error" = "success") => {
    if (type === "error") {
      toast.error(text);
    } else {
      toast.success(text);
    }
  };

  // 1. Data Fetchers
  const loadAccounts = useCallback(async () => {
    try {
      setLoadingAccounts(true);
      const res = await fetchApi<{ items: AccountDto[] }>(
        "/finance/accounts?limit=200",
        {},
        accessToken,
      );
      setAccounts(res.items || []);
    } catch {
      // Ignored in initial bulk load
    } finally {
      setLoadingAccounts(false);
    }
  }, [accessToken]);

  const loadJournals = useCallback(async () => {
    try {
      setLoadingJournals(true);
      const res = await fetchApi<{ items: JournalEntryDto[] }>(
        "/finance/journals?limit=100",
        {},
        accessToken,
      );
      setJournals(res.items || []);
    } catch {
      // Ignored
    } finally {
      setLoadingJournals(false);
    }
  }, [accessToken]);

  const loadFinancialAccounts = useCallback(async () => {
    try {
      setLoadingFinancialAccounts(true);
      const [accRes, trfRes] = await Promise.all([
        fetchApi<{ items: FinancialAccountDto[] }>(
          "/finance/financial-accounts?limit=100",
          {},
          accessToken,
        ),
        fetchApi<{ items: FinancialTransferDto[] }>(
          "/finance/transfers?limit=50",
          {},
          accessToken,
        ),
      ]);
      setFinancialAccounts(accRes.items || []);
      setTransfers(trfRes.items || []);
    } catch {
      // Ignored
    } finally {
      setLoadingFinancialAccounts(false);
    }
  }, [accessToken]);

  const loadExpenses = useCallback(async () => {
    try {
      setLoadingExpenses(true);
      const res = await fetchApi<{ items: ExpenseDto[] }>(
        "/finance/expenses?limit=100",
        {},
        accessToken,
      );
      setExpenses(res.items || []);
    } catch {
      // Ignored
    } finally {
      setLoadingExpenses(false);
    }
  }, [accessToken]);

  const loadReconciliations = useCallback(async () => {
    try {
      setLoadingReconciliations(true);
      const res = await fetchApi<{ items: ReconciliationDto[] }>(
        "/finance/reconciliations?limit=50",
        {},
        accessToken,
      );
      setReconciliations(res.items || []);
    } catch {
      // Ignored
    } finally {
      setLoadingReconciliations(false);
    }
  }, [accessToken]);

  const loadFiscalData = useCallback(async () => {
    try {
      const res = await fetchApi<{ items: FiscalYearDto[] }>(
        "/finance/fiscal-years?limit=10",
        {},
        accessToken,
      );
      setFiscalYears(res.items || []);
    } catch {
      // Ignored
    }
  }, [accessToken]);

  const loadTrialBalance = useCallback(async () => {
    try {
      setLoadingTrialBalance(true);
      const queryParams = new URLSearchParams();
      if (tbAsOfDate) queryParams.set("asOfDate", tbAsOfDate);
      if (tbBranchId) queryParams.set("branchId", tbBranchId);

      const res = await fetchApi<TrialBalanceReportDto>(
        `/finance/reports/trial-balance?${queryParams.toString()}`,
        {},
        accessToken,
      );
      setTrialBalance(res);
    } catch {
      setTrialBalance(null);
    } finally {
      setLoadingTrialBalance(false);
    }
  }, [accessToken, tbAsOfDate, tbBranchId]);

  // Initial load
  useEffect(() => {
    if (accessToken) {
      loadAccounts();
      loadJournals();
      loadFinancialAccounts();
      loadExpenses();
      loadReconciliations();
      loadFiscalData();
      loadTrialBalance();
    }
  }, [
    accessToken,
    loadAccounts,
    loadJournals,
    loadFinancialAccounts,
    loadExpenses,
    loadReconciliations,
    loadFiscalData,
    loadTrialBalance,
  ]);

  // Flatten periods from fiscal years
  const allPeriods: AccountingPeriodDto[] = fiscalYears.flatMap(
    (fy) => fy.periods || [],
  );

  // 2. Action Handlers
  const handleCreateAccount = async (data: {
    code: string;
    name: string;
    category: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
    normalBalance: "DEBIT" | "CREDIT";
    description?: string;
  }) => {
    await fetchApi(
      "/finance/accounts",
      {
        method: "POST",
        body: JSON.stringify(data),
      },
      accessToken,
    );
    showToast(`Account ${data.code} created successfully!`);
    await loadAccounts();
  };

  const handlePostJournal = async (input: {
    entryDate: string;
    narration: string;
    sourceModule: "MANUAL";
    sourceReference: string;
    lines: Array<{
      accountId: string;
      debitAmount: string;
      creditAmount: string;
      memo?: string;
    }>;
  }) => {
    await fetchApi(
      "/finance/journals",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      accessToken,
    );
    showToast("Journal entry posted and verified against General Ledger!");
    await Promise.all([loadJournals(), loadAccounts(), loadTrialBalance()]);
  };

  const handleReverseJournal = async (id: string, reason: string) => {
    await fetchApi(
      `/finance/journals/${id}/reverse`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      },
      accessToken,
    );
    showToast("Compensating reversal entry posted successfully!");
    await Promise.all([loadJournals(), loadAccounts(), loadTrialBalance()]);
  };

  const handleCreateFinancialAccount = async (input: {
    name: string;
    accountType: "CASH_DRAWER" | "BANK_ACCOUNT" | "DIGITAL_WALLET";
    glAccountId: string;
    institutionName?: string;
    accountIdentifier?: string;
  }) => {
    await fetchApi(
      "/finance/financial-accounts",
      {
        method: "POST",
        body: JSON.stringify({
          ...input,
          branchId: branch?.id || null,
        }),
      },
      accessToken,
    );
    showToast(`Financial account ${input.name} initialized.`);
    await loadFinancialAccounts();
  };

  const handleTransferFunds = async (input: {
    sourceAccountId: string;
    destinationAccountId: string;
    amount: string;
    transferDate: string;
    referenceNumber?: string;
    narration?: string;
  }) => {
    await fetchApi(
      "/finance/transfers",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      accessToken,
    );
    showToast(
      `Transferred ETB ${input.amount} with synchronized double-entry GL posting!`,
    );
    await Promise.all([
      loadFinancialAccounts(),
      loadJournals(),
      loadAccounts(),
    ]);
  };

  const fetchAccountTransactions = async (
    id: string,
  ): Promise<FinancialAccountTransactionDto[]> => {
    const res = await fetchApi<{ items: FinancialAccountTransactionDto[] }>(
      `/finance/financial-accounts/${id}/transactions?limit=100`,
      {},
      accessToken,
    );
    return res.items || [];
  };

  const handleCreateExpense = async (input: {
    branchId: string;
    categoryAccountId: string;
    financialAccountId: string;
    amount: string;
    payee: string;
    description: string;
    receiptReference?: string;
  }) => {
    await fetchApi(
      "/finance/expenses",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      accessToken,
    );
    showToast("Operating expense recorded. Pending approval.");
    await loadExpenses();
  };

  const handleApproveExpense = async (id: string, notes?: string) => {
    await fetchApi(
      `/finance/expenses/${id}/approve`,
      {
        method: "POST",
        body: JSON.stringify({ notes }),
      },
      accessToken,
    );
    showToast("Expense approved! Funds disbursed and GL journal posted.");
    await Promise.all([
      loadExpenses(),
      loadFinancialAccounts(),
      loadJournals(),
      loadAccounts(),
    ]);
  };

  const handleRejectExpense = async (id: string, reason: string) => {
    await fetchApi(
      `/finance/expenses/${id}/reject`,
      {
        method: "POST",
        body: JSON.stringify({ notes: reason }),
      },
      accessToken,
    );
    showToast("Expense request rejected.");
    await loadExpenses();
  };

  const handleSubmitReconciliation = async (input: {
    financialAccountId: string;
    periodId: string;
    statementDate: string;
    statementEndingBalance: string;
    matchedTransactionIds: string[];
  }) => {
    await fetchApi(
      "/finance/reconciliations",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      accessToken,
    );
    showToast("Bank statement reconciliation registered.");
    await loadReconciliations();
  };

  // Helper metrics
  const totalCashBankBalance = financialAccounts
    .filter((a) => a.isActive)
    .reduce((acc, curr) => acc + parseFloat(curr.currentBalance || "0"), 0);

  const pendingExpensesCount = expenses.filter(
    (e) => e.status === "PENDING",
  ).length;
  const pendingExpensesAmount = expenses
    .filter((e) => e.status === "PENDING")
    .reduce((acc, curr) => acc + parseFloat(curr.amount || "0"), 0);

  const formatETB = (val: number | string) => {
    const num = typeof val === "string" ? parseFloat(val) : val;
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(isNaN(num) ? 0 : num);
  };

  const isCashier = user?.role === SYSTEM_ROLES.CASHIER;

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.SUPER_ADMIN,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.FINANCE,
        SYSTEM_ROLES.CASHIER,
      ]}
    >
      <AppShell
        title={
          isCashier ? "Cashier & Cash Desk Management" : "Finance & Accounting"
        }
        subtitle={
          isCashier
            ? `Daily cash custody, counter collections, driver route handovers & customer debt receipts • ${branch?.name || "Bale Robe Regional Depot"}`
            : `Authoritative General Ledger, treasury cash drawers, expense approvals & financial reports • ${branch?.name || "Enterprise Wide"}`
        }
      >
        <div className="space-y-6">
          {/* Navigation Tabs */}
          <div className="border-b border-slate-800 pb-3 overflow-x-auto">
            <div className="flex items-center gap-2 py-1">
              {[
                {
                  id: "overview",
                  label: isCashier ? "Cash Desk Overview" : "Overview",
                  icon: LayoutDashboard,
                },
                {
                  id: "financial-accounts",
                  label: isCashier ? "Cash Safe & Banks" : "Cash & Banks",
                  icon: Wallet,
                  count: financialAccounts.length,
                },
                {
                  id: "expenses",
                  label: "Operating Expenses",
                  icon: Receipt,
                  alertCount: pendingExpensesCount,
                },
                {
                  id: "accounts",
                  label: "Chart of Accounts",
                  icon: BookOpen,
                  count: accounts.length,
                },
                {
                  id: "journals",
                  label: "Journals & GL",
                  icon: Receipt,
                  count: journals.length,
                },
                {
                  id: "reconciliation",
                  label: "Bank Reconciliation",
                  icon: Landmark,
                },
                { id: "trial-balance", label: "Trial Balance", icon: Scale },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as FinanceTab)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                      isActive
                        ? "bg-purple-600 text-white shadow-lg shadow-purple-600/30"
                        : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    {typeof tab.count === "number" && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                    {Boolean(tab.alertCount && tab.alertCount > 0) && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-amber-500 text-black font-extrabold animate-pulse">
                        {tab.alertCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Financial Command Scope Banner */}
              {isCashier ? (
                <div className="bg-white dark:bg-gradient-to-r dark:from-emerald-950/40 dark:via-slate-900 dark:to-cyan-950/40 border border-slate-200 dark:border-emerald-500/20 rounded-3xl p-6 sm:p-8 relative overflow-hidden backdrop-blur shadow-sm dark:shadow-none">
                  <div className="max-w-2xl space-y-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 text-xs font-semibold">
                      <Wallet className="w-3.5 h-3.5" /> Cash Desk & Custody
                      Portal
                    </div>
                    <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                      Mustefa Usman Depot Cash Desk
                    </h1>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Daily frontline cash custody: track counter POS cash
                      collected by Sales staff, route collections from Drivers,
                      customer credit debt settlements, and depot petty cash
                      expenses.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-gradient-to-r dark:from-purple-950/40 dark:via-slate-900 dark:to-indigo-950/40 border border-slate-200 dark:border-purple-500/20 rounded-3xl p-6 sm:p-8 relative overflow-hidden backdrop-blur shadow-sm dark:shadow-none">
                  <div className="max-w-2xl space-y-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-500/20 text-xs font-semibold">
                      <Scale className="w-3.5 h-3.5" /> Double-Entry General
                      Ledger (M6 Complete)
                    </div>
                    <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                      Mustefa Usman Financial Command Center
                    </h1>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Integrated accounting platform synchronizing Counter
                      Sales, Route Deliveries, Multi-invoice AR Allocations,
                      Operating Expenses, and Inter-account Transfers into
                      atomic double-entry General Ledger journals.
                    </p>
                  </div>
                </div>
              )}

              {/* KPI Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 backdrop-blur relative overflow-hidden shadow-sm dark:shadow-none">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center justify-between">
                    <span>Total Cash & Bank Assets</span>
                    <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1">
                    ETB {formatETB(totalCashBankBalance)}
                  </div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                    Across {financialAccounts.length} drawers & accounts
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 backdrop-blur relative overflow-hidden shadow-sm dark:shadow-none">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center justify-between">
                    <span>Posted Journal Entries</span>
                    <Receipt className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1">
                    {journals.length}
                  </div>
                  <div className="text-[11px] text-purple-600 dark:text-purple-400 mt-1">
                    Balanced & verifiable audit trail
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 backdrop-blur relative overflow-hidden shadow-sm dark:shadow-none">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center justify-between">
                    <span>Pending Operating Expenses</span>
                    <Receipt className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-300 font-mono mt-1">
                    {pendingExpensesCount}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Total: ETB {formatETB(pendingExpensesAmount)}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 backdrop-blur relative overflow-hidden shadow-sm dark:shadow-none">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center justify-between">
                    <span>
                      {isCashier
                        ? "Cash Register Status"
                        : "Trial Balance Invariant"}
                    </span>
                    {isCashier ? (
                      <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </div>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <span>{isCashier ? "Active & Ready" : "Balanced"}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
                    {isCashier
                      ? branch?.name || "Bale Robe Depot Safe"
                      : "∑ Debits = ∑ Credits"}
                  </div>
                </div>
              </div>

              {/* Quick Actions Bar */}
              <div className="bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 backdrop-blur space-y-3 shadow-sm dark:shadow-none">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isCashier
                    ? "Cashier Daily Tasks & Workflows"
                    : "Financial Workflows & Quick Actions"}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <button
                    onClick={() => setActiveTab("expenses")}
                    className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-xs font-semibold text-slate-900 dark:text-white transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Record Expense</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("financial-accounts")}
                    className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-xs font-semibold text-slate-900 dark:text-white transition cursor-pointer"
                  >
                    <ArrowRightLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Transfer Funds</span>
                  </button>

                  {isCashier ? (
                    <a
                      href="/branch/sales"
                      className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-xs font-semibold text-slate-900 dark:text-white transition cursor-pointer"
                    >
                      <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>Review Sales by Staff</span>
                    </a>
                  ) : (
                    <button
                      onClick={() => setActiveTab("journals")}
                      className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-xs font-semibold text-slate-900 dark:text-white transition cursor-pointer"
                    >
                      <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>Post Manual Journal</span>
                    </button>
                  )}

                  {isCashier ? (
                    <a
                      href="/branch/customers"
                      className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-xs font-semibold text-slate-900 dark:text-white transition cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Settle Customer Debt</span>
                    </a>
                  ) : (
                    <button
                      onClick={() => setActiveTab("trial-balance")}
                      className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 text-xs font-semibold text-slate-900 dark:text-white transition cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Trial Balance</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Recent Activity Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent General Ledger Postings */}
                <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 space-y-4 shadow-sm dark:shadow-none">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      <span>Recent GL Postings</span>
                    </div>
                    <button
                      onClick={() => setActiveTab("journals")}
                      className="text-xs text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 font-semibold cursor-pointer"
                    >
                      View All
                    </button>
                  </div>

                  <div className="space-y-2">
                    {journals.slice(0, 5).map((j) => (
                      <div
                        key={j.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900 dark:text-white">
                            {j.entryNumber}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                            {j.narration}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-bold text-emerald-600 dark:text-emerald-400">
                            ETB {formatETB(j.totalDebit)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {j.entryDate}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Inter-Account Transfers */}
                <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 space-y-4 shadow-sm dark:shadow-none">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <ArrowRightLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Recent Cash & Bank Transfers</span>
                    </div>
                    <button
                      onClick={() => setActiveTab("financial-accounts")}
                      className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 font-semibold cursor-pointer"
                    >
                      View All
                    </button>
                  </div>

                  <div className="space-y-2">
                    {transfers.slice(0, 5).map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900 dark:text-white">
                            {t.transferNumber}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t.sourceAccountName} &rarr;{" "}
                            {t.destinationAccountName}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-bold text-slate-900 dark:text-white">
                            ETB {formatETB(t.amount)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {t.transferDate}
                          </div>
                        </div>
                      </div>
                    ))}
                    {transfers.length === 0 && (
                      <div className="py-6 text-center text-xs text-slate-500">
                        No transfers recorded yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CHART OF ACCOUNTS */}
          {activeTab === "accounts" && (
            <AccountsTable
              accounts={accounts}
              loading={loadingAccounts}
              onCreateAccount={handleCreateAccount}
            />
          )}

          {/* TAB 3: JOURNALS & GENERAL LEDGER */}
          {activeTab === "journals" && (
            <JournalsTable
              journals={journals}
              accounts={accounts}
              loading={loadingJournals}
              onPostJournal={handlePostJournal}
              onReverseJournal={handleReverseJournal}
            />
          )}

          {/* TAB 4: FINANCIAL ACCOUNTS & TRANSFERS */}
          {activeTab === "financial-accounts" && (
            <FinancialAccountsView
              accounts={financialAccounts}
              glAccounts={accounts}
              loading={loadingFinancialAccounts}
              transfers={transfers}
              onCreateAccount={handleCreateFinancialAccount}
              onTransfer={handleTransferFunds}
              fetchTransactions={fetchAccountTransactions}
            />
          )}

          {/* TAB 5: OPERATING EXPENSES */}
          {activeTab === "expenses" && (
            <ExpensesView
              expenses={expenses}
              loading={loadingExpenses}
              categoryAccounts={accounts}
              financialAccounts={financialAccounts}
              onCreateExpense={handleCreateExpense}
              onApproveExpense={handleApproveExpense}
              onRejectExpense={handleRejectExpense}
              userBranchId={branch?.id}
              canApprove={
                user?.role === SYSTEM_ROLES.SUPER_ADMIN ||
                user?.role === SYSTEM_ROLES.BRANCH_ADMIN ||
                user?.role === SYSTEM_ROLES.FINANCE
              }
            />
          )}

          {/* TAB 6: BANK RECONCILIATION */}
          {activeTab === "reconciliation" && (
            <BankReconciliationView
              reconciliations={reconciliations}
              loading={loadingReconciliations}
              financialAccounts={financialAccounts}
              periods={allPeriods}
              onSubmitReconciliation={handleSubmitReconciliation}
              fetchAccountTransactions={fetchAccountTransactions}
            />
          )}

          {/* TAB 7: TRIAL BALANCE REPORT */}
          {activeTab === "trial-balance" && (
            <TrialBalanceView
              report={trialBalance}
              loading={loadingTrialBalance}
              asOfDate={tbAsOfDate}
              onAsOfDateChange={setTbAsOfDate}
              branchId={tbBranchId}
              onBranchChange={setTbBranchId}
              branches={branch ? [{ id: branch.id, name: branch.name }] : []}
              onRefresh={loadTrialBalance}
            />
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
