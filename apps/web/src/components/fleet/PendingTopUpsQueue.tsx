"use client";

import React, { useState, useEffect } from "react";
import {
  Zap,
  Check,
  Truck,
  AlertCircle,
  Clock,
  Send,
  User,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { STOCK_ALLOCATION_STATUS } from "@occd/config";
import { type StockAllocationRequestDto } from "@occd/contracts";

interface PendingTopUpsQueueProps {
  branchId: string;
  token: string | null;
  refreshKey: number;
  onActionComplete: () => void;
}

export function PendingTopUpsQueue({
  branchId,
  token,
  refreshKey,
  onActionComplete,
}: PendingTopUpsQueueProps) {
  const [allocations, setAllocations] = useState<StockAllocationRequestDto[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !branchId) return;

    const loadAllocations = async () => {
      setLoading(true);
      try {
        const res = await fetchApi<
          { data: StockAllocationRequestDto[] } | StockAllocationRequestDto[]
        >(`/fleet/allocations?branchId=${branchId}`, {}, token);
        const list = Array.isArray(res) ? res : res.data || [];
        // Filter pending (REQUESTED or APPROVED waiting for dispatch)
        const pending = list.filter(
          (a) =>
            a.status === STOCK_ALLOCATION_STATUS.REQUESTED ||
            a.status === STOCK_ALLOCATION_STATUS.APPROVED,
        );
        setAllocations(pending);
      } catch (err: unknown) {
        console.error("Failed to load top-up allocations:", err);
      } finally {
        setLoading(false);
      }
    };

    loadAllocations();
  }, [token, branchId, refreshKey]);

  const handleApprove = async (id: string) => {
    if (!token) return;
    setProcessingId(id);
    setActionError(null);
    try {
      await fetchApi(
        `/fleet/allocations/${id}/approve`,
        {
          method: "POST",
          body: JSON.stringify({ notes: "Approved by depot management" }),
        },
        token,
      );
      onActionComplete();
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Failed to approve allocation",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleDispatch = async (id: string) => {
    if (!token) return;
    setProcessingId(id);
    setActionError(null);
    try {
      await fetchApi(
        `/fleet/allocations/${id}/dispatch`,
        {
          method: "POST",
          body: JSON.stringify({ notes: "Dispatched from warehouse depot" }),
        },
        token,
      );
      onActionComplete();
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Failed to dispatch allocation",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    if (!token || !rejectionReason.trim()) {
      setActionError(
        "Please provide a reason for rejecting the top-up request",
      );
      return;
    }
    setProcessingId(id);
    setActionError(null);
    try {
      await fetchApi(
        `/fleet/allocations/${id}/reject`,
        {
          method: "POST",
          body: JSON.stringify({ rejectionReason: rejectionReason.trim() }),
        },
        token,
      );
      setRejectingId(null);
      setRejectionReason("");
      onActionComplete();
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Failed to reject allocation",
      );
    } finally {
      setProcessingId(null);
    }
  };

  if (allocations.length === 0 && !loading) {
    return null; // Clean: don't take up vertical space if there are no pending requests
  }

  return (
    <div className="mb-6 p-5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 shadow-sm animate-in fade-in duration-150">
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-md shadow-amber-500/20">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Pending Mid-Day Driver Top-Up Requests
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                {allocations.length} Pending
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active route delivery trucks requiring urgent warehouse beverage
              replenishment
            </p>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {allocations.map((alloc) => {
          const isProcessing = processingId === alloc.id;
          const isRejecting = rejectingId === alloc.id;

          return (
            <div
              key={alloc.id}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/40 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {alloc.requestNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        alloc.status === STOCK_ALLOCATION_STATUS.REQUESTED
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-400"
                          : "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-400"
                      }`}
                    >
                      {alloc.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(alloc.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 mb-2 flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <Truck className="w-3 h-3 text-slate-400" />
                    <span className="font-semibold">
                      {alloc.vehiclePlateNumber || alloc.vehicleCode}
                    </span>
                  </span>
                  <span className="flex items-center gap-1">
                    <User className="w-3 h-3 text-slate-400" />
                    <span className="font-semibold">
                      {alloc.driverName || alloc.requestedByUserName}
                    </span>
                  </span>
                </div>

                {/* Requested Items Pill List */}
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 mb-3 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Requested Items: {alloc.totalCrates} Crates (
                    {alloc.totalUnits} Units)
                  </div>
                  {alloc.items?.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between text-xs text-slate-700 dark:text-slate-200"
                    >
                      <span className="font-medium truncate max-w-[200px]">
                        {item.productName
                          ? `${item.productName} (${item.variantName})`
                          : item.variantSku}
                      </span>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0">
                        {item.requestedCrates} crt ({item.requestedTotalUnits}{" "}
                        u)
                      </span>
                    </div>
                  ))}
                </div>

                {alloc.notes && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic mb-3">
                    &ldquo;{alloc.notes}&rdquo;
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              {isRejecting ? (
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <input
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Enter reason for rejection..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-rose-500"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => setRejectingId(null)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleReject(alloc.id)}
                      disabled={isProcessing}
                      className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
                    >
                      Confirm Reject
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => setRejectingId(alloc.id)}
                    disabled={isProcessing}
                    className="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-xs font-semibold transition cursor-pointer"
                  >
                    Reject
                  </button>

                  {alloc.status === STOCK_ALLOCATION_STATUS.REQUESTED && (
                    <button
                      onClick={() => handleApprove(alloc.id)}
                      disabled={isProcessing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve Request
                    </button>
                  )}

                  {alloc.status === STOCK_ALLOCATION_STATUS.APPROVED && (
                    <button
                      onClick={() => handleDispatch(alloc.id)}
                      disabled={isProcessing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Dispatch & Deduct Depot Stock
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
