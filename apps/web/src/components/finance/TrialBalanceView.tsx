"use client";

import React, { useState } from "react";
import {
  Scale,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  Calendar,
  Building,
  Search,
} from "lucide-react";
import {
  type TrialBalanceReportDto,
  type AccountCategory,
} from "@occd/contracts";

interface TrialBalanceViewProps {
  report: TrialBalanceReportDto | null;
  loading: boolean;
  asOfDate: string;
  onAsOfDateChange: (date: string) => void;
  branchId?: string;
  onBranchChange: (branchId?: string) => void;
  branches: Array<{ id: string; name: string }>;
  onRefresh: () => void;
}

export function TrialBalanceView({
  report,
  loading,
  asOfDate,
  onAsOfDateChange,
  branchId,
  onBranchChange,
  branches,
  onRefresh,
}: TrialBalanceViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const formatETB = (amount: string | number) => {
    const val = typeof amount === "string" ? parseFloat(amount) : amount;
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(isNaN(val) ? 0 : val);
  };

  const getCategoryBadgeClass = (category: AccountCategory) => {
    switch (category) {
      case "ASSET":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "LIABILITY":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "EQUITY":
        return "bg-blue-500/10 text-blue-400 border-blue-500/20";
      case "REVENUE":
        return "bg-purple-500/10 text-purple-400 border-purple-500/20";
      case "EXPENSE":
        return "bg-rose-500/10 text-rose-400 border-rose-500/20";
      default:
        return "bg-slate-500/10 text-slate-400 border-slate-500/20";
    }
  };

  const filteredRows = (report?.rows || []).filter((row) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      row.accountCode.toLowerCase().includes(term) ||
      row.accountName.toLowerCase().includes(term);
    const matchesCategory =
      categoryFilter === "ALL" || row.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const exportCSV = () => {
    if (!report || !report.rows.length) return;
    const headers = [
      "Account Code",
      "Account Name",
      "Category",
      "Debit",
      "Credit",
      "Net Balance",
    ];
    const lines = report.rows.map((r) => [
      `"${r.accountCode}"`,
      `"${r.accountName.replace(/"/g, '""')}"`,
      `"${r.category}"`,
      r.debit,
      r.credit,
      r.balance,
    ]);

    lines.push([
      "",
      '"TOTAL"',
      "",
      report.totalDebit,
      report.totalCredit,
      "0.00",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...lines.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Trial_Balance_${branchId || "All_Branches"}_${asOfDate}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalDebitNum = report ? parseFloat(report.totalDebit) : 0;
  const totalCreditNum = report ? parseFloat(report.totalCredit) : 0;
  const variance = Math.abs(totalDebitNum - totalCreditNum);
  const isBalanced = report ? report.isBalanced && variance < 0.001 : true;

  return (
    <div className="space-y-6">
      {/* Filters & Actions Bar */}
      <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 backdrop-blur">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* As Of Date Picker */}
            <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-700/80 px-3 py-1.5 rounded-xl text-xs">
              <Calendar className="w-4 h-4 text-purple-400" />
              <span className="text-slate-400 font-medium">As of:</span>
              <input
                type="date"
                value={asOfDate}
                onChange={(e) => onAsOfDateChange(e.target.value)}
                className="bg-transparent text-white font-mono text-xs focus:outline-none cursor-pointer"
              />
            </div>

            {/* Branch Selector */}
            <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-700/80 px-3 py-1.5 rounded-xl text-xs">
              <Building className="w-4 h-4 text-purple-400" />
              <span className="text-slate-400 font-medium">Scope:</span>
              <select
                value={branchId || ""}
                onChange={(e) => onBranchChange(e.target.value || undefined)}
                className="bg-transparent text-white text-xs focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-slate-900 text-white">
                  Consolidated (All Branches)
                </option>
                {branches.map((b) => (
                  <option
                    key={b.id}
                    value={b.id}
                    className="bg-slate-900 text-white"
                  >
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onRefresh}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>

            <button
              onClick={exportCSV}
              disabled={!report || report.rows.length === 0}
              className="flex items-center gap-2 px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-purple-600/20 transition disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Balance Invariant Status & Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Status Card */}
        <div
          className={`p-5 rounded-2xl border backdrop-blur flex flex-col justify-between ${
            isBalanced
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              : "bg-rose-500/10 border-rose-500/30 text-rose-400"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">
              GL Ledger Invariant
            </span>
            <Scale className="w-4 h-4" />
          </div>
          <div className="my-2">
            <div className="text-lg font-black flex items-center gap-2">
              {isBalanced ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span>Balanced</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5 text-rose-400" />
                  <span>Out of Balance</span>
                </>
              )}
            </div>
            <div className="text-[11px] mt-1 text-slate-300">
              {isBalanced
                ? "Total Debits equal Total Credits (Zero discrepancy)"
                : `Variance detected: ETB ${formatETB(variance)}`}
            </div>
          </div>
          <div className="text-[10px] font-mono opacity-80">
            {report?.branchName
              ? `Branch: ${report.branchName}`
              : "Consolidated Ledger"}
          </div>
        </div>

        {/* Total Debits */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden backdrop-blur">
          <div className="text-xs text-slate-400 font-medium">Total Debits</div>
          <div className="text-2xl font-black text-white font-mono mt-1">
            ETB {report ? formatETB(report.totalDebit) : "0.00"}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Sum of all debit postings as of {asOfDate}
          </div>
        </div>

        {/* Total Credits */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden backdrop-blur">
          <div className="text-xs text-slate-400 font-medium">
            Total Credits
          </div>
          <div className="text-2xl font-black text-white font-mono mt-1">
            ETB {report ? formatETB(report.totalCredit) : "0.00"}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Sum of all credit postings as of {asOfDate}
          </div>
        </div>

        {/* Total Accounts */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden backdrop-blur">
          <div className="text-xs text-slate-400 font-medium">
            Active Accounts with Activity
          </div>
          <div className="text-2xl font-black text-purple-400 mt-1">
            {report ? report.rows.length : 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            From verified General Ledger entries
          </div>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search account code or name in trial balance..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-900/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              "ALL",
              "ASSET",
              "LIABILITY",
              "EQUITY",
              "REVENUE",
              "EXPENSE",
            ] as const
          ).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                categoryFilter === cat
                  ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                  : "bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Trial Balance Table */}
      <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase tracking-wider font-semibold">
                <th className="py-3 px-4 w-28">Account Code</th>
                <th className="py-3 px-4">Account Title</th>
                <th className="py-3 px-4 text-center w-28">Category</th>
                <th className="py-3 px-4 text-right w-36">Debit (ETB)</th>
                <th className="py-3 px-4 text-right w-36">Credit (ETB)</th>
                <th className="py-3 px-4 text-right w-36">Net Balance (ETB)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-slate-300 font-mono">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-slate-500 font-sans"
                  >
                    <div className="inline-flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                      Computing General Ledger Trial Balance...
                    </div>
                  </td>
                </tr>
              ) : !report || filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-slate-500 font-sans"
                  >
                    No account balances found for the selected period and branch
                    scope.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.accountId}
                    className="hover:bg-slate-800/40 transition"
                  >
                    <td className="py-3 px-4 font-bold text-purple-400">
                      {row.accountCode}
                    </td>
                    <td className="py-3 px-4 font-sans font-medium text-white">
                      {row.accountName}
                    </td>
                    <td className="py-3 px-4 text-center font-sans">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryBadgeClass(
                          row.category,
                        )}`}
                      >
                        {row.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {parseFloat(row.debit) > 0 ? (
                        <span className="text-white font-semibold">
                          {formatETB(row.debit)}
                        </span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {parseFloat(row.credit) > 0 ? (
                        <span className="text-white font-semibold">
                          {formatETB(row.credit)}
                        </span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-white">
                      {formatETB(row.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {report && report.rows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-700 bg-slate-950/80 font-mono font-bold text-white">
                  <td
                    colSpan={3}
                    className="py-4 px-4 font-sans uppercase tracking-wider text-xs"
                  >
                    Grand Totals (Balance Verification)
                  </td>
                  <td className="py-4 px-4 text-right text-emerald-400 text-sm">
                    ETB {formatETB(report.totalDebit)}
                  </td>
                  <td className="py-4 px-4 text-right text-emerald-400 text-sm">
                    ETB {formatETB(report.totalCredit)}
                  </td>
                  <td className="py-4 px-4 text-right text-xs">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-sans ${
                        isBalanced
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                      }`}
                    >
                      {isBalanced ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Balanced
                        </>
                      ) : (
                        `Diff: ${formatETB(variance)}`
                      )}
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
