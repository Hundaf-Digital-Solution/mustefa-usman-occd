"use client";

import React, { useState } from "react";
import {
  Plus,
  ArrowRightLeft,
  Landmark,
  Wallet,
  Building2,
  History,
  X,
} from "lucide-react";
import {
  type FinancialAccountDto,
  type AccountDto,
  type FinancialTransferDto,
  type FinancialAccountTransactionDto,
} from "@occd/contracts";

interface FinancialAccountsViewProps {
  accounts: FinancialAccountDto[];
  glAccounts: AccountDto[];
  loading: boolean;
  transfers: FinancialTransferDto[];
  onCreateAccount: (input: {
    name: string;
    accountType: "CASH_DRAWER" | "BANK_ACCOUNT" | "DIGITAL_WALLET";
    glAccountId: string;
    institutionName?: string;
    accountIdentifier?: string;
  }) => Promise<void>;
  onTransfer: (input: {
    sourceAccountId: string;
    destinationAccountId: string;
    amount: string;
    transferDate: string;
    referenceNumber?: string;
    narration?: string;
  }) => Promise<void>;
  fetchTransactions: (id: string) => Promise<FinancialAccountTransactionDto[]>;
}

export function FinancialAccountsView({
  accounts,
  glAccounts,
  loading,
  transfers,
  onCreateAccount,
  onTransfer,
  fetchTransactions,
}: FinancialAccountsViewProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [selectedAccountTxs, setSelectedAccountTxs] = useState<{
    account: FinancialAccountDto;
    txs: FinancialAccountTransactionDto[];
  } | null>(null);

  const [createForm, setCreateForm] = useState({
    name: "",
    accountType: "BANK_ACCOUNT" as
      "CASH_DRAWER" | "BANK_ACCOUNT" | "DIGITAL_WALLET",
    glAccountId: "",
    institutionName: "",
    accountIdentifier: "",
  });

  const [transferForm, setTransferForm] = useState({
    sourceAccountId: "",
    destinationAccountId: "",
    amount: "",
    transferDate: new Date().toISOString().slice(0, 10),
    referenceNumber: "",
    narration: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateAccount(createForm);
      setIsCreateOpen(false);
      setCreateForm({
        name: "",
        accountType: "BANK_ACCOUNT",
        glAccountId: "",
        institutionName: "",
        accountIdentifier: "",
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create financial account.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (transferForm.sourceAccountId === transferForm.destinationAccountId) {
      setError("Source and destination accounts must be different.");
      return;
    }
    setSubmitting(true);
    try {
      await onTransfer({
        ...transferForm,
        amount: parseFloat(transferForm.amount).toFixed(2),
      });
      setIsTransferOpen(false);
      setTransferForm({
        sourceAccountId: "",
        destinationAccountId: "",
        amount: "",
        transferDate: new Date().toISOString().slice(0, 10),
        referenceNumber: "",
        narration: "",
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Transfer failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewTransactions = async (acc: FinancialAccountDto) => {
    try {
      const txs = await fetchTransactions(acc.id);
      setSelectedAccountTxs({ account: acc, txs });
    } catch (err) {
      console.error(err);
    }
  };

  const getAccountIcon = (type: string) => {
    switch (type) {
      case "CASH_DRAWER":
        return <Wallet className="w-5 h-5 text-amber-400" />;
      case "BANK_ACCOUNT":
        return <Landmark className="w-5 h-5 text-blue-400" />;
      case "DIGITAL_WALLET":
        return <Building2 className="w-5 h-5 text-emerald-400" />;
      default:
        return <Wallet className="w-5 h-5 text-purple-400" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            Cash, Banks & Digital Wallets
          </h2>
          <p className="text-xs text-slate-400">
            Manage payment providers and inter-account funds transfers
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsTransferOpen(true)}
            className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition border border-slate-700"
          >
            <ArrowRightLeft className="w-4 h-4 text-purple-400" />
            <span>Transfer Funds</span>
          </button>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-purple-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>New Financial Account</span>
          </button>
        </div>
      </div>

      {/* Account Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-8 text-center text-xs text-slate-500">
            Loading Financial Accounts...
          </div>
        ) : accounts.length === 0 ? (
          <div className="col-span-full py-8 text-center text-xs text-slate-500">
            No financial accounts created yet.
          </div>
        ) : (
          accounts.map((acc) => (
            <div
              key={acc.id}
              className="bg-slate-900/80 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg space-y-3 transition flex flex-col justify-between"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/50">
                    {getAccountIcon(acc.accountType)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">
                      {acc.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {acc.institutionName || acc.accountType.replace("_", " ")}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleViewTransactions(acc)}
                  title="Transaction History"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  <History className="w-4 h-4" />
                </button>
              </div>

              <div className="pt-2 border-t border-slate-800/60">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                  Current Balance
                </div>
                <div className="text-xl font-black font-mono text-emerald-400 tracking-tight">
                  ETB {acc.currentBalance}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  {acc.accountIdentifier
                    ? `A/C: ${acc.accountIdentifier}`
                    : "Internal Safe"}
                </span>
                <span className="font-mono text-purple-400 text-[10px]">
                  GL: {acc.glAccountName}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Recent Transfers List */}
      <div className="space-y-3 pt-4">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
          Recent Transfers
        </h3>
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/70 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
              <tr>
                <th className="px-5 py-3">Transfer #</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">From</th>
                <th className="px-5 py-3">To</th>
                <th className="px-5 py-3 text-right">Amount (ETB)</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {transfers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-6 text-center text-slate-500"
                  >
                    No transfers executed yet.
                  </td>
                </tr>
              ) : (
                transfers.slice(0, 5).map((trf) => (
                  <tr key={trf.id} className="hover:bg-slate-800/30">
                    <td className="px-5 py-3 font-mono font-bold text-purple-400">
                      {trf.transferNumber}
                    </td>
                    <td className="px-5 py-3 text-slate-400">
                      {trf.transferDate}
                    </td>
                    <td className="px-5 py-3 text-slate-200">
                      {trf.sourceAccountName}
                    </td>
                    <td className="px-5 py-3 text-slate-200">
                      {trf.destinationAccountName}
                    </td>
                    <td className="px-5 py-3 font-mono text-right font-semibold text-emerald-400">
                      {trf.amount}
                    </td>
                    <td className="px-5 py-3 text-center">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        {trf.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction History Modal */}
      {selectedAccountTxs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="text-sm font-bold text-white">
                  {selectedAccountTxs.account.name}
                </div>
                <div className="text-xs text-slate-400">
                  Current Balance: ETB{" "}
                  {selectedAccountTxs.account.currentBalance}
                </div>
              </div>
              <button
                onClick={() => setSelectedAccountTxs(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 text-slate-400 font-semibold border-b border-slate-800 sticky top-0">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Reference</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5 text-right">Running Bal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {selectedAccountTxs.txs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-slate-500"
                      >
                        No transactions recorded.
                      </td>
                    </tr>
                  ) : (
                    selectedAccountTxs.txs.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-4 py-2 text-slate-400">
                          {tx.createdAt
                            ? new Date(tx.createdAt).toLocaleDateString()
                            : "—"}
                        </td>
                        <td className="px-4 py-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              tx.transactionType.includes("IN") ||
                              tx.transactionType === "DEPOSIT"
                                ? "bg-emerald-500/10 text-emerald-400"
                                : "bg-rose-500/10 text-rose-400"
                            }`}
                          >
                            {tx.transactionType}
                          </span>
                        </td>
                        <td className="px-4 py-2 font-mono text-slate-300">
                          {tx.sourceReference}
                        </td>
                        <td className="px-4 py-2 font-mono text-right font-semibold">
                          {tx.amount}
                        </td>
                        <td className="px-4 py-2 font-mono text-right text-slate-400">
                          {tx.runningBalance}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedAccountTxs(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Funds Modal */}
      {isTransferOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-purple-400" />
              Transfer Funds Between Accounts
            </h2>
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {error}
              </div>
            )}
            <form onSubmit={handleTransferSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Source Account
                </label>
                <select
                  required
                  value={transferForm.sourceAccountId}
                  onChange={(e) =>
                    setTransferForm({
                      ...transferForm,
                      sourceAccountId: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                >
                  <option value="">Select source account</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (Bal: ETB {a.currentBalance})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Destination Account
                </label>
                <select
                  required
                  value={transferForm.destinationAccountId}
                  onChange={(e) =>
                    setTransferForm({
                      ...transferForm,
                      destinationAccountId: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                >
                  <option value="">Select destination account</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (Bal: ETB {a.currentBalance})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Amount (ETB)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={transferForm.amount}
                    onChange={(e) =>
                      setTransferForm({
                        ...transferForm,
                        amount: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={transferForm.transferDate}
                    onChange={(e) =>
                      setTransferForm({
                        ...transferForm,
                        transferDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Narration (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. End-of-day bank deposit"
                  value={transferForm.narration}
                  onChange={(e) =>
                    setTransferForm({
                      ...transferForm,
                      narration: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTransferOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-purple-600/20"
                >
                  {submitting ? "Processing..." : "Transfer Funds"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Financial Account Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-white">
              Create Financial Account
            </h2>
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {error}
              </div>
            )}
            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Account Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CBE Operations Account"
                  value={createForm.name}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, name: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Account Type
                  </label>
                  <select
                    value={createForm.accountType}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        accountType: e.target.value as
                          "CASH_DRAWER" | "BANK_ACCOUNT" | "DIGITAL_WALLET",
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                  >
                    <option value="BANK_ACCOUNT">Bank Account</option>
                    <option value="CASH_DRAWER">Cash Drawer</option>
                    <option value="DIGITAL_WALLET">Digital Wallet</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Linked GL Asset
                  </label>
                  <select
                    required
                    value={createForm.glAccountId}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        glAccountId: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                  >
                    <option value="">Select GL Account</option>
                    {glAccounts
                      .filter((a) => a.category === "ASSET")
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} - {a.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Institution Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Commercial Bank of Ethiopia"
                  value={createForm.institutionName}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      institutionName: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Account Number / ID (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1000123456789"
                  value={createForm.accountIdentifier}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      accountIdentifier: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-purple-600/20"
                >
                  {submitting ? "Creating..." : "Save Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
