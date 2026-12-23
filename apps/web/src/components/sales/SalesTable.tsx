"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  Receipt,
  Truck,
  Building,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
} from "lucide-react";
import { type SaleDto } from "@occd/contracts";

interface SalesTableProps {
  sales: SaleDto[];
  loading: boolean;
  onViewReceipt: (sale: SaleDto) => void;
  showBranchColumn?: boolean;
}

export function SalesTable({
  sales,
  loading,
  onViewReceipt,
  showBranchColumn = false,
}: SalesTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [channelFilter, setChannelFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const filtered = sales.filter((s) => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      s.saleNumber.toLowerCase().includes(term) ||
      (s.customerName && s.customerName.toLowerCase().includes(term)) ||
      (s.customerBusinessName &&
        s.customerBusinessName.toLowerCase().includes(term)) ||
      (s.customerPhone && s.customerPhone.toLowerCase().includes(term)) ||
      (s.driverName && s.driverName.toLowerCase().includes(term)) ||
      (s.vehiclePlateNumber &&
        s.vehiclePlateNumber.toLowerCase().includes(term)) ||
      (s.vehicleCode && s.vehicleCode.toLowerCase().includes(term)) ||
      (s.soldByUserName && s.soldByUserName.toLowerCase().includes(term)) ||
      (s.notes && s.notes.toLowerCase().includes(term));

    const matchesChannel =
      channelFilter === "ALL" || s.channel === channelFilter;
    const matchesStatus =
      statusFilter === "ALL" ||
      s.paymentStatus === statusFilter ||
      (statusFilter === "CREDIT" && parseFloat(s.outstandingAmount || "0") > 0);

    return matchesSearch && matchesChannel && matchesStatus;
  });

  // Group filtered sales chronologically by date
  const groupedSales = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = yesterdayDate.toISOString().slice(0, 10);

    const groupsMap: Record<
      string,
      {
        dateKey: string;
        formattedTitle: string;
        isToday: boolean;
        isYesterday: boolean;
        items: SaleDto[];
        totalAmount: number;
        totalPaid: number;
        totalOutstanding: number;
      }
    > = {};

    filtered.forEach((sale) => {
      const rawDate = sale.createdAt ? new Date(sale.createdAt) : new Date();
      const dateKey = !isNaN(rawDate.getTime())
        ? rawDate.toISOString().slice(0, 10)
        : "Unknown Date";

      if (!groupsMap[dateKey]) {
        const isToday = dateKey === today;
        const isYesterday = dateKey === yesterday;
        let formattedTitle = dateKey;
        if (!isNaN(rawDate.getTime())) {
          const dateStr = rawDate.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
          });
          if (isToday) {
            formattedTitle = `Today • ${dateStr}`;
          } else if (isYesterday) {
            formattedTitle = `Yesterday • ${dateStr}`;
          } else {
            formattedTitle = dateStr;
          }
        }

        groupsMap[dateKey] = {
          dateKey,
          formattedTitle,
          isToday,
          isYesterday,
          items: [],
          totalAmount: 0,
          totalPaid: 0,
          totalOutstanding: 0,
        };
      }

      groupsMap[dateKey].items.push(sale);
      groupsMap[dateKey].totalAmount += parseFloat(sale.totalAmount || "0");
      groupsMap[dateKey].totalPaid += parseFloat(sale.paidAmount || "0");
      groupsMap[dateKey].totalOutstanding += parseFloat(
        sale.outstandingAmount || "0",
      );
    });

    // Sort groups descending by dateKey
    return Object.values(groupsMap).sort((a, b) =>
      b.dateKey.localeCompare(a.dateKey),
    );
  }, [filtered]);

  const hasActiveFilters = Boolean(
    searchTerm || channelFilter !== "ALL" || statusFilter !== "ALL",
  );

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 p-3.5 rounded-2xl">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search sale #, customer, phone, driver, plate..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400 font-medium">Channel:</span>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none transition cursor-pointer"
            >
              <option value="ALL">All Channels</option>
              <option value="BRANCH_COUNTER">Counter POS</option>
              <option value="VEHICLE">Route Vehicle</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400 font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none transition cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID">Fully Paid</option>
              <option value="CREDIT">Shop Credit (Unpaid)</option>
              <option value="PARTIAL">Partial Split</option>
              <option value="PENDING">Pending</option>
              <option value="OVERPAID">Overpaid / Advance</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setChannelFilter("ALL");
                setStatusFilter("ALL");
              }}
              className="px-2.5 py-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl transition cursor-pointer"
              title="Reset all search filters"
            >
              Reset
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
                <th className="py-3 px-4">Sale / Invoice #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Channel & Staff</th>
                {showBranchColumn && <th className="py-3 px-4">Branch</th>}
                <th className="py-3 px-4 text-right">Total (ETB)</th>
                <th className="py-3 px-4 text-right">Paid (ETB)</th>
                <th className="py-3 px-4 text-right">Outstanding (ETB)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td
                    colSpan={showBranchColumn ? 9 : 8}
                    className="py-12 text-center text-slate-400 text-xs"
                  >
                    Loading sales records...
                  </td>
                </tr>
              ) : groupedSales.length === 0 ? (
                <tr>
                  <td
                    colSpan={showBranchColumn ? 9 : 8}
                    className="py-12 text-center text-slate-500 text-xs"
                  >
                    No sales transactions found matching your criteria.
                  </td>
                </tr>
              ) : (
                groupedSales.map((group) => (
                  <React.Fragment key={group.dateKey}>
                    {/* Date Category Divider Header Banner */}
                    <tr className="bg-slate-950/80 border-y border-slate-800">
                      <td
                        colSpan={showBranchColumn ? 9 : 8}
                        className="py-2 px-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div
                              className={`p-1.5 rounded-lg ${
                                group.isToday
                                  ? "bg-emerald-500/20 text-emerald-400"
                                  : group.isYesterday
                                    ? "bg-blue-500/20 text-blue-400"
                                    : "bg-slate-800 text-slate-400"
                              }`}
                            >
                              <Calendar className="w-3.5 h-3.5" />
                            </div>
                            <span className="font-bold text-xs text-white tracking-wide">
                              {group.formattedTitle}
                            </span>
                            {group.isToday && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                Current Shift
                              </span>
                            )}
                            {group.isYesterday && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                                Prior Day
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[11px]">
                            <span className="text-slate-400">
                              <strong className="text-white font-mono">
                                {group.items.length}
                              </strong>{" "}
                              {group.items.length === 1
                                ? "Invoice"
                                : "Invoices"}
                            </span>
                            <span className="text-slate-600">•</span>
                            <span className="text-slate-300 font-mono">
                              Total:{" "}
                              <strong className="text-emerald-400">
                                ETB{" "}
                                {group.totalAmount.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </strong>
                            </span>
                            {group.totalOutstanding > 0 && (
                              <>
                                <span className="text-slate-600">•</span>
                                <span className="text-amber-400 font-mono font-semibold">
                                  Debt: ETB{" "}
                                  {group.totalOutstanding.toLocaleString(
                                    undefined,
                                    {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    },
                                  )}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>

                    {/* Sales Rows for this Date */}
                    {group.items.map((s) => {
                      const total = parseFloat(s.totalAmount || "0");
                      const paid = parseFloat(s.paidAmount || "0");
                      const outstanding = parseFloat(
                        s.outstandingAmount || "0",
                      );

                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-slate-800/30 transition text-slate-200"
                        >
                          <td className="py-3.5 px-4 font-medium">
                            <div className="font-mono font-bold text-white text-xs">
                              {s.saleNumber}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {new Date(s.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-bold text-white">
                              {s.customerName || "Customer"}
                            </div>
                            {s.customerBusinessName && (
                              <div className="text-[10px] text-slate-400">
                                {s.customerBusinessName}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            {s.channel === "VEHICLE" ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/20">
                                  <Truck className="w-3 h-3" />
                                  <span>
                                    Route (
                                    {s.vehiclePlateNumber ||
                                      s.vehicleCode ||
                                      "Truck"}
                                    )
                                  </span>
                                </span>
                                <div className="text-[11px] text-slate-300 font-medium">
                                  <span className="text-slate-500 text-[10px]">
                                    Driver:{" "}
                                  </span>
                                  <strong className="text-white font-semibold">
                                    {s.driverName ||
                                      s.soldByUserName ||
                                      "Route Driver"}
                                  </strong>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/20">
                                  <Building className="w-3 h-3" />
                                  <span>Counter POS</span>
                                </span>
                                <div className="text-[11px] text-slate-300 font-medium">
                                  <span className="text-slate-500 text-[10px]">
                                    Sales Staff:{" "}
                                  </span>
                                  <strong className="text-white font-semibold">
                                    {s.soldByUserName || "Counter Sales"}
                                  </strong>
                                </div>
                              </div>
                            )}
                          </td>

                          {showBranchColumn && (
                            <td className="py-3.5 px-4">
                              <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium text-[11px]">
                                {s.branchName || "Regional"}
                              </span>
                            </td>
                          )}

                          <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-200">
                            ETB {total.toFixed(2)}
                          </td>

                          <td className="py-3.5 px-4 text-right font-mono text-emerald-400 font-bold">
                            ETB {paid.toFixed(2)}
                          </td>

                          <td className="py-3.5 px-4 text-right font-mono font-black">
                            <span
                              className={
                                outstanding > 0
                                  ? "text-amber-400"
                                  : "text-slate-400"
                              }
                            >
                              ETB {outstanding.toFixed(2)}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                                s.paymentStatus === "PAID"
                                  ? "bg-emerald-500/15 text-emerald-400"
                                  : s.paymentStatus === "PARTIAL"
                                    ? "bg-amber-500/15 text-amber-400"
                                    : "bg-red-500/15 text-red-400"
                              }`}
                            >
                              {s.paymentStatus === "PAID" ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : s.paymentStatus === "PARTIAL" ? (
                                <Clock className="w-3 h-3" />
                              ) : (
                                <AlertCircle className="w-3 h-3" />
                              )}
                              <span>{s.paymentStatus}</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => onViewReceipt(s)}
                              title="View & Print Official Receipt"
                              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs transition inline-flex items-center gap-1.5 border border-slate-700"
                            >
                              <Receipt className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Receipt</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
