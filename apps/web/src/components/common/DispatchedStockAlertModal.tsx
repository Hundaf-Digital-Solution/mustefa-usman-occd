"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Sparkles,
  Truck,
  Boxes,
  X,
  PackageCheck,
  Clock,
} from "lucide-react";
import { type StockHandoverItem } from "@/lib/stock-handover";

interface DispatchedStockAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  pendingHandover: StockHandoverItem | null;
  onAccept: (id: string) => void;
  onDispute: (id: string, reason: string) => void;
  roleLabel: "Delivery Driver" | "Counter Sales";
}

export function DispatchedStockAlertModal({
  isOpen,
  onClose,
  pendingHandover,
  onAccept,
  onDispute,
  roleLabel,
}: DispatchedStockAlertModalProps) {
  const [showDispute, setShowDispute] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [accepting, setAccepting] = useState(false);

  if (!isOpen || !pendingHandover) return null;

  const isMidDay = pendingHandover.type === "MIDDAY_TOPUP";
  const isDriver = roleLabel === "Delivery Driver";

  const handleConfirm = () => {
    setAccepting(true);
    try {
      onAccept(pendingHandover.id);
      onClose();
    } finally {
      setAccepting(false);
    }
  };

  const handleDisputeSubmit = () => {
    if (!disputeReason.trim()) return;
    onDispute(pendingHandover.id, disputeReason.trim());
    setShowDispute(false);
    setDisputeReason("");
    onClose();
  };

  return (
    <div className="w-full bg-slate-900/95 border-2 border-amber-500/50 rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-3 duration-300 my-2">
      {/* On-Page Alert Header */}
      <div className="bg-gradient-to-r from-amber-500/20 via-slate-900 to-slate-900 p-5 sm:p-6 border-b border-slate-800 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center font-bold shrink-0 shadow-lg shadow-amber-950/40">
            {isDriver ? (
              <Truck className="w-6 h-6" />
            ) : (
              <Boxes className="w-6 h-6" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                {isMidDay
                  ? "Mid-Day Top-Up Dispatched"
                  : "Morning Staging Dispatched"}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                {pendingHandover.handoverNumber}
              </span>
            </div>
            <h2 className="text-lg font-black text-white mt-1">
              New Product Stock Dispatched from Admin!
            </h2>
            <p className="text-xs text-slate-300">
              Dispatched by{" "}
              <strong className="text-white">
                {pendingHandover.dispatchedBy}
              </strong>{" "}
              to{" "}
              <strong className="text-amber-300">
                {isDriver
                  ? pendingHandover.vehiclePlate || "Delivery Truck"
                  : "Depot Counter Staging"}
              </strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          title="Review Later"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Modal Body: Metrics & Items */}
      <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
        {/* Summary Metric Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Total Crates
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-amber-400 mt-0.5">
              {pendingHandover.totalCrates}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Total Bottle Units
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-cyan-400 mt-0.5">
              {pendingHandover.totalUnits.toLocaleString()}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 bg-slate-950/80 border border-slate-800 rounded-2xl p-3 text-center flex flex-col justify-center">
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Dispatched At
            </span>
            <div className="text-sm font-bold font-mono text-slate-200 mt-0.5 flex items-center justify-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {pendingHandover.dispatchedAt}
            </div>
          </div>
        </div>

        {pendingHandover.notes && (
          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3 text-xs text-slate-300">
            <strong className="text-slate-400">Dispatch Notes:</strong>{" "}
            {pendingHandover.notes}
          </div>
        )}

        {/* Itemized Table */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Boxes className="w-3.5 h-3.5 text-amber-400" />
            <span>Beverage Products Dispatched:</span>
          </h3>

          <div className="bg-slate-950/90 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/80">
            {pendingHandover.items.map((item, idx) => (
              <div
                key={idx}
                className="p-3 sm:px-4 flex items-center justify-between text-xs gap-3"
              >
                <div>
                  <div className="font-bold text-white">{item.productName}</div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    Packaging: {item.packagingType || "RGB"} • Units per Crate:{" "}
                    {Math.round(item.totalUnits / (item.crates || 1))} pcs
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 font-mono font-black text-sm">
                    {item.crates} crt
                  </span>
                  {item.looseUnits > 0 && (
                    <span className="ml-1 text-[11px] text-slate-400 font-mono">
                      +{item.looseUnits} pcs
                    </span>
                  )}
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    {item.totalUnits} total bottles
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Discrepancy report box */}
        {showDispute && (
          <div className="bg-slate-950 border border-amber-500/40 rounded-2xl p-4 space-y-3 animate-in fade-in duration-150">
            <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" />
              <span>Specify Discrepancy to Warehouse Dispatcher:</span>
            </div>
            <textarea
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="e.g. Received 10 fewer crates than listed, or broken bottles observed during dock handover..."
              className="w-full bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-xl p-3 text-xs text-white placeholder-slate-500 outline-none transition"
              rows={3}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDispute(false)}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDisputeSubmit}
                disabled={!disputeReason.trim()}
                className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold transition"
              >
                Submit Discrepancy Report
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Footer Actions */}
      <div className="bg-slate-950 p-4 sm:p-5 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowDispute(!showDispute)}
          className="text-xs text-slate-400 hover:text-amber-400 transition flex items-center gap-1.5 order-2 sm:order-1"
        >
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Discrepancy in crate count?</span>
        </button>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end order-1 sm:order-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            Review Later
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={accepting}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-lg shadow-emerald-950/60 transition cursor-pointer flex items-center gap-2 active:scale-95 hover:shadow-emerald-600/30"
          >
            <PackageCheck className="w-4 h-4 text-emerald-100" />
            <span>
              Confirm & Accept Stock (+{pendingHandover.totalCrates} Crates)
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
