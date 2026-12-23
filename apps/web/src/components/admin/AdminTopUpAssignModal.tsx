"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Zap,
  Truck,
  Store,
  Clock,
  Send,
  Boxes,
  MessageSquare,
  XCircle,
} from "lucide-react";
import {
  type StockHandoverItem,
  type StockHandoverLineItem,
  assignAndDispatchTopUpRequest,
  rejectStaffTopUpRequest,
} from "@/lib/stock-handover";
import { useToast } from "@/lib/toast-context";

interface AdminTopUpAssignModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: StockHandoverItem | null;
  adminName: string;
  onSuccess?: () => void;
  inline?: boolean;
}

export function AdminTopUpAssignModal({
  isOpen,
  onClose,
  request,
  adminName,
  onSuccess,
  inline = false,
}: AdminTopUpAssignModalProps) {
  const toast = useToast();
  const [items, setItems] = useState<StockHandoverLineItem[]>([]);
  const [adminNote, setAdminNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (request) {
      setItems(
        request.items.map((it) => ({
          ...it,
          crates: it.crates || 0,
          looseUnits: it.looseUnits || 0,
          totalUnits: (it.crates || 0) * 24 + (it.looseUnits || 0),
        })),
      );
      setAdminNote(
        `Approved by ${adminName}. Staged for ${
          request.channel === "BRANCH_COUNTER"
            ? "Counter Retail Bay #1"
            : `Truck ${request.vehiclePlate || "Payload"}`
        }.`,
      );
      setIsRejecting(false);
      setRejectReason("");
    }
  }, [request, adminName]);

  if (!isOpen || !request) return null;

  const isCounter = request.channel === "BRANCH_COUNTER";
  const totalCrates = items.reduce((sum, it) => sum + (it.crates || 0), 0);
  const totalUnits = items.reduce(
    (sum, it) => sum + (it.crates || 0) * 24 + (it.looseUnits || 0),
    0,
  );

  const handleCrateChange = (idx: number, crates: number) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const c = Math.max(0, crates);
        return {
          ...it,
          crates: c,
          totalUnits: c * 24 + (it.looseUnits || 0),
        };
      }),
    );
  };

  const handleDispatch = () => {
    if (totalCrates <= 0) {
      toast.error("Please assign at least 1 crate for dispatch.");
      return;
    }

    setSubmitting(true);
    try {
      const updated = assignAndDispatchTopUpRequest(request.id, {
        items,
        adminNote: adminNote.trim(),
        adminName,
      });

      if (updated) {
        toast.success(
          `Mid-day top-up assigned & dispatched! +${totalCrates} crates sent to ${request.recipientName}. Pop-up notification sent to their dashboard.`,
        );
        onSuccess?.();
        onClose();
      }
    } catch {
      toast.error("Failed to assign & dispatch top-up");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = () => {
    if (!rejectReason.trim()) {
      toast.error(
        "Please provide a reason for rejecting this replenishment request.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = rejectStaffTopUpRequest(
        request.id,
        rejectReason.trim(),
        adminName,
      );
      if (updated) {
        toast.success(
          `Replenishment request rejected. Staff has been notified.`,
        );
        onSuccess?.();
        onClose();
      }
    } catch {
      toast.error("Failed to reject request");
    } finally {
      setSubmitting(false);
    }
  };

  const panel = (
    <div
      className={`bg-slate-900 border ${
        inline ? "border-amber-500/40 my-4" : "border-slate-800 my-6 max-w-2xl"
      } rounded-3xl shadow-2xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-gradient-to-r from-amber-500/10 via-transparent to-transparent">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-950/40">
            <Zap className="w-5 h-5 fill-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 uppercase tracking-wider font-mono">
                {request.handoverNumber}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] text-slate-400 font-mono">
                {request.requestedAt || "Requested Today"}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-white mt-0.5">
              Assign & Dispatch Mid-Day Top-Up Stock
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
        {/* Target Staff & Channel Banner */}
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isCounter
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  : "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
              }`}
            >
              {isCounter ? (
                <Store className="w-5 h-5" />
              ) : (
                <Truck className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <span>{request.recipientName}</span>
                <span className="text-slate-600">•</span>
                <span className="text-xs text-slate-400 font-normal">
                  {isCounter ? "Counter Retail Staff" : "Route Delivery Driver"}
                </span>
              </div>
              <div className="text-xs text-slate-400 font-mono mt-0.5">
                Target:{" "}
                <strong className="text-slate-200">
                  {isCounter
                    ? "Retail Counter Bay"
                    : `Truck Plate ${request.vehiclePlate || "N/A"}`}
                </strong>
                {" • "}
                <span>{request.branchName || "Regional Depot"}</span>
              </div>
            </div>
          </div>

          <div className="text-right self-end sm:self-center shrink-0">
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 font-mono">
              <Clock className="w-3 h-3" /> Awaiting Admin Assignment
            </span>
          </div>
        </div>

        {/* Staff's note/message */}
        {request.notes && (
          <div className="text-xs text-slate-300 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 flex items-start gap-2.5">
            <MessageSquare className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                Staff Request Note:
              </span>
              <span>{request.notes}</span>
            </div>
          </div>
        )}

        {/* Requested Items & Adjustments */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Boxes className="w-3.5 h-3.5 text-amber-400" />
              <span>Requested Beverage Quantities & Admin Allocation</span>
            </label>
            <span className="text-xs text-slate-400">
              You can adjust assigned crate quantities
            </span>
          </div>

          <div className="space-y-2">
            {items.map((it, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">
                    {it.productName}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold">
                      {it.packagingType || "RGB"}
                    </span>
                    <span>Total Units: {it.crates * 24} Bottles</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  <div className="text-right">
                    <div className="text-[9px] uppercase font-bold text-slate-500">
                      Requested
                    </div>
                    <div className="text-xs font-bold text-slate-400 font-mono">
                      {request.items[idx]?.crates || it.crates} crt
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleCrateChange(idx, it.crates - 1)}
                      disabled={it.crates <= 0}
                      className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-white flex items-center justify-center font-bold text-sm cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="0"
                      value={it.crates}
                      onChange={(e) =>
                        handleCrateChange(idx, parseInt(e.target.value) || 0)
                      }
                      className="w-14 text-center bg-transparent text-sm font-bold text-amber-400 font-mono focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleCrateChange(idx, it.crates + 1)}
                      className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center font-bold text-sm cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-xs font-bold text-slate-400 font-mono">
                    Crates
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Total Staging summary */}
          <div className="p-3.5 bg-gradient-to-r from-amber-500/10 via-slate-950 to-slate-950 rounded-2xl border border-amber-500/20 flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">
                Total Stock to Dispatch
              </div>
              <div className="text-base sm:text-lg font-black text-amber-400 font-mono">
                +{totalCrates} Crates ({totalUnits} Units)
              </div>
            </div>
            <div className="text-xs text-slate-400 font-mono">
              {items.length} Beverage Lines
            </div>
          </div>
        </div>

        {/* Admin Dispatch Note */}
        {!isRejecting ? (
          <div>
            <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">
              Depot Admin Dispatch Instructions / Loading Dock
            </label>
            <input
              type="text"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="e.g. Staged at Loading Dock #2. Physical crate count checked."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-2">
            <label className="block text-[11px] font-bold text-rose-400 uppercase tracking-wider">
              Reason for Rejection
            </label>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Central warehouse stock depleted. Next replenishment arrives at 4 PM."
              className="w-full bg-slate-950 border border-rose-500/30 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
            />
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-6 py-4 border-t border-slate-800 bg-slate-950 flex flex-col sm:flex-row items-center justify-between gap-3">
        {!isRejecting ? (
          <>
            <button
              type="button"
              onClick={() => setIsRejecting(true)}
              className="text-xs text-rose-400 hover:text-rose-300 font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <XCircle className="w-4 h-4" />
              <span>Reject Request</span>
            </button>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || totalCrates <= 0}
                onClick={handleDispatch}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 text-xs font-black transition shadow-lg shadow-amber-950/40 cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submitting
                    ? "Dispatching..."
                    : `Assign & Dispatch (+${totalCrates} Crates)`}
                </span>
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-3 w-full">
            <button
              type="button"
              onClick={() => setIsRejecting(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Back to Assignment
            </button>
            <button
              type="button"
              disabled={submitting || !rejectReason.trim()}
              onClick={handleReject}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition shadow-lg shadow-rose-950/40 cursor-pointer active:scale-95 disabled:opacity-50"
            >
              Confirm Rejection
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (inline) {
    return panel;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto">
      {panel}
    </div>
  );
}
