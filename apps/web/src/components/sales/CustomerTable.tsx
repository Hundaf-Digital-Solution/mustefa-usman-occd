"use client";

import React, { useState } from "react";
import {
  Search,
  Edit2,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Plus,
  Wine,
  Eye,
} from "lucide-react";
import { type CustomerDto } from "@occd/contracts";
import { getCustomerBottleDebt } from "@/lib/customer-bottle-debt";

interface CustomerTableProps {
  customers: CustomerDto[];
  loading: boolean;
  onEdit?: (customer: CustomerDto) => void;
  onRecordPayment: (customer: CustomerDto) => void;
  onNewCustomer?: () => void;
  onViewDetails?: (customer: CustomerDto) => void;
  onViewLedger?: (customer: CustomerDto) => void;
  showBranchColumn?: boolean;
}

export function CustomerTable({
  customers,
  loading,
  onEdit,
  onRecordPayment,
  onNewCustomer,
  onViewDetails,
  onViewLedger,
  showBranchColumn = false,
}: CustomerTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [creditFilter, setCreditFilter] = useState<
    "ALL" | "WITH_DEBT" | "WITH_BOTTLES" | "NEAR_LIMIT" | "ZERO_DEBT"
  >("ALL");

  const filtered = customers.filter((c) => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      c.name.toLowerCase().includes(term) ||
      (c.businessName && c.businessName.toLowerCase().includes(term)) ||
      (c.phone && c.phone.toLowerCase().includes(term)) ||
      (c.alternatePhone && c.alternatePhone.toLowerCase().includes(term)) ||
      (c.address && c.address.toLowerCase().includes(term)) ||
      (c.branchName && c.branchName.toLowerCase().includes(term));

    const debt = parseFloat(c.currentCreditBalance || "0");
    const limit = parseFloat(c.creditLimit || "0");
    const bottleDebt = getCustomerBottleDebt(c.id);

    let matchesFilter = true;
    if (creditFilter === "WITH_DEBT") {
      matchesFilter = debt > 0;
    } else if (creditFilter === "WITH_BOTTLES") {
      matchesFilter = bottleDebt > 0;
    } else if (creditFilter === "NEAR_LIMIT") {
      matchesFilter = limit > 0 && debt >= limit * 0.8;
    } else if (creditFilter === "ZERO_DEBT") {
      matchesFilter = debt <= 0;
    }

    return matchesSearch && matchesFilter;
  });

  const hasActiveFilters = Boolean(searchTerm || creditFilter !== "ALL");

  return (
    <div className="space-y-4">
      {/* Search & Actions Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 p-3.5 rounded-2xl">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search customer, shop name, phone, address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <select
            value={creditFilter}
            onChange={(e) =>
              setCreditFilter(
                e.target.value as
                  | "ALL"
                  | "WITH_DEBT"
                  | "WITH_BOTTLES"
                  | "NEAR_LIMIT"
                  | "ZERO_DEBT",
              )
            }
            className="bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none transition cursor-pointer"
          >
            <option value="ALL">All Accounts</option>
            <option value="WITH_DEBT">With Unpaid Shop Debt</option>
            <option value="ZERO_DEBT">Clean (Zero Debt)</option>
            <option value="WITH_BOTTLES">With Empty Bottles Owed</option>
            <option value="NEAR_LIMIT">Near / Over Debt Allowed</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setCreditFilter("ALL");
              }}
              className="px-2.5 py-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl transition cursor-pointer"
              title="Reset customer search & filters"
            >
              Reset
            </button>
          )}

          {onNewCustomer && (
            <button
              onClick={onNewCustomer}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Customer</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 font-semibold">
                <th className="py-3 px-4">Customer & Shop</th>
                <th className="py-3 px-4">Phone / Contact</th>
                {showBranchColumn && <th className="py-3 px-4">Depot</th>}
                <th className="py-3 px-4 text-right">Debt Allowed</th>
                <th className="py-3 px-4 text-right">Shop Debt Owed</th>
                <th className="py-3 px-4 text-right">Remaining Room</th>
                <th className="py-3 px-4 text-center">Bottles Owed</th>
                <th className="py-3 px-4 text-center">Account Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td
                    colSpan={showBranchColumn ? 9 : 8}
                    className="py-12 text-center text-slate-400 text-xs"
                  >
                    Loading registered customer accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={showBranchColumn ? 9 : 8}
                    className="py-12 text-center text-slate-500 text-xs"
                  >
                    No customer accounts found matching your query.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const limit = parseFloat(c.creditLimit || "0");
                  const debt = parseFloat(c.currentCreditBalance || "0");
                  const available = Math.max(0, limit - debt);
                  const isOverLimit = debt > limit && limit > 0;
                  const isHighDebt = limit > 0 && debt >= limit * 0.8;
                  const bottleDebt = getCustomerBottleDebt(c.id);

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-800/30 transition text-slate-200"
                    >
                      <td
                        onClick={() => {
                          if (onViewDetails) onViewDetails(c);
                          else if (onViewLedger) onViewLedger(c);
                        }}
                        className="py-3.5 px-4 font-medium cursor-pointer group"
                      >
                        <div className="font-bold text-white text-sm group-hover:text-emerald-400 transition flex items-center gap-1.5">
                          <span>{c.name}</span>
                          <span className="text-[10px] text-cyan-400 opacity-0 group-hover:opacity-100 transition font-normal">
                            (View Profile)
                          </span>
                        </div>
                        {c.businessName && (
                          <div className="text-xs text-slate-400">
                            {c.businessName}
                          </div>
                        )}
                        {c.address && (
                          <div className="text-[10px] text-slate-500 truncate max-w-xs">
                            {c.address}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-mono text-slate-300">
                          {c.phone}
                        </div>
                        {c.alternatePhone && (
                          <div className="text-[10px] text-slate-500 font-mono">
                            Alt: {c.alternatePhone}
                          </div>
                        )}
                      </td>

                      {showBranchColumn && (
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium text-[11px]">
                            {c.branchName || "Regional"}
                          </span>
                        </td>
                      )}

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-300">
                        ETB {limit.toFixed(2)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-black">
                        <span
                          className={
                            debt > 0 ? "text-amber-400" : "text-slate-400"
                          }
                        >
                          ETB {debt.toFixed(2)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                        ETB {available.toFixed(2)}
                      </td>

                      {/* Bottles Owed Column */}
                      <td className="py-3.5 px-4 text-center">
                        {bottleDebt > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            <Wine className="w-3 h-3 text-amber-400" />
                            <span>{bottleDebt} crt</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono">
                            0 crt
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {isOverLimit ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                            <AlertTriangle className="w-3 h-3" /> Over Limit
                          </span>
                        ) : isHighDebt ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            <AlertCircle className="w-3 h-3" /> Near Limit
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Clean Standing
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {onViewDetails && (
                            <button
                              onClick={() => onViewDetails(c)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
                              title="View Customer Profile"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => onRecordPayment(c)}
                            className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 transition cursor-pointer"
                            title="Collect Cash / Pay Debt"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                          </button>

                          {onEdit && (
                            <button
                              onClick={() => onEdit(c)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                              title="Edit Customer Details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
