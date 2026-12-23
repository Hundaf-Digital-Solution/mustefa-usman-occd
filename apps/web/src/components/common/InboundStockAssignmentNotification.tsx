"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Truck,
  Boxes,
} from "lucide-react";
import { type StockHandoverItem } from "@/lib/stock-handover";

interface InboundStockAssignmentNotificationProps {
  pendingHandover: StockHandoverItem | null;
  onAccept: (id: string) => void;
  onDispute: (id: string, reason: string) => void;
  roleLabel: "Delivery Driver" | "Counter Sales";
}

export function InboundStockAssignmentNotification({
  pendingHandover,
  onAccept,
  onDispute,
  roleLabel,
}: InboundStockAssignmentNotificationProps) {
  const [showDispute, setShowDispute] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");

  if (!pendingHandover) return null;

  const isMidDay = pendingHandover.type === "MIDDAY_TOPUP";

  const handleDisputeSubmit = () => {
    if (!disputeReason.trim()) return;
    onDispute(pendingHandover.id, disputeReason.trim());
    setShowDispute(false);
    setDisputeReason("");
  };

  return (
    <div className="bg-gradient-to-r from-amber-500/15 via-slate-900 to-slate-950 border-2 border-amber-500/50 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-4 duration-300">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center font-bold shrink-0 shadow-lg shadow-amber-950/40">
            {roleLabel === "Delivery Driver" ? (
              <Truck className="w-6 h-6" />
            ) : (
              <Boxes className="w-6 h-6" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {isMidDay
                  ? "Inbound Mid-Day Top-Up Ready"
                  : "Inbound Stock Assignment Ready"}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {pendingHandover.handoverNumber}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                +{pendingHandover.totalCrates} Crates (
                {pendingHandover.totalUnits} Units)
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Zero Approval Wait
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Dispatched by{" "}
              <strong className="text-white">
                {pendingHandover.dispatchedBy}
              </strong>{" "}
              at {pendingHandover.dispatchedAt}. Verify physical crates and
              confirm below to begin selling immediately.
            </p>
            {pendingHandover.adminResponseNote && (
              <div className="mt-2 p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
                <span className="font-bold text-amber-400">
                  Admin Response:
                </span>
                <span>{pendingHandover.adminResponseNote}</span>
              </div>
            )}
          </div>
        </div>

        {/* 1-Click Direct Confirmation Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onAccept(pendingHandover.id)}
            className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-lg shadow-emerald-950/60 transition cursor-pointer flex items-center gap-2 active:scale-95 hover:shadow-emerald-600/30"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-100" />
            <span>
              Confirm & Start Working (+{pendingHandover.totalCrates} Crates)
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowDispute(!showDispute)}
            className="px-3.5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
          >
            <AlertCircle className="w-4 h-4 text-amber-400" />
            <span>Dispute</span>
          </button>
        </div>
      </div>

      {/* Itemized Assigned Product Breakdown */}
      {pendingHandover.items && pendingHandover.items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-3 border-t border-slate-800/80">
          {pendingHandover.items.map((it, idx) => (
            <div
              key={idx}
              className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-2.5 flex items-center justify-between text-xs"
            >
              <div className="truncate pr-2">
                <div className="text-white font-medium truncate">
                  {it.productName}
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  {it.packagingType || "RGB"} • {it.totalUnits} Units
                </div>
              </div>
              <span className="text-amber-400 font-bold font-mono shrink-0">
                {it.crates} crt
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Inline Dispute Feedback Box */}
      {showDispute && (
        <div className="bg-slate-950 border border-amber-500/30 rounded-2xl p-4 space-y-3 animate-in fade-in duration-150">
          <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>
              Report Staging Crate Discrepancy to Warehouse Dispatcher:
            </span>
          </div>
          <textarea
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            placeholder="e.g. Crate count mismatch on loading dock, damaged crate noticed during loading..."
            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            rows={2}
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDispute(false)}
              className="px-3 py-1.5 rounded-xl text-slate-400 hover:text-white text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDisputeSubmit}
              disabled={!disputeReason.trim()}
              className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
            >
              Submit Discrepancy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
