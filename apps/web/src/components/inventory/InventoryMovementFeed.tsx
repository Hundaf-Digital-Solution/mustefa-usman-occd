"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  History,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  Boxes,
  FileText,
  Building,
} from "lucide-react";
import { fetchApiWithResponse } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  InventoryMovementDto,
  STOCK_MOVEMENT_TYPES,
  type StockMovementType,
} from "@occd/contracts";

interface InventoryMovementFeedProps {
  branchId?: string;
  refreshTrigger?: number;
}

export function InventoryMovementFeed({
  branchId,
  refreshTrigger,
}: InventoryMovementFeedProps) {
  const { accessToken } = useAuth();

  const [movements, setMovements] = useState<InventoryMovementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [movementType, setMovementType] = useState<string>("");
  const [page, setPage] = useState(1);
  const limit = 15;
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadMovements = useCallback(async () => {
    if (!branchId || !accessToken) return;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("branchId", branchId);
      params.set("page", page.toString());
      params.set("limit", limit.toString());

      if (movementType) params.set("movementType", movementType);

      const response = await fetchApiWithResponse<InventoryMovementDto[]>(
        `/inventory/movements?${params.toString()}`,
        {},
        accessToken,
      );

      setMovements(response.data || []);
      if (response.meta?.pagination) {
        setTotal(response.meta.pagination.total);
        setTotalPages(response.meta.pagination.totalPages);
      } else {
        setTotal((response.data || []).length);
        setTotalPages(1);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to load movement audit logs";
      setError(msg);
      setMovements([]);
    } finally {
      setLoading(false);
    }
  }, [branchId, page, limit, movementType, accessToken]);

  useEffect(() => {
    loadMovements();
  }, [loadMovements, refreshTrigger]);

  const getMovementBadge = (type: StockMovementType) => {
    switch (type) {
      case "PURCHASE_RECEIPT":
        return {
          label: "Inbound Receipt",
          classes: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
          icon: ArrowDownLeft,
        };
      case "TRANSFER_IN":
        return {
          label: "Transfer Received",
          classes: "bg-blue-500/10 text-blue-400 border-blue-500/20",
          icon: ArrowDownLeft,
        };
      case "TRANSFER_OUT":
        return {
          label: "Transfer Dispatched",
          classes: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
          icon: ArrowUpRight,
        };
      case "DAMAGE_WRITE_OFF" as StockMovementType:
      case "RETURN_DAMAGE":
        return {
          label: "Damage Write-off",
          classes: "bg-red-500/10 text-red-400 border-red-500/20",
          icon: ArrowUpRight,
        };
      case "RETURN_STOCK":
        return {
          label: "Returned Stock",
          classes: "bg-teal-500/10 text-teal-400 border-teal-500/20",
          icon: ArrowDownLeft,
        };
      case "ADJUSTMENT_ADD":
        return {
          label: "Adjustment (Surplus)",
          classes: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
          icon: ArrowDownLeft,
        };
      case "ADJUSTMENT_SUBTRACT":
        return {
          label: "Adjustment (Deduction)",
          classes: "bg-amber-500/10 text-amber-400 border-amber-500/20",
          icon: ArrowRightLeft,
        };
      case "OPENING_BALANCE":
        return {
          label: "Opening Balance",
          classes: "bg-purple-500/10 text-purple-400 border-purple-500/20",
          icon: ArrowDownLeft,
        };
      case "SALE_COUNTER":
        return {
          label: "Counter Sale",
          classes: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
          icon: ArrowUpRight,
        };
      case "SALE_VEHICLE":
        return {
          label: "Vehicle Route Sale",
          classes: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
          icon: ArrowUpRight,
        };
      case "LOAD_VEHICLE":
        return {
          label: "Vehicle Load",
          classes: "bg-orange-500/10 text-orange-400 border-orange-500/20",
          icon: ArrowUpRight,
        };
      case "UNLOAD_VEHICLE":
        return {
          label: "Vehicle Unload",
          classes: "bg-teal-500/10 text-teal-400 border-teal-500/20",
          icon: ArrowDownLeft,
        };
      default:
        return {
          label: type,
          classes: "bg-slate-500/10 text-slate-400 border-slate-500/20",
          icon: ArrowRightLeft,
        };
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-slate-900/60 border border-slate-800 backdrop-blur-md rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-slate-400">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Immutable Stock Movement Ledger
            </h4>
            <p className="text-[11px] text-slate-400">
              Audit log of all physical receipts, inter-branch transfers, and
              count adjustments
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={movementType}
            onChange={(e) => {
              setMovementType(e.target.value);
              setPage(1);
            }}
            className="bg-slate-950/60 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-red-500/80"
          >
            <option value="">All Movement Types</option>
            {Object.values(STOCK_MOVEMENT_TYPES).map((type) => (
              <option key={type} value={type}>
                {type.replace(/_/g, " ")}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadMovements}
            disabled={loading}
            className="p-2 bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl transition disabled:opacity-50"
            title="Refresh Movement Logs"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin text-red-400" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={loadMovements}
            className="text-[11px] underline font-bold hover:text-red-300"
          >
            Retry
          </button>
        </div>
      )}

      {/* Movement Table */}
      <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Movement Type</th>
                <th className="py-3 px-4">Beverage Item & SKU</th>
                <th className="py-3 px-4 text-right">Physical Delta</th>
                <th className="py-3 px-4 text-right">Base Quantity Delta</th>
                <th className="py-3 px-4">Route / Location</th>
                <th className="py-3 px-4">Operator & Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <RefreshCw className="w-5 h-5 animate-spin text-red-500" />
                      <span className="text-xs">
                        Loading movement audit trail...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <FileText className="w-8 h-8 text-slate-600" />
                      <span className="text-xs font-semibold text-slate-300">
                        No stock movement logs found
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Stock receipts, transfers, or adjustments will be
                        immutably recorded here.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const badge = getMovementBadge(m.movementType);
                  const Icon = badge.icon;
                  const isInbound = m.quantityDelta > 0;
                  const formattedDate = new Date(m.createdAt).toLocaleString(
                    "en-US",
                    {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    },
                  );

                  return (
                    <tr key={m.id} className="hover:bg-slate-800/30 transition">
                      {/* Timestamp */}
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-500" />
                          <span>{formattedDate}</span>
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.classes}`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{badge.label}</span>
                        </span>
                      </td>

                      {/* Beverage Item & SKU */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">
                          {m.productName || m.variantName || "Beverage Item"}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {m.variantSku || "NO-SKU"}
                        </div>
                      </td>

                      {/* Physical Delta (Crates) */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold font-mono ${
                            isInbound
                              ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                              : "bg-red-500/10 text-red-300 border border-red-500/20"
                          }`}
                        >
                          <Boxes className="w-3 h-3" />
                          <span>
                            {isInbound ? "+" : ""}
                            {m.deltaCrates || 0} cr
                            {m.deltaLooseUnits !== undefined &&
                            m.deltaLooseUnits !== 0
                              ? ` + ${Math.abs(m.deltaLooseUnits)} loose`
                              : ""}
                          </span>
                        </span>
                      </td>

                      {/* Base Unit Delta */}
                      <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap">
                        <span
                          className={
                            isInbound ? "text-emerald-400" : "text-red-400"
                          }
                        >
                          {isInbound ? "+" : ""}
                          {m.quantityDelta.toLocaleString()} btl
                        </span>
                      </td>

                      {/* Route / Location */}
                      <td className="py-3 px-4 text-[11px] text-slate-300 whitespace-nowrap">
                        {m.sourceBranchName && m.destinationBranchName ? (
                          <div className="flex items-center gap-1.5">
                            <span>{m.sourceBranchName}</span>
                            <span className="text-slate-500">→</span>
                            <span className="text-white font-semibold">
                              {m.destinationBranchName}
                            </span>
                          </div>
                        ) : m.sourceBranchName ? (
                          <div className="flex items-center gap-1">
                            <Building className="w-3 h-3 text-slate-500" />
                            <span>From: {m.sourceBranchName}</span>
                          </div>
                        ) : m.destinationBranchName ? (
                          <div className="flex items-center gap-1">
                            <Building className="w-3 h-3 text-slate-500" />
                            <span>To: {m.destinationBranchName}</span>
                          </div>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>

                      {/* Operator & Notes */}
                      <td className="py-3 px-4 text-[11px] text-slate-400 max-w-xs truncate">
                        {m.notes && (
                          <div className="text-slate-300 truncate">
                            {m.notes}
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                          {m.performedByUserName && (
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3" />
                              <span>{m.performedByUserName}</span>
                            </span>
                          )}
                          {m.batchNumber && (
                            <span className="bg-slate-800 px-1 rounded font-mono">
                              Lot: {m.batchNumber}
                            </span>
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

        {/* Pagination Footer */}
        <div className="border-t border-slate-800 bg-slate-950/40 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            Showing{" "}
            <span className="font-semibold text-white">{movements.length}</span>{" "}
            of <span className="font-semibold text-white">{total}</span>{" "}
            movements
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-semibold text-slate-300">
              Page {page} of {totalPages || 1}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
