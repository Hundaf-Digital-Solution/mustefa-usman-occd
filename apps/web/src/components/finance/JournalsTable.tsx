"use client";

import React, { useState } from "react";
import {
  Plus,
  RotateCcw,
  Eye,
  ShieldCheck,
  AlertCircle,
  X,
  Search,
  Filter,
} from "lucide-react";
import { type JournalEntryDto, type AccountDto } from "@occd/contracts";

interface JournalsTableProps {
  journals: JournalEntryDto[];
  accounts: AccountDto[];
  loading: boolean;
  onPostJournal: (input: {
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
  }) => Promise<void>;
  onReverseJournal: (id: string, reason: string) => Promise<void>;
}

export function JournalsTable({
  journals,
  accounts,
  loading,
  onPostJournal,
  onReverseJournal,
}: JournalsTableProps) {
  const [selectedJournal, setSelectedJournal] =
    useState<JournalEntryDto | null>(null);
  const [reversalTarget, setReversalTarget] = useState<JournalEntryDto | null>(
    null,
  );
  const [reversalReason, setReversalReason] = useState("");
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter State
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filteredJournals = journals.filter((j) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      j.entryNumber.toLowerCase().includes(q) ||
      (j.narration && j.narration.toLowerCase().includes(q)) ||
      (j.sourceReference && j.sourceReference.toLowerCase().includes(q)) ||
      (j.entryDate && j.entryDate.toLowerCase().includes(q));
    const matchesModule =
      moduleFilter === "ALL" || j.sourceModule === moduleFilter;
    const matchesStatus = statusFilter === "ALL" || j.status === statusFilter;
    return matchesSearch && matchesModule && matchesStatus;
  });

  // New Journal Form State
  const [formDate, setFormDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [formNarration, setFormNarration] = useState("");
  const [formReference, setFormReference] = useState("");
  const [lines, setLines] = useState([
    { accountId: "", debitAmount: "0.00", creditAmount: "0.00", memo: "" },
    { accountId: "", debitAmount: "0.00", creditAmount: "0.00", memo: "" },
  ]);

  const totalDebit = lines.reduce(
    (acc, l) => acc + (parseFloat(l.debitAmount) || 0),
    0,
  );
  const totalCredit = lines.reduce(
    (acc, l) => acc + (parseFloat(l.creditAmount) || 0),
    0,
  );
  const isBalanced =
    Math.abs(totalDebit - totalCredit) < 0.001 && totalDebit > 0;

  const handleAddLine = () => {
    setLines([
      ...lines,
      { accountId: "", debitAmount: "0.00", creditAmount: "0.00", memo: "" },
    ]);
  };

  const handleRemoveLine = (idx: number) => {
    if (lines.length <= 2) return;
    setLines(lines.filter((_, i) => i !== idx));
  };

  const handleLineChange = (
    idx: number,
    field: "accountId" | "debitAmount" | "creditAmount" | "memo",
    val: string,
  ) => {
    const updated = [...lines];
    const current = updated[idx]!;
    if (field === "debitAmount") {
      current.debitAmount = val;
      if (parseFloat(val) > 0) current.creditAmount = "0.00";
    } else if (field === "creditAmount") {
      current.creditAmount = val;
      if (parseFloat(val) > 0) current.debitAmount = "0.00";
    } else {
      current[field] = val;
    }
    setLines(updated);
  };

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isBalanced) {
      setError("Total Debits must strictly equal Total Credits.");
      return;
    }
    setSubmitting(true);
    try {
      await onPostJournal({
        entryDate: formDate,
        narration: formNarration,
        sourceModule: "MANUAL",
        sourceReference:
          formReference || `MAN-${Date.now().toString().slice(-6)}`,
        lines: lines.map((l) => ({
          accountId: l.accountId,
          debitAmount: parseFloat(l.debitAmount).toFixed(2),
          creditAmount: parseFloat(l.creditAmount).toFixed(2),
          memo: l.memo || undefined,
        })),
      });
      setIsPostModalOpen(false);
      setFormNarration("");
      setFormReference("");
      setLines([
        { accountId: "", debitAmount: "0.00", creditAmount: "0.00", memo: "" },
        { accountId: "", debitAmount: "0.00", creditAmount: "0.00", memo: "" },
      ]);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to post journal entry.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReversalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversalTarget) return;
    setError(null);
    setSubmitting(true);
    try {
      await onReverseJournal(reversalTarget.id, reversalReason);
      setReversalTarget(null);
      setReversalReason("");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to reverse journal entry.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            General Ledger Journals
          </h2>
          <p className="text-xs text-slate-400">
            Atomic double-entry transaction ledgers
          </p>
        </div>
        <button
          onClick={() => setIsPostModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-purple-600/20"
        >
          <Plus className="w-4 h-4" />
          <span>Post Manual Journal</span>
        </button>
      </div>

      {/* Control Bar: Search & Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-900/40 p-3 rounded-2xl border border-slate-800">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by entry #, narration, reference, date..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Filter className="w-3.5 h-3.5" />
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="bg-slate-950/80 border border-slate-700/80 rounded-xl text-xs px-2.5 py-1.5 text-white focus:outline-none focus:border-purple-500"
            >
              <option value="ALL">All Modules</option>
              <option value="MANUAL">Manual</option>
              <option value="SALES">Sales</option>
              <option value="INVENTORY">Inventory</option>
              <option value="PROCUREMENT">Procurement</option>
              <option value="PAYMENTS">Payments</option>
            </select>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-950/80 border border-slate-700/80 rounded-xl text-xs px-2.5 py-1.5 text-white focus:outline-none focus:border-purple-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="POSTED">Active Posted</option>
            <option value="REVERSED">Reversed</option>
          </select>

          {(search || moduleFilter !== "ALL" || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setModuleFilter("ALL");
                setStatusFilter("ALL");
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 border border-dashed border-slate-700 hover:border-slate-500 text-slate-400 hover:text-white rounded-xl text-xs font-medium transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950/70 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
            <tr>
              <th className="px-5 py-3">Entry #</th>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Module</th>
              <th className="px-5 py-3">Narration</th>
              <th className="px-5 py-3 text-right">Debit (ETB)</th>
              <th className="px-5 py-3 text-right">Credit (ETB)</th>
              <th className="px-5 py-3 text-center">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {loading ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-5 py-8 text-center text-slate-500"
                >
                  Loading Journal Entries...
                </td>
              </tr>
            ) : filteredJournals.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-5 py-8 text-center text-slate-500"
                >
                  {search || moduleFilter !== "ALL" || statusFilter !== "ALL"
                    ? "No journal entries match your search criteria."
                    : "No journal entries recorded yet."}
                </td>
              </tr>
            ) : (
              filteredJournals.map((j) => (
                <tr key={j.id} className="hover:bg-slate-800/30 transition">
                  <td className="px-5 py-3.5 font-mono font-bold text-purple-400">
                    {j.entryNumber}
                  </td>
                  <td className="px-5 py-3.5 text-slate-300 whitespace-nowrap">
                    {j.entryDate}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                      {j.sourceModule}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 max-w-xs truncate text-slate-200">
                    {j.narration}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-right font-semibold text-white">
                    {j.totalDebit}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-right font-semibold text-white">
                    {j.totalCredit}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {j.status === "POSTED" ? (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        POSTED
                      </span>
                    ) : (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        REVERSED
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setSelectedJournal(j)}
                        title="View Lines"
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {j.status === "POSTED" && !j.reversedByEntryId && (
                        <button
                          onClick={() => setReversalTarget(j)}
                          title="Reverse Entry"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-300 hover:text-rose-300 transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* View Lines Modal */}
      {selectedJournal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="text-sm font-bold text-white font-mono">
                  {selectedJournal.entryNumber}
                </div>
                <div className="text-xs text-slate-400">
                  {selectedJournal.narration}
                </div>
              </div>
              <button
                onClick={() => setSelectedJournal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 text-slate-400 font-semibold border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-2.5">Line</th>
                    <th className="px-4 py-2.5">Account</th>
                    <th className="px-4 py-2.5">Memo</th>
                    <th className="px-4 py-2.5 text-right">Debit</th>
                    <th className="px-4 py-2.5 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {selectedJournal.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2 font-mono text-slate-500">
                        {l.lineNumber}
                      </td>
                      <td className="px-4 py-2 font-medium text-slate-200">
                        <span className="font-mono text-purple-400 mr-2">
                          {l.accountCode}
                        </span>
                        {l.accountName}
                      </td>
                      <td className="px-4 py-2 text-slate-400">
                        {l.memo || "—"}
                      </td>
                      <td className="px-4 py-2 font-mono text-right text-emerald-400 font-semibold">
                        {l.debitAmount !== "0.00" ? l.debitAmount : "—"}
                      </td>
                      <td className="px-4 py-2 font-mono text-right text-rose-400 font-semibold">
                        {l.creditAmount !== "0.00" ? l.creditAmount : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-950 font-bold border-t border-slate-800">
                  <tr>
                    <td
                      colSpan={3}
                      className="px-4 py-2 text-right text-slate-400"
                    >
                      Total
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-emerald-400">
                      {selectedJournal.totalDebit}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-rose-400">
                      {selectedJournal.totalCredit}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedJournal(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reverse Journal Modal */}
      {reversalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-rose-400" />
              Reverse Journal {reversalTarget.entryNumber}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              This will create an immutable compensating journal entry that
              swaps all debits and credits, restoring affected ledger account
              balances.
            </p>
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {error}
              </div>
            )}
            <form onSubmit={handleReversalSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Reversal Reason
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  placeholder="State the audit rationale for reversing this journal..."
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-rose-500 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReversalTarget(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
                >
                  {submitting ? "Reversing..." : "Confirm Reversal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Post Manual Journal Modal */}
      {isPostModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-base font-bold text-white">
              Post Manual Journal Entry
            </h2>
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {error}
              </div>
            )}
            <form onSubmit={handlePostSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Entry Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Source Reference
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ADJ-2026-001"
                    value={formReference}
                    onChange={(e) => setFormReference(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Narration
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Transaction explanation..."
                    value={formNarration}
                    onChange={(e) => setFormNarration(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {/* Lines Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-300">
                    Journal Lines (Min 2)
                  </div>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="text-xs font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Line
                  </button>
                </div>

                <div className="space-y-2">
                  {lines.map((line, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-950 p-3 rounded-xl border border-slate-800 items-center"
                    >
                      <div className="sm:col-span-5">
                        <select
                          required
                          value={line.accountId}
                          onChange={(e) =>
                            handleLineChange(idx, "accountId", e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                        >
                          <option value="">Select Account</option>
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} - {a.name} ({a.category})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          placeholder="Line Memo (optional)"
                          value={line.memo}
                          onChange={(e) =>
                            handleLineChange(idx, "memo", e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white"
                        ></input>
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Debit"
                          value={line.debitAmount}
                          onChange={(e) =>
                            handleLineChange(idx, "debitAmount", e.target.value)
                          }
                          className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono text-right"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center gap-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Credit"
                          value={line.creditAmount}
                          onChange={(e) =>
                            handleLineChange(
                              idx,
                              "creditAmount",
                              e.target.value,
                            )
                          }
                          className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono text-right"
                        />
                        {lines.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(idx)}
                            className="text-slate-500 hover:text-rose-400"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Balance Summary */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-4 text-xs font-mono">
                  <div>
                    <span className="text-slate-500 mr-2">Total Debit:</span>
                    <span className="font-bold text-emerald-400">
                      {totalDebit.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 mr-2">Total Credit:</span>
                    <span className="font-bold text-rose-400">
                      {totalCredit.toFixed(2)}
                    </span>
                  </div>
                </div>

                {isBalanced ? (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                    <ShieldCheck className="w-4 h-4" /> Balanced
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-400 bg-rose-500/10 px-3 py-1 rounded-full border border-rose-500/20">
                    <AlertCircle className="w-4 h-4" /> Out of Balance (
                    {Math.abs(totalDebit - totalCredit).toFixed(2)})
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPostModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !isBalanced}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-purple-600/20"
                >
                  {submitting ? "Posting..." : "Post Journal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
