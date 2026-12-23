"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowRightLeft,
  Truck,
  CheckCircle2,
  Clock,
  Ban,
  Eye,
  Send,
  Download,
  AlertTriangle,
  Boxes,
  RefreshCw,
  X,
} from "lucide-react";
import { fetchApiWithResponse } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  type StockTransferDto,
  STOCK_TRANSFER_STATUS,
  type StockTransferStatus,
} from "@occd/contracts";
import { SYSTEM_ROLES } from "@occd/config";

interface StockTransferListTableProps {
  branchId?: string;
  onViewDetails: (transfer: StockTransferDto) => void;
  onApprove: (transfer: StockTransferDto) => void;
  onDispatch: (transfer: StockTransferDto) => void;
  onReceive: (transfer: StockTransferDto) => void;
  onCancel: (transfer: StockTransferDto) => void;
  onCreateNew: () => void;
  refreshTrigger?: number;
}

export function StockTransferListTable({
  branchId,
  onViewDetails,
  onApprove,
  onDispatch,
  onReceive,
  onCancel,
  onCreateNew,
  refreshTrigger,
}: StockTransferListTableProps) {
  const { accessToken, user, branch } = useAuth();
  const isSuperAdmin = user?.role === SYSTEM_ROLES.SUPER_ADMIN;

  const [transfers, setTransfers] = useState<StockTransferDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Pagination
  const [page, setPage] = useState(1);
  const limit = 15;
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadTransfers = useCallback(async () => {
    if (!accessToken) return;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (branchId) params.set("branchId", branchId);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      params.set("page", page.toString());
      params.set("limit", limit.toString());

      const res = await fetchApiWithResponse<StockTransferDto[]>(
        `/inventory/transfers?${params.toString()}`,
        {},
        accessToken,
      );

      setTransfers(res.data || []);
      if (res.meta?.pagination) {
        setTotal(res.meta.pagination.total);
        setTotalPages(res.meta.pagination.totalPages);
      } else {
        setTotal((res.data || []).length);
        setTotalPages(1);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load stock transfers";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, branchId, statusFilter, page]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers, refreshTrigger]);

  const filteredTransfers = transfers.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      t.transferNumber?.toLowerCase().includes(q) ||
      (t.sourceBranchName && t.sourceBranchName.toLowerCase().includes(q)) ||
      (t.destinationBranchName &&
        t.destinationBranchName.toLowerCase().includes(q)) ||
      (t.vehiclePlateNumber &&
        t.vehiclePlateNumber.toLowerCase().includes(q)) ||
      (t.driverName && t.driverName.toLowerCase().includes(q)) ||
      (t.notes && t.notes.toLowerCase().includes(q))
    );
  });

  const getStatusBadge = (status: StockTransferStatus) => {
    switch (status) {
      case STOCK_TRANSFER_STATUS.IN_TRANSIT:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 animate-pulse">
            <Truck className="w-3.5 h-3.5" />
            In-Transit
          </span>
        );
      case STOCK_TRANSFER_STATUS.REQUESTED:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Clock className="w-3.5 h-3.5" />
            Requested
          </span>
        );
      case STOCK_TRANSFER_STATUS.APPROVED:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Approved
          </span>
        );
      case STOCK_TRANSFER_STATUS.RECEIVED:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Received
          </span>
        );
      case STOCK_TRANSFER_STATUS.CANCELLED:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <Ban className="w-3.5 h-3.5" />
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-500/15 text-zinc-400 border border-zinc-500/30">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
      {/* Header & Filter Controls */}
      <div className="p-4 border-b border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "ALL", label: "All Transfers" },
            { id: STOCK_TRANSFER_STATUS.IN_TRANSIT, label: "🚚 In-Transit" },
            { id: STOCK_TRANSFER_STATUS.REQUESTED, label: "Requested" },
            { id: STOCK_TRANSFER_STATUS.APPROVED, label: "Approved" },
            { id: STOCK_TRANSFER_STATUS.RECEIVED, label: "Received" },
            { id: STOCK_TRANSFER_STATUS.CANCELLED, label: "Cancelled" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === tab.id
                  ? "bg-amber-500 text-zinc-950 shadow-md font-semibold"
                  : "bg-zinc-800/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Search transfer #, route, plate..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 pl-9 pr-4 py-1.5 rounded-lg text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-amber-500/50 w-56 sm:w-64"
            />
          </div>

          {(searchQuery || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("ALL");
                setPage(1);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 border border-dashed border-zinc-700 hover:border-zinc-500 text-zinc-400 hover:text-zinc-200 rounded-lg text-xs font-medium transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => loadTransfers()}
            disabled={loading}
            className="p-2 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors border border-zinc-800"
            title="Refresh transfers"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={onCreateNew}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-lg text-xs font-semibold transition-all shadow-md shrink-0"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            New Transfer
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-rose-500/10 border-b border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Transfers Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-zinc-300">
          <thead className="bg-zinc-950/60 text-zinc-400 uppercase tracking-wider font-semibold border-b border-zinc-800">
            <tr>
              <th className="py-3 px-4">Transfer #</th>
              <th className="py-3 px-4">Route (Origin → Destination)</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Fleet / Driver</th>
              <th className="py-3 px-4 text-right">Items & Crates</th>
              <th className="py-3 px-4 text-right">Breakage</th>
              <th className="py-3 px-4">Timeline</th>
              <th className="py-3 px-4 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60">
            {loading && transfers.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-zinc-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
                    <span>Loading inter-branch transfers...</span>
                  </div>
                </td>
              </tr>
            ) : filteredTransfers.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-zinc-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Boxes className="w-8 h-8 text-zinc-600" />
                    <span className="font-medium">
                      No stock transfers found
                    </span>
                    <span className="text-zinc-600 text-xs">
                      Try adjusting filters or click &quot;New Transfer&quot; to
                      create an inter-branch transfer order.
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              filteredTransfers.map((transfer) => {
                const totalCrates = Math.floor(
                  (transfer.totalRequestedUnits || 0) / 24,
                );
                const effectiveBranchId =
                  branchId || branch?.id || user?.branchId;
                const isOriginBranch =
                  effectiveBranchId === transfer.sourceBranchId;
                const isDestBranch =
                  effectiveBranchId === transfer.destinationBranchId;
                const canManage =
                  isSuperAdmin || isOriginBranch || isDestBranch;

                return (
                  <tr
                    key={transfer.id}
                    className="hover:bg-zinc-800/40 transition-colors group"
                  >
                    {/* Transfer # */}
                    <td className="py-3.5 px-4 font-mono font-medium text-amber-400">
                      {transfer.transferNumber}
                    </td>

                    {/* Route */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-zinc-200">
                          {transfer.sourceBranchName || "Source Depot"}
                        </span>
                        <ArrowRightLeft className="w-3 h-3 text-zinc-500 shrink-0" />
                        <span className="font-medium text-amber-400">
                          {transfer.destinationBranchName ||
                            "Destination Depot"}
                        </span>
                      </div>
                      {transfer.notes && (
                        <p className="text-[11px] text-zinc-500 truncate max-w-[200px] mt-0.5">
                          {transfer.notes}
                        </p>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      {getStatusBadge(transfer.status)}
                    </td>

                    {/* Fleet / Driver */}
                    <td className="py-3.5 px-4">
                      {transfer.vehiclePlateNumber || transfer.driverName ? (
                        <div className="flex flex-col">
                          <span className="font-mono text-zinc-200 font-medium">
                            {transfer.vehiclePlateNumber || "Unassigned Truck"}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {transfer.driverName || "Driver Unassigned"}
                          </span>
                        </div>
                      ) : (
                        <span className="text-zinc-500 italic">
                          Pending Assignment
                        </span>
                      )}
                    </td>

                    {/* Items & Crates */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-semibold text-zinc-100">
                        {transfer.items.length}{" "}
                        {transfer.items.length === 1 ? "variant" : "variants"}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {transfer.status === STOCK_TRANSFER_STATUS.RECEIVED
                          ? `${Math.floor((transfer.totalReceivedUnits || 0) / 24)} crates rec'd`
                          : `${totalCrates} crates req'd`}
                      </div>
                    </td>

                    {/* Breakage */}
                    <td className="py-3.5 px-4 text-right">
                      {transfer.status === STOCK_TRANSFER_STATUS.RECEIVED ? (
                        (transfer.totalDamagedUnits || 0) > 0 ? (
                          <span className="inline-flex items-center gap-1 text-rose-400 font-semibold text-xs">
                            <AlertTriangle className="w-3 h-3" />
                            {transfer.totalDamagedUnits} bottles
                          </span>
                        ) : (
                          <span className="text-emerald-400 font-medium text-xs">
                            0 breakage
                          </span>
                        )
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>

                    {/* Timeline */}
                    <td className="py-3.5 px-4">
                      <div className="text-[11px] text-zinc-400">
                        {new Date(transfer.createdAt).toLocaleDateString()}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {transfer.requestedByUserName || "System"}
                      </div>
                    </td>

                    {/* Action Buttons */}
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* View Details Button */}
                        <button
                          type="button"
                          onClick={() => onViewDetails(transfer)}
                          className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded transition-colors"
                          title="View Manifest Details & Timeline"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Approve Button (when REQUESTED) */}
                        {transfer.status === STOCK_TRANSFER_STATUS.REQUESTED &&
                          canManage && (
                            <button
                              type="button"
                              onClick={() => onApprove(transfer)}
                              className="px-2 py-1 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/40 rounded text-[11px] font-semibold transition-colors"
                              title="Approve transfer order"
                            >
                              Approve
                            </button>
                          )}

                        {/* Dispatch Button (when APPROVED or REQUESTED) */}
                        {(transfer.status === STOCK_TRANSFER_STATUS.APPROVED ||
                          transfer.status ===
                            STOCK_TRANSFER_STATUS.REQUESTED) &&
                          canManage && (
                            <button
                              type="button"
                              onClick={() => onDispatch(transfer)}
                              className="px-2 py-1 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-400 border border-indigo-500/40 rounded text-[11px] font-semibold transition-colors flex items-center gap-1"
                              title="Dispatch onto truck into IN_TRANSIT"
                            >
                              <Send className="w-3 h-3" />
                              Dispatch
                            </button>
                          )}

                        {/* Receive Button (when IN_TRANSIT) */}
                        {transfer.status === STOCK_TRANSFER_STATUS.IN_TRANSIT &&
                          (isSuperAdmin || isDestBranch) && (
                            <button
                              type="button"
                              onClick={() => onReceive(transfer)}
                              className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/40 rounded text-[11px] font-semibold transition-colors flex items-center gap-1 animate-pulse"
                              title="Confirm receipt at destination and log transit breakage"
                            >
                              <Download className="w-3 h-3" />
                              Receive
                            </button>
                          )}

                        {/* Cancel Button (when not yet dispatched or received) */}
                        {(transfer.status === STOCK_TRANSFER_STATUS.REQUESTED ||
                          transfer.status === STOCK_TRANSFER_STATUS.APPROVED) &&
                          canManage && (
                            <button
                              type="button"
                              onClick={() => onCancel(transfer)}
                              className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 rounded transition-colors"
                              title="Cancel transfer order"
                            >
                              <Ban className="w-3.5 h-3.5" />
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

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="p-3 border-t border-zinc-800 bg-zinc-950/40 flex items-center justify-between text-xs text-zinc-400">
          <div>
            Showing{" "}
            <span className="font-semibold text-zinc-200">
              {(page - 1) * limit + 1}
            </span>{" "}
            to{" "}
            <span className="font-semibold text-zinc-200">
              {Math.min(page * limit, total)}
            </span>{" "}
            of <span className="font-semibold text-zinc-200">{total}</span>{" "}
            transfers
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded hover:bg-zinc-800 disabled:opacity-30 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-medium">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 rounded hover:bg-zinc-800 disabled:opacity-30 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
