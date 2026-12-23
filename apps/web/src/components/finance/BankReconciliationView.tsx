"use client";

import React, { useState, useEffect } from "react";
import {
  Landmark,
  CheckCircle2,
  AlertCircle,
  Plus,
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  Scale,
} from "lucide-react";
import {
  type ReconciliationDto,
  type FinancialAccountDto,
  type FinancialAccountTransactionDto,
  type AccountingPeriodDto,
} from "@occd/contracts";

interface BankReconciliationViewProps {
  reconciliations: ReconciliationDto[];
  loading: boolean;
  financialAccounts: FinancialAccountDto[];
  periods: AccountingPeriodDto[];
  onSubmitReconciliation: (input: {
    financialAccountId: string;
    periodId: string;
    statementDate: string;
    statementEndingBalance: string;
    matchedTransactionIds: string[];
  }) => Promise<void>;
  fetchAccountTransactions: (
    accountId: string,
  ) => Promise<FinancialAccountTransactionDto[]>;
}

export function BankReconciliationView({
  reconciliations,
  loading,
  financialAccounts,
  periods,
  onSubmitReconciliation,
  fetchAccountTransactions,
}: BankReconciliationViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedReconciliation, setSelectedReconciliation] =
    useState<ReconciliationDto | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    financialAccountId: "",
    periodId: "",
    statementDate: new Date().toISOString().slice(0, 10),
    statementEndingBalance: "",
  });

  const [transactions, setTransactions] = useState<
    FinancialAccountTransactionDto[]
  >([]);
  const [txLoading, setTxLoading] = useState(false);
  const [selectedTxIds, setSelectedTxIds] = useState<Set<string>>(new Set());

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Only bank accounts and digital wallets are reconciled against external statements
  const reconcilableAccounts = financialAccounts.filter(
    (acc) =>
      acc.accountType === "BANK_ACCOUNT" ||
      acc.accountType === "DIGITAL_WALLET",
  );

  const selectedAccount = financialAccounts.find(
    (acc) => acc.id === formData.financialAccountId,
  );

  // When account changes in modal, load its transactions
  useEffect(() => {
    if (formData.financialAccountId) {
      setTxLoading(true);
      fetchAccountTransactions(formData.financialAccountId)
        .then((txs) => {
          setTransactions(txs);
          // By default, select already unreconciled transactions or clear
          setSelectedTxIds(new Set());
        })
        .catch(() => {
          setTransactions([]);
        })
        .finally(() => {
          setTxLoading(false);
        });
    } else {
      setTransactions([]);
      setSelectedTxIds(new Set());
    }
  }, [formData.financialAccountId, fetchAccountTransactions]);

  const formatETB = (amount: string | number) => {
    const val = typeof amount === "string" ? parseFloat(amount) : amount;
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(isNaN(val) ? 0 : val);
  };

  const handleToggleTx = (id: string) => {
    const next = new Set(selectedTxIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedTxIds(next);
  };

  const handleSelectAllTxs = () => {
    if (selectedTxIds.size === transactions.length) {
      setSelectedTxIds(new Set());
    } else {
      setSelectedTxIds(new Set(transactions.map((t) => t.id)));
    }
  };

  // Difference Calculation
  const statementBalNum = parseFloat(formData.statementEndingBalance || "0");
  const glBalNum = selectedAccount
    ? parseFloat(selectedAccount.currentBalance)
    : 0;
  const computedDifference = statementBalNum - glBalNum;
  const isFormBalanced = Math.abs(computedDifference) < 0.001;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.financialAccountId) {
      setFormError("Please select a financial account to reconcile");
      return;
    }
    if (!formData.periodId) {
      setFormError("Please select an accounting period");
      return;
    }
    if (!formData.statementEndingBalance) {
      setFormError("Please enter the ending balance from the bank statement");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitReconciliation({
        financialAccountId: formData.financialAccountId,
        periodId: formData.periodId,
        statementDate: formData.statementDate,
        statementEndingBalance: parseFloat(
          formData.statementEndingBalance,
        ).toFixed(2),
        matchedTransactionIds: Array.from(selectedTxIds),
      });

      setIsModalOpen(false);
      setFormData({
        financialAccountId: "",
        periodId: "",
        statementDate: new Date().toISOString().slice(0, 10),
        statementEndingBalance: "",
      });
      setSelectedTxIds(new Set());
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : "Failed to submit reconciliation",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const filteredReconciliations = reconciliations.filter((r) => {
    const term = searchTerm.toLowerCase();
    const accName = r.financialAccountName?.toLowerCase() || "";
    const periodName = r.periodName?.toLowerCase() || "";
    return (
      accName.includes(term) ||
      periodName.includes(term) ||
      r.statementDate.includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Banner & Action */}
      <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by account or period..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-900/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>

        <button
          onClick={() => {
            setFormError(null);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-purple-600/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Statement Reconciliation</span>
        </button>
      </div>

      {/* Reconciliations Table */}
      <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Statement Date</th>
                <th className="py-3 px-4">Financial Account</th>
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4 text-right">Statement Balance</th>
                <th className="py-3 px-4 text-right">GL Balance</th>
                <th className="py-3 px-4 text-right">Difference</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                      Loading statement reconciliations...
                    </div>
                  </td>
                </tr>
              ) : filteredReconciliations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No reconciliation records found. Click &quot;New Statement
                    Reconciliation&quot; to verify bank accounts.
                  </td>
                </tr>
              ) : (
                filteredReconciliations.map((rec) => {
                  const isZeroDiff =
                    Math.abs(parseFloat(rec.difference)) < 0.001;
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-800/40 transition cursor-pointer"
                      onClick={() => setSelectedReconciliation(rec)}
                    >
                      <td className="py-3 px-4 font-mono font-medium text-white">
                        {rec.statementDate}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          <Landmark className="w-3.5 h-3.5 text-purple-400" />
                          {rec.financialAccountName || "Bank Account"}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-400">
                        {rec.periodName || "Current Period"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-white">
                        ETB {formatETB(rec.statementEndingBalance)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-300">
                        ETB {formatETB(rec.glEndingBalance)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold ${
                          isZeroDiff ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        ETB {formatETB(rec.difference)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            rec.status === "RECONCILED"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          }`}
                        >
                          {rec.status === "RECONCILED" ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" /> Reconciled
                            </>
                          ) : (
                            <>
                              <AlertCircle className="w-3 h-3" /> In Progress
                            </>
                          )}
                        </span>
                      </td>
                      <td
                        className="py-3 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => setSelectedReconciliation(rec)}
                          className="text-xs text-purple-400 hover:text-purple-300 underline cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Reconciliation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200 my-8 max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-purple-400" />
                <h2 className="text-base font-bold text-white">
                  Bank Statement Reconciliation
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-5 text-xs"
            >
              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Account & Period Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-medium mb-1">
                    Financial Account (Bank / Wallet){" "}
                    <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={formData.financialAccountId}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        financialAccountId: e.target.value,
                      }))
                    }
                    required
                    className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="">-- Select Bank Account --</option>
                    {reconcilableAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.institutionName || acc.accountType})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 font-medium mb-1">
                    Accounting Period <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={formData.periodId}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        periodId: e.target.value,
                      }))
                    }
                    required
                    className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="">-- Select Accounting Period --</option>
                    {periods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.status}) - {p.startDate} to {p.endDate}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Statement Parameters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-medium mb-1">
                    Bank Statement Ending Date{" "}
                    <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.statementDate}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        statementDate: e.target.value,
                      }))
                    }
                    required
                    className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-medium mb-1">
                    Statement Ending Balance (ETB){" "}
                    <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={formData.statementEndingBalance}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        statementEndingBalance: e.target.value,
                      }))
                    }
                    required
                    className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white font-mono font-bold focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {/* Balance Verification Banner */}
              {selectedAccount && formData.statementEndingBalance && (
                <div
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row items-center justify-between gap-3 ${
                    isFormBalanced
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : "bg-amber-500/10 border-amber-500/30 text-amber-400"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Scale className="w-5 h-5 flex-shrink-0" />
                    <div>
                      <div className="font-bold text-white">
                        {isFormBalanced
                          ? "Statement is Reconciled"
                          : "Reconciliation Discrepancy"}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        GL Balance: ETB{" "}
                        {formatETB(selectedAccount.currentBalance)} | Statement
                        Balance: ETB{" "}
                        {formatETB(formData.statementEndingBalance)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      Variance
                    </div>
                    <div className="text-base font-mono font-bold">
                      ETB {formatETB(computedDifference)}
                    </div>
                  </div>
                </div>
              )}

              {/* Transaction Matching Checklist */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-slate-400 font-semibold">
                    Matching Ledger Transactions ({selectedTxIds.size} of{" "}
                    {transactions.length} selected)
                  </div>
                  {transactions.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSelectAllTxs}
                      className="text-xs text-purple-400 hover:text-purple-300 underline cursor-pointer"
                    >
                      {selectedTxIds.size === transactions.length
                        ? "Deselect All"
                        : "Select All"}
                    </button>
                  )}
                </div>

                <div className="border border-slate-800 rounded-xl bg-slate-950/60 max-h-56 overflow-y-auto divide-y divide-slate-800/40">
                  {txLoading ? (
                    <div className="py-8 text-center text-slate-500">
                      Loading account transactions...
                    </div>
                  ) : !formData.financialAccountId ? (
                    <div className="py-8 text-center text-slate-500">
                      Select a bank account above to review transaction
                      postings.
                    </div>
                  ) : transactions.length === 0 ? (
                    <div className="py-8 text-center text-slate-500">
                      No transactions recorded for this account yet.
                    </div>
                  ) : (
                    transactions.map((tx) => {
                      const isSelected = selectedTxIds.has(tx.id);
                      const isInflow =
                        tx.transactionType === "DEPOSIT" ||
                        tx.transactionType === "TRANSFER_IN";
                      return (
                        <div
                          key={tx.id}
                          onClick={() => handleToggleTx(tx.id)}
                          className={`flex items-center justify-between p-3 cursor-pointer transition ${
                            isSelected
                              ? "bg-purple-950/30"
                              : "hover:bg-slate-900"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleTx(tx.id)}
                              className="rounded border-slate-700 bg-slate-900 text-purple-600 focus:ring-purple-500"
                            />
                            <div>
                              <div className="font-mono text-white flex items-center gap-1.5">
                                {isInflow ? (
                                  <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
                                )}
                                <span>{tx.sourceReference}</span>
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {new Date(tx.createdAt).toLocaleDateString()}{" "}
                                &bull; Type: {tx.transactionType}
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-mono">
                            <div
                              className={`font-bold ${
                                isInflow ? "text-emerald-400" : "text-rose-400"
                              }`}
                            >
                              ETB {formatETB(tx.amount)}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Bal: {formatETB(tx.runningBalance)}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-purple-600/20 transition disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Submit Statement Reconciliation</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Detail Modal */}
      {selectedReconciliation && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-purple-400" />
                <span>Reconciliation Record</span>
              </h2>
              <button
                onClick={() => setSelectedReconciliation(null)}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-slate-400">
                  <span>Statement Ending Date:</span>
                  <span className="font-mono text-white font-medium">
                    {selectedReconciliation.statementDate}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>Statement Ending Balance:</span>
                  <span className="font-mono text-white font-bold">
                    ETB{" "}
                    {formatETB(selectedReconciliation.statementEndingBalance)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>General Ledger Balance:</span>
                  <span className="font-mono text-slate-300 font-bold">
                    ETB {formatETB(selectedReconciliation.glEndingBalance)}
                  </span>
                </div>
                <div className="border-t border-slate-800 pt-2 flex justify-between items-center">
                  <span className="font-bold text-white">Net Discrepancy:</span>
                  <span
                    className={`font-mono font-bold ${
                      Math.abs(parseFloat(selectedReconciliation.difference)) <
                      0.001
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    ETB {formatETB(selectedReconciliation.difference)}
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-slate-400">
                <div>
                  Status:{" "}
                  <span className="font-bold text-white">
                    {selectedReconciliation.status}
                  </span>
                </div>
                {selectedReconciliation.completedAt && (
                  <div>
                    Reconciled At:{" "}
                    <span className="text-white">
                      {new Date(
                        selectedReconciliation.completedAt,
                      ).toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedReconciliation(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
