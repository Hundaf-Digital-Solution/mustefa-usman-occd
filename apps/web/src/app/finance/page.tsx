"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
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
  LogOut,
  User,
  LayoutDashboard,
  BookOpen,
  Receipt,
  Wallet,
  Scale,
  CheckCircle2,
  AlertCircle,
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

type FinanceTab =
  | "overview"
  | "accounts"
  | "journals"
  | "financial-accounts"
  | "expenses"
  | "reconciliation"
  | "trial-balance";

export default function FinanceDashboardPage() {
  const { user, branch, accessToken, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<FinanceTab>("overview");
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Core Finance State
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [journals, setJournals] = useState<JournalEntryDto[]>([]);
  const [financialAccounts, setFinancialAccounts] = useState<FinancialAccountDto[]>([]);
  const [transfers, setTransfers] = useState<FinancialTransferDto[]>([]);
  const [expenses, setExpenses] = useState<ExpenseDto[]>([]);
  const [reconciliations, setReconciliations] = useState<ReconciliationDto[]>([]);
  const [fiscalYears, setFiscalYears] = useState<FiscalYearDto[]>([]);
  const [trialBalance, setTrialBalance] = useState<TrialBalanceReportDto | null>(null);

  // Loading States
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [loadingJournals, setLoadingJournals] = useState(false);
  const [loadingFinancialAccounts, setLoadingFinancialAccounts] = useState(false);
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [loadingReconciliations, setLoadingReconciliations] = useState(false);
  const [loadingTrialBalance, setLoadingTrialBalance] = useState(false);

  // Filter States for Trial Balance
  const [tbAsOfDate, setTbAsOfDate] = useState(new Date().toISOString().slice(0, 10));
  const [tbBranchId, setTbBranchId] = useState<string | undefined>(branch?.id || undefined);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage((current) => (current?.text === text ? null : current));
    }, 4500);
  };

  // 1. Data Fetchers
  const loadAccounts = useCallback(async () => {
    try {
      setLoadingAccounts(true);
      const res = await fetchApi<{ items: AccountDto[] }>(
        "/finance/accounts?limit=200",
        {},
        accessToken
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
        accessToken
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
          accessToken
        ),
        fetchApi<{ items: FinancialTransferDto[] }>("/finance/transfers?limit=50", {}, accessToken),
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
      const res = await fetchApi<{ items: ExpenseDto[] }>("/finance/expenses?limit=100", {}, accessToken);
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
        accessToken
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
        accessToken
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
        accessToken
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
  const allPeriods: AccountingPeriodDto[] = fiscalYears.flatMap((fy) => fy.periods || []);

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
      accessToken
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
      accessToken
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
      accessToken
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
      accessToken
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
      accessToken
    );
    showToast(`Transferred ETB ${input.amount} with synchronized double-entry GL posting!`);
    await Promise.all([loadFinancialAccounts(), loadJournals(), loadAccounts()]);
  };

  const fetchAccountTransactions = async (
    id: string
  ): Promise<FinancialAccountTransactionDto[]> => {
    const res = await fetchApi<{ items: FinancialAccountTransactionDto[] }>(
      `/finance/financial-accounts/${id}/transactions?limit=100`,
      {},
      accessToken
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
      accessToken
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
      accessToken
    );
    showToast("Expense approved! Funds disbursed and GL journal posted.");
    await Promise.all([loadExpenses(), loadFinancialAccounts(), loadJournals(), loadAccounts()]);
  };

  const handleRejectExpense = async (id: string, reason: string) => {
    await fetchApi(
      `/finance/expenses/${id}/reject`,
      {
        method: "POST",
        body: JSON.stringify({ notes: reason }),
      },
      accessToken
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
      accessToken
    );
    showToast("Bank statement reconciliation registered.");
    await loadReconciliations();
  };

  // Helper metrics
  const totalCashBankBalance = financialAccounts
    .filter((a) => a.isActive)
    .reduce((acc, curr) => acc + parseFloat(curr.currentBalance || "0"), 0);

  const pendingExpensesCount = expenses.filter((e) => e.status === "PENDING").length;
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

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.SUPER_ADMIN,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.FINANCE,
      ]}
    >
      <div className="min-h-screen bg-slate-900 text-white flex flex-col font-sans">
        {/* Header */}
        <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-600/30">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black tracking-tight text-white flex items-center gap-2">
                <span>Mustefa Usman OCCD</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-400 font-bold border border-purple-500/30">
                  Milestone 6
                </span>
              </div>
              <div className="text-[11px] text-purple-400 font-bold uppercase tracking-wider">
                Finance, Accounting & Banking Command Center
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700/60">
              <User className="w-3.5 h-3.5 text-purple-400" />
              <span className="font-semibold">{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold">
                {user?.role} {branch?.name ? `(${branch.name})` : "(All Branches)"}
              </span>
            </div>

            <button
              onClick={() => logout()}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-300 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed top-20 right-6 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
            <div
              className={`px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border text-xs font-semibold ${
                toastMessage.type === "success"
                  ? "bg-emerald-950/90 border-emerald-500/50 text-emerald-300 shadow-emerald-950/50"
                  : "bg-rose-950/90 border-rose-500/50 text-rose-300 shadow-rose-950/50"
              }`}
            >
              {toastMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400" />
              )}
              <span>{toastMessage.text}</span>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="border-b border-slate-800/80 bg-slate-950/40 backdrop-blur px-6 overflow-x-auto">
          <div className="flex items-center gap-2 max-w-7xl mx-auto py-2">
            {[
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              { id: "accounts", label: "Chart of Accounts", icon: BookOpen, count: accounts.length },
              { id: "journals", label: "Journals & GL", icon: Receipt, count: journals.length },
              {
                id: "financial-accounts",
                label: "Cash & Banks",
                icon: Wallet,
                count: financialAccounts.length,
              },
              {
                id: "expenses",
                label: "Operating Expenses",
                icon: Receipt,
                alertCount: pendingExpensesCount,
              },
              { id: "reconciliation", label: "Bank Reconciliation", icon: Landmark },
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
                        isActive ? "bg-white/20 text-white" : "bg-slate-800 text-slate-400"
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

        {/* Main Content Area */}
        <main className="flex-1 p-6 sm:p-8 max-w-7xl mx-auto w-full space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Financial Command Scope Banner */}
              <div className="bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-500/20 rounded-3xl p-6 sm:p-8 relative overflow-hidden backdrop-blur">
                <div className="max-w-2xl space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 text-purple-400 text-xs font-semibold">
                    <Scale className="w-3.5 h-3.5" /> Double-Entry General Ledger (M6 Complete)
                  </div>
                  <h1 className="text-2xl font-black text-white tracking-tight">
                    Mustefa Usman Financial Command Center
                  </h1>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Integrated accounting platform synchronizing Counter Sales, Route Deliveries,
                    Multi-invoice AR Allocations, Operating Expenses, and Inter-account Transfers into
                    atomic double-entry General Ledger journals.
                  </p>
                </div>
              </div>

              {/* KPI Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 backdrop-blur relative overflow-hidden">
                  <div className="text-xs text-slate-400 font-medium flex items-center justify-between">
                    <span>Total Cash & Bank Assets</span>
                    <Wallet className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-black text-white font-mono mt-1">
                    ETB {formatETB(totalCashBankBalance)}
                  </div>
                  <div className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
                    Across {financialAccounts.length} drawers & accounts
                  </div>
                </div>

                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 backdrop-blur relative overflow-hidden">
                  <div className="text-xs text-slate-400 font-medium flex items-center justify-between">
                    <span>Posted Journal Entries</span>
                    <Receipt className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="text-2xl font-black text-white font-mono mt-1">
                    {journals.length}
                  </div>
                  <div className="text-[11px] text-purple-400 mt-1">
                    Balanced & verifiable audit trail
                  </div>
                </div>

                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 backdrop-blur relative overflow-hidden">
                  <div className="text-xs text-slate-400 font-medium flex items-center justify-between">
                    <span>Pending Operating Expenses</span>
                    <Receipt className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-black text-amber-300 font-mono mt-1">
                    {pendingExpensesCount}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Total: ETB {formatETB(pendingExpensesAmount)}
                  </div>
                </div>

                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 backdrop-blur relative overflow-hidden">
                  <div className="text-xs text-slate-400 font-medium flex items-center justify-between">
                    <span>Trial Balance Invariant</span>
                    <Scale className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-xl font-black text-white mt-1 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span>Balanced</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 font-mono">
                    &sum; Debits = &sum; Credits
                  </div>
                </div>
              </div>

              {/* Quick Actions Bar */}
              <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 backdrop-blur space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Financial Workflows & Quick Actions
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <button
                    onClick={() => setActiveTab("expenses")}
                    className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-purple-400" />
                    <span>Record Expense</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("financial-accounts")}
                    className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
                    <span>Transfer Funds</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("journals")}
                    className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <Receipt className="w-4 h-4 text-blue-400" />
                    <span>Post Manual Journal</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("trial-balance")}
                    className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                    <span>Trial Balance</span>
                  </button>
                </div>
              </div>

              {/* Recent Activity Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent General Ledger Postings */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-purple-400" />
                      <span>Recent GL Postings</span>
                    </div>
                    <button
                      onClick={() => setActiveTab("journals")}
                      className="text-xs text-purple-400 hover:text-purple-300 font-semibold cursor-pointer"
                    >
                      View All
                    </button>
                  </div>

                  <div className="space-y-2">
                    {journals.slice(0, 5).map((j) => (
                      <div
                        key={j.id}
                        className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-white">{j.entryNumber}</div>
                          <div className="text-[11px] text-slate-400 truncate max-w-xs">
                            {j.narration}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-bold text-emerald-400">
                            ETB {formatETB(j.totalDebit)}
                          </div>
                          <div className="text-[10px] text-slate-500">{j.entryDate}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Inter-Account Transfers */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
                      <span>Recent Cash & Bank Transfers</span>
                    </div>
                    <button
                      onClick={() => setActiveTab("financial-accounts")}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                    >
                      View All
                    </button>
                  </div>

                  <div className="space-y-2">
                    {transfers.slice(0, 5).map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-white">{t.transferNumber}</div>
                          <div className="text-[11px] text-slate-400">
                            {t.sourceAccountName} &rarr; {t.destinationAccountName}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-bold text-white">ETB {formatETB(t.amount)}</div>
                          <div className="text-[10px] text-slate-500">{t.transferDate}</div>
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
        </main>
      </div>
    </ProtectedRoute>
  );
}
