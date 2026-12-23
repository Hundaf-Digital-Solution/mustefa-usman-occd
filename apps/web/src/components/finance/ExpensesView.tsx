"use client";

import React, { useState } from "react";
import {
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Receipt,
  FileText,
  AlertCircle,
  X,
  Filter,
} from "lucide-react";
import {
  type ExpenseDto,
  type AccountDto,
  type FinancialAccountDto,
} from "@occd/contracts";

interface ExpensesViewProps {
  expenses: ExpenseDto[];
  loading: boolean;
  categoryAccounts: AccountDto[];
  financialAccounts: FinancialAccountDto[];
  onCreateExpense: (input: {
    branchId: string;
    categoryAccountId: string;
    financialAccountId: string;
    amount: string;
    payee: string;
    description: string;
    receiptReference?: string;
  }) => Promise<void>;
  onApproveExpense: (id: string, notes?: string) => Promise<void>;
  onRejectExpense: (id: string, reason: string) => Promise<void>;
  userBranchId?: string | null;
  canApprove?: boolean;
}

export function ExpensesView({
  expenses,
  loading,
  categoryAccounts,
  financialAccounts,
  onCreateExpense,
  onApproveExpense,
  onRejectExpense,
  userBranchId,
  canApprove = true,
}: ExpensesViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<ExpenseDto | null>(
    null,
  );

  // Approve / Reject modal state
  const [actionExpense, setActionExpense] = useState<{
    id: string;
    type: "APPROVE" | "REJECT";
    expenseNumber: string;
    amount: string;
  } | null>(null);
  const [actionNotes, setActionNotes] = useState("");
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create form state
  const [createForm, setCreateForm] = useState({
    branchId: userBranchId || "",
    categoryAccountId: "",
    financialAccountId: "",
    amount: "",
    payee: "",
    description: "",
    receiptReference: "",
  });
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Filter expenses
  const filtered = expenses.filter((exp) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      exp.expenseNumber.toLowerCase().includes(term) ||
      exp.payee.toLowerCase().includes(term) ||
      exp.description.toLowerCase().includes(term) ||
      (exp.receiptReference &&
        exp.receiptReference.toLowerCase().includes(term)) ||
      exp.categoryAccountName.toLowerCase().includes(term);

    const matchesStatus = statusFilter === "ALL" || exp.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculate KPIs
  const totalApproved = expenses
    .filter((e) => e.status === "APPROVED")
    .reduce((acc, curr) => acc + parseFloat(curr.amount || "0"), 0);

  const pendingCount = expenses.filter((e) => e.status === "PENDING").length;
  const pendingAmount = expenses
    .filter((e) => e.status === "PENDING")
    .reduce((acc, curr) => acc + parseFloat(curr.amount || "0"), 0);

  const formatETB = (amount: string | number) => {
    const val = typeof amount === "string" ? parseFloat(amount) : amount;
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(isNaN(val) ? 0 : val);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const branch = createForm.branchId || userBranchId;
    if (!branch) {
      setCreateError("Branch identifier is required");
      return;
    }
    if (!createForm.categoryAccountId) {
      setCreateError("Please select an expense category account");
      return;
    }
    if (!createForm.financialAccountId) {
      setCreateError("Please select a paying cash drawer or bank account");
      return;
    }
    if (!createForm.amount || parseFloat(createForm.amount) <= 0) {
      setCreateError("Amount must be greater than zero");
      return;
    }

    setCreateSubmitting(true);
    try {
      await onCreateExpense({
        branchId: branch,
        categoryAccountId: createForm.categoryAccountId,
        financialAccountId: createForm.financialAccountId,
        amount: parseFloat(createForm.amount).toFixed(2),
        payee: createForm.payee.trim(),
        description: createForm.description.trim(),
        receiptReference: createForm.receiptReference.trim() || undefined,
      });

      setIsCreateOpen(false);
      setCreateForm({
        branchId: userBranchId || "",
        categoryAccountId: "",
        financialAccountId: "",
        amount: "",
        payee: "",
        description: "",
        receiptReference: "",
      });
    } catch (err: unknown) {
      setCreateError(
        err instanceof Error ? err.message : "Failed to record expense",
      );
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionExpense) return;
    setActionError(null);
    setActionSubmitting(true);

    try {
      if (actionExpense.type === "APPROVE") {
        await onApproveExpense(
          actionExpense.id,
          actionNotes.trim() || undefined,
        );
      } else {
        if (!actionNotes.trim()) {
          setActionError(
            "A reason is required when rejecting an expense request",
          );
          setActionSubmitting(false);
          return;
        }
        await onRejectExpense(actionExpense.id, actionNotes.trim());
      }
      setActionExpense(null);
      setActionNotes("");
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Failed to process expense action",
      );
    } finally {
      setActionSubmitting(false);
    }
  };

  const getStatusBadge = (status: ExpenseDto["status"]) => {
    switch (status) {
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> Approved
          </span>
        );
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-3.5 h-3.5" /> Pending
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle className="w-3.5 h-3.5" /> Rejected
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-400">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden backdrop-blur">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="text-xs text-slate-400 font-medium">
            Total Approved Expenses
          </div>
          <div className="text-2xl font-black text-white mt-1">
            ETB {formatETB(totalApproved)}
          </div>
          <div className="text-[11px] text-emerald-400/80 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Materialized & Posted to GL
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden backdrop-blur">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="text-xs text-slate-400 font-medium">
            Pending Approvals
          </div>
          <div className="text-2xl font-black text-amber-300 mt-1">
            {pendingCount}{" "}
            <span className="text-sm font-normal text-slate-400">requests</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Awaiting verification (ETB {formatETB(pendingAmount)})
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden backdrop-blur">
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="text-xs text-slate-400 font-medium">
            Total Expense Records
          </div>
          <div className="text-2xl font-black text-white mt-1">
            {expenses.length}
          </div>
          <div className="text-[11px] text-purple-400/80 mt-1 flex items-center gap-1">
            <Receipt className="w-3.5 h-3.5" /> Operational Audit Trail
          </div>
        </div>
      </div>

      {/* Action Bar & Controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-3 flex-1 max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search expenses by number, payee, narration or receipt..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-900/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="relative">
            <Filter className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="pl-8 pr-6 py-2 bg-slate-900/80 border border-slate-700/80 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500 appearance-none cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>

        <button
          onClick={() => {
            setCreateForm({
              branchId: userBranchId || "",
              categoryAccountId: "",
              financialAccountId: "",
              amount: "",
              payee: "",
              description: "",
              receiptReference: "",
            });
            setCreateError(null);
            setIsCreateOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-purple-600/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Record Expense</span>
        </button>
      </div>

      {/* Expenses Table */}
      <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Expense No.</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Source Account</th>
                <th className="py-3 px-4">Payee</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-right">Amount (ETB)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                      Loading operating expenses...
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    No operating expenses found matching the criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((exp) => (
                  <tr
                    key={exp.id}
                    className="hover:bg-slate-800/40 transition group cursor-pointer"
                    onClick={() => setSelectedExpense(exp)}
                  >
                    <td className="py-3 px-4 font-mono font-bold text-white flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400 group-hover:text-purple-400" />
                      {exp.expenseNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                      {new Date(exp.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-white">
                        {exp.categoryAccountName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {exp.categoryAccountCode}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {exp.financialAccountName}
                    </td>
                    <td className="py-3 px-4 font-medium text-white max-w-[150px] truncate">
                      {exp.payee}
                    </td>
                    <td className="py-3 px-4 text-slate-400 max-w-[200px] truncate">
                      {exp.description}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-white whitespace-nowrap">
                      ETB {formatETB(exp.amount)}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {getStatusBadge(exp.status)}
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {exp.status === "PENDING" && canApprove ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setActionExpense({
                                id: exp.id,
                                type: "APPROVE",
                                expenseNumber: exp.expenseNumber,
                                amount: exp.amount,
                              });
                              setActionNotes("");
                              setActionError(null);
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => {
                              setActionExpense({
                                id: exp.id,
                                type: "REJECT",
                                expenseNumber: exp.expenseNumber,
                                amount: exp.amount,
                              });
                              setActionNotes("");
                              setActionError(null);
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setSelectedExpense(exp)}
                          className="text-xs text-purple-400 hover:text-purple-300 underline cursor-pointer"
                        >
                          Details
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Expense Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200 my-8">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-purple-400" />
                <h2 className="text-base font-bold text-white">
                  Record Operating Expense
                </h2>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateSubmit}
              className="p-6 space-y-4 text-xs"
            >
              {createError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div>
                <label className="block text-slate-400 font-medium mb-1">
                  Expense Category (Account){" "}
                  <span className="text-rose-400">*</span>
                </label>
                <select
                  value={createForm.categoryAccountId}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      categoryAccountId: e.target.value,
                    }))
                  }
                  required
                  className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="">-- Select Expense Category --</option>
                  {categoryAccounts
                    .filter((a) => a.category === "EXPENSE" && a.isActive)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.code} - {acc.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">
                  Source Financial Account (Disbursing Cash/Bank){" "}
                  <span className="text-rose-400">*</span>
                </label>
                <select
                  value={createForm.financialAccountId}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      financialAccountId: e.target.value,
                    }))
                  }
                  required
                  className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="">-- Select Disbursing Account --</option>
                  {financialAccounts
                    .filter((a) => a.isActive)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.accountType}) - Bal: ETB{" "}
                        {formatETB(acc.currentBalance)}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-medium mb-1">
                    Amount (ETB) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={createForm.amount}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        amount: e.target.value,
                      }))
                    }
                    required
                    className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-medium mb-1">
                    Payee / Recipient <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Vendor, Utility, Driver, etc."
                    value={createForm.payee}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        payee: e.target.value,
                      }))
                    }
                    required
                    className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">
                  Receipt / Invoice Reference
                </label>
                <input
                  type="text"
                  placeholder="e.g. REC-99214, Fuel-Ticket-01"
                  value={createForm.receiptReference}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      receiptReference: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">
                  Description / Business Purpose{" "}
                  <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Detailed justification for this operating expenditure..."
                  value={createForm.description}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  required
                  className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-purple-600/20 transition disabled:opacity-50 flex items-center gap-2"
                >
                  {createSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Submit Expense</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approval / Rejection Action Modal */}
      {actionExpense && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                {actionExpense.type === "APPROVE" ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Approve Expense: {actionExpense.expenseNumber}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-400" />
                    <span>Reject Expense: {actionExpense.expenseNumber}</span>
                  </>
                )}
              </h2>
              <button
                onClick={() => setActionExpense(null)}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleActionSubmit}
              className="p-6 space-y-4 text-xs"
            >
              {actionError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-300">
                <div className="text-slate-400">Expenditure Amount:</div>
                <div className="text-lg font-bold font-mono text-white mt-0.5">
                  ETB {formatETB(actionExpense.amount)}
                </div>
                {actionExpense.type === "APPROVE" && (
                  <div className="text-[11px] text-emerald-400/80 mt-1">
                    Approving will synchronously disburse funds from the linked
                    financial account and record a double-entry General Ledger
                    journal.
                  </div>
                )}
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">
                  {actionExpense.type === "APPROVE"
                    ? "Approval Notes (Optional)"
                    : "Rejection Reason (Required)"}
                </label>
                <textarea
                  rows={3}
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  placeholder={
                    actionExpense.type === "APPROVE"
                      ? "Add optional notes for this approval..."
                      : "Explain why this expense request was rejected..."
                  }
                  required={actionExpense.type === "REJECT"}
                  className="w-full px-3 py-2 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActionExpense(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className={`px-4 py-2 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 flex items-center gap-2 ${
                    actionExpense.type === "APPROVE"
                      ? "bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-600/20"
                      : "bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/20"
                  }`}
                >
                  {actionSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <span>
                      {actionExpense.type === "APPROVE"
                        ? "Confirm Approval"
                        : "Confirm Rejection"}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Detail Drawer / Modal */}
      {selectedExpense && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-400" />
                <h2 className="text-base font-bold text-white">
                  Expense Details: {selectedExpense.expenseNumber}
                </h2>
              </div>
              <button
                onClick={() => setSelectedExpense(null)}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                <div>
                  <div className="text-slate-400">Total Amount</div>
                  <div className="text-xl font-bold font-mono text-white mt-0.5">
                    ETB {formatETB(selectedExpense.amount)}
                  </div>
                </div>
                <div>{getStatusBadge(selectedExpense.status)}</div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-slate-400 font-medium">
                    Category Account
                  </div>
                  <div className="text-white font-semibold mt-0.5">
                    {selectedExpense.categoryAccountName}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {selectedExpense.categoryAccountCode}
                  </div>
                </div>

                <div>
                  <div className="text-slate-400 font-medium">
                    Disbursing Account
                  </div>
                  <div className="text-white font-semibold mt-0.5">
                    {selectedExpense.financialAccountName}
                  </div>
                </div>

                <div>
                  <div className="text-slate-400 font-medium">Payee</div>
                  <div className="text-white font-semibold mt-0.5">
                    {selectedExpense.payee}
                  </div>
                </div>

                <div>
                  <div className="text-slate-400 font-medium">
                    Receipt Reference
                  </div>
                  <div className="text-white font-mono mt-0.5">
                    {selectedExpense.receiptReference || "N/A"}
                  </div>
                </div>

                <div>
                  <div className="text-slate-400 font-medium">Recorded At</div>
                  <div className="text-white mt-0.5">
                    {new Date(selectedExpense.createdAt).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    By: {selectedExpense.createdByName || "System"}
                  </div>
                </div>

                {selectedExpense.approvedByName && (
                  <div>
                    <div className="text-slate-400 font-medium">
                      Approved / Verified By
                    </div>
                    <div className="text-white mt-0.5">
                      {selectedExpense.approvedByName}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="text-slate-400 font-medium">Description</div>
                <div className="text-slate-200 mt-1 p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 leading-relaxed">
                  {selectedExpense.description}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedExpense(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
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
