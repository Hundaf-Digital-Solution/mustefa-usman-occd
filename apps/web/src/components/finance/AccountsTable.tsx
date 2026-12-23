"use client";

import React, { useState } from "react";
import { Plus, Search, CheckCircle, XCircle, X } from "lucide-react";
import { type AccountDto } from "@occd/contracts";

interface AccountsTableProps {
  accounts: AccountDto[];
  loading: boolean;
  onCreateAccount: (account: {
    code: string;
    name: string;
    category: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
    normalBalance: "DEBIT" | "CREDIT";
    description?: string;
  }) => Promise<void>;
}

export function AccountsTable({
  accounts,
  loading,
  onCreateAccount,
}: AccountsTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    category: "ASSET" as
      "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE",
    normalBalance: "DEBIT" as "DEBIT" | "CREDIT",
    description: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = accounts.filter((acc) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      acc.code.toLowerCase().includes(q) ||
      acc.name.toLowerCase().includes(q) ||
      (acc.description && acc.description.toLowerCase().includes(q));
    const matchesCategory =
      categoryFilter === "ALL" || acc.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const handleCategoryChange = (
    cat: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE",
  ) => {
    const defaultNormal: "DEBIT" | "CREDIT" =
      cat === "ASSET" || cat === "EXPENSE" ? "DEBIT" : "CREDIT";
    setFormData((prev) => ({
      ...prev,
      category: cat,
      normalBalance: defaultNormal,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateAccount(formData);
      setIsCreateOpen(false);
      setFormData({
        code: "",
        name: "",
        category: "ASSET",
        normalBalance: "DEBIT",
        description: "",
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create account");
    } finally {
      setSubmitting(false);
    }
  };

  const getCategoryBadgeClass = (category: string) => {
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-3 flex-1 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by code or account title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-900/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-slate-900/80 border border-slate-700/80 rounded-xl text-xs px-3 py-2 text-white focus:outline-none focus:border-purple-500"
          >
            <option value="ALL">All Categories</option>
            <option value="ASSET">Assets</option>
            <option value="LIABILITY">Liabilities</option>
            <option value="EQUITY">Equity</option>
            <option value="REVENUE">Revenue</option>
            <option value="EXPENSE">Expenses</option>
          </select>

          {(searchTerm || categoryFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setCategoryFilter("ALL");
              }}
              className="flex items-center gap-1 px-2.5 py-2 border border-dashed border-slate-700 hover:border-slate-500 text-slate-400 hover:text-white rounded-xl text-xs font-medium transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-purple-600/20"
        >
          <Plus className="w-4 h-4" />
          <span>New GL Account</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950/70 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
            <tr>
              <th className="px-5 py-3">Code</th>
              <th className="px-5 py-3">Account Title</th>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3">Normal Balance</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {loading ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-8 text-center text-slate-500"
                >
                  Loading Chart of Accounts...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-8 text-center text-slate-500"
                >
                  No accounts found matching search criteria.
                </td>
              </tr>
            ) : (
              filtered.map((acc) => (
                <tr key={acc.id} className="hover:bg-slate-800/30 transition">
                  <td className="px-5 py-3.5 font-mono font-bold text-white tracking-wider">
                    {acc.code}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-200">
                      {acc.name}
                    </div>
                    {acc.description && (
                      <div className="text-[11px] text-slate-500 line-clamp-1">
                        {acc.description}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryBadgeClass(
                        acc.category,
                      )}`}
                    >
                      {acc.category}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-slate-300">
                    {acc.normalBalance}
                  </td>
                  <td className="px-5 py-3.5">
                    {acc.isActive ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold text-[11px]">
                        <CheckCircle className="w-3.5 h-3.5" /> Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-slate-500 font-semibold text-[11px]">
                        <XCircle className="w-3.5 h-3.5" /> Inactive
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-white">
              Create General Ledger Account
            </h2>
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Account Code (Numeric, 3-10 digits)
                </label>
                <input
                  type="text"
                  required
                  pattern="^\d{3,10}$"
                  placeholder="e.g. 1010"
                  value={formData.code}
                  onChange={(e) =>
                    setFormData({ ...formData, code: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Account Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Petty Cash Safe"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) =>
                      handleCategoryChange(
                        e.target.value as
                          | "ASSET"
                          | "LIABILITY"
                          | "EQUITY"
                          | "REVENUE"
                          | "EXPENSE",
                      )
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="ASSET">ASSET</option>
                    <option value="LIABILITY">LIABILITY</option>
                    <option value="EQUITY">EQUITY</option>
                    <option value="REVENUE">REVENUE</option>
                    <option value="EXPENSE">EXPENSE</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">
                    Normal Balance
                  </label>
                  <select
                    value={formData.normalBalance}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        normalBalance: e.target.value as "DEBIT" | "CREDIT",
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500 font-mono"
                  >
                    <option value="DEBIT">DEBIT</option>
                    <option value="CREDIT">CREDIT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Operational notes on account usage..."
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-purple-600/20"
                >
                  {submitting ? "Saving..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
