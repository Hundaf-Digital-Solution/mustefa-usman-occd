"use client";

import React from "react";
import { Truck, Store, Sparkles, Eye } from "lucide-react";

interface AvailableStockBalanceCardProps {
  channel: "VEHICLE" | "BRANCH_COUNTER";
  title: string;
  subtitle: string;
  totalCrates: number;
  totalUnits: number;
  capacityCrates?: number;
  variantCount: number;
  hasPendingHandover?: boolean;
  onViewBreakdown: () => void;
  onReviewPendingDispatch?: () => void;
}

export function AvailableStockBalanceCard({
  channel,
  title,
  subtitle,
  totalCrates,
  totalUnits,
  capacityCrates,
  variantCount,
  hasPendingHandover,
  onViewBreakdown,
  onReviewPendingDispatch,
}: AvailableStockBalanceCardProps) {
  const isVehicle = channel === "VEHICLE";
  const capacityPct =
    capacityCrates && capacityCrates > 0
      ? Math.min(100, Math.round((totalCrates / capacityCrates) * 100))
      : 0;

  return (
    <div
      className={`rounded-3xl p-5 sm:p-6 border transition-all duration-200 shadow-xl ${
        isVehicle
          ? "bg-gradient-to-br from-slate-900 via-indigo-950/30 to-slate-950 border-indigo-500/30 shadow-indigo-950/20"
          : "bg-gradient-to-br from-slate-900 via-amber-950/30 to-slate-950 border-amber-500/30 shadow-amber-950/20"
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        {/* Left Info & Title */}
        <div className="flex items-start sm:items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold shrink-0 shadow-lg ${
              isVehicle
                ? "bg-indigo-500/20 border border-indigo-500/40 text-indigo-400 shadow-indigo-950/40"
                : "bg-amber-500/20 border border-amber-500/40 text-amber-400 shadow-amber-950/40"
            }`}
          >
            {isVehicle ? (
              <Truck className="w-6 h-6" />
            ) : (
              <Store className="w-6 h-6" />
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  isVehicle
                    ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/30"
                    : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                }`}
              >
                {isVehicle
                  ? "Live Mobile Truck Balance"
                  : "Live Counter Sales Balance"}
              </span>

              {hasPendingHandover && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  New Dispatch Pending Acceptance!
                </span>
              )}

              {totalCrates > 0 ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Ready For Sales
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                  Zero Stock
                </span>
              )}
            </div>

            <h2 className="text-lg font-black text-white mt-1">{title}</h2>
            <p className="text-xs text-slate-300">{subtitle}</p>
          </div>
        </div>

        {/* Center/Right Metrics Grid */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl px-4 py-2.5 min-w-[100px]">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">
              Available Crates
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-emerald-400">
              {totalCrates.toLocaleString()}
            </span>
          </div>

          <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl px-4 py-2.5 min-w-[100px]">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">
              Available Units
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-cyan-400">
              {totalUnits.toLocaleString()}
            </span>
          </div>

          <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl px-4 py-2.5 min-w-[85px] hidden sm:block">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">
              Varieties
            </span>
            <span className="text-lg sm:text-xl font-black font-mono text-indigo-400">
              {variantCount} SKUs
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {hasPendingHandover && onReviewPendingDispatch && (
              <button
                type="button"
                onClick={onReviewPendingDispatch}
                className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition flex items-center gap-1.5 shadow-md shadow-amber-950/40 cursor-pointer active:scale-95 animate-pulse"
                title="Review and accept pending stock dispatched from admin"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Review Dispatched Stock</span>
              </button>
            )}

            <button
              type="button"
              onClick={onViewBreakdown}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-md ${
                isVehicle
                  ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-950/40"
                  : "bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View Available Stock ({variantCount})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Capacity Utilization Progress for Vehicles */}
      {isVehicle && capacityCrates && capacityCrates > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-mono">
            <span>
              Payload Utilization:{" "}
              <strong>
                {totalCrates} / {capacityCrates} Crates
              </strong>
            </span>
            <span className="text-emerald-400 font-bold">
              {capacityPct}% Loaded
            </span>
          </div>
          <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                capacityPct > 90 ? "bg-amber-500" : "bg-emerald-500"
              }`}
              style={{ width: `${capacityPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
