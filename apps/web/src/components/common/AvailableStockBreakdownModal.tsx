"use client";

import React, { useState } from "react";
import { Truck, Store, X, Search, CheckCircle2 } from "lucide-react";

export interface StockDisplayItem {
  variantId?: string;
  productName: string;
  variantName?: string;
  packagingType?: string;
  crates: number;
  looseUnits: number;
  totalUnits: number;
  unitsPerCrate?: number;
  unitPrice?: string | number;
}

interface AvailableStockBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  channel: "VEHICLE" | "BRANCH_COUNTER";
  items: StockDisplayItem[];
  capacityCrates?: number;
}

export function AvailableStockBreakdownModal({
  isOpen,
  onClose,
  title,
  subtitle,
  channel,
  items,
  capacityCrates,
}: AvailableStockBreakdownModalProps) {
  const [search, setSearch] = useState("");

  if (!isOpen) return null;

  const totalCrates = items.reduce(
    (sum, it) => sum + (Number(it.crates) || 0),
    0,
  );
  const totalUnits = items.reduce(
    (sum, it) => sum + (Number(it.totalUnits) || 0),
    0,
  );
  const totalValue = items.reduce((sum, it) => {
    const price =
      typeof it.unitPrice === "number"
        ? it.unitPrice
        : parseFloat(String(it.unitPrice || "0")) || 0;
    return sum + it.totalUnits * price;
  }, 0);

  const filtered = items.filter((it) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      it.productName.toLowerCase().includes(q) ||
      (it.variantName && it.variantName.toLowerCase().includes(q)) ||
      (it.packagingType && it.packagingType.toLowerCase().includes(q))
    );
  });

  const isVehicle = channel === "VEHICLE";

  return (
    <div className="w-full bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200 my-4">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-slate-950 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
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
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                  isVehicle
                    ? "bg-indigo-500/20 text-indigo-400 border-indigo-500/30"
                    : "bg-amber-500/20 text-amber-400 border-amber-500/30"
                }`}
              >
                {isVehicle
                  ? "Mobile Route Truck Stock"
                  : "Walk-in Counter Stock"}
              </span>
              {capacityCrates && capacityCrates > 0 && (
                <span className="text-[11px] text-slate-400 font-mono">
                  Capacity: {capacityCrates} Crates
                </span>
              )}
            </div>
            <h2 className="text-lg font-black text-white mt-1">{title}</h2>
            <p className="text-xs text-slate-300">{subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Top Summary Metrics */}
      <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5">
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Total Crates
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-emerald-400 mt-0.5">
              {totalCrates.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5">
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Total Bottles
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-cyan-400 mt-0.5">
              {totalUnits.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5">
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Varieties
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-indigo-400 mt-0.5">
              {items.length} SKUs
            </div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5">
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Stock Valuation
            </span>
            <div className="text-sm sm:text-base font-black font-mono text-amber-400 mt-1">
              {totalValue > 0
                ? `ETB ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : "N/A"}
            </div>
          </div>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search product variant by name or packaging..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
          />
        </div>

        {/* Product Items Table */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/80">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {items.length === 0
                ? "No products currently in stock."
                : "No products matched your search."}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const uPrice =
                typeof item.unitPrice === "number"
                  ? item.unitPrice
                  : parseFloat(String(item.unitPrice || "0")) || 0;
              const crtPrice = uPrice * (item.unitsPerCrate || 24);

              return (
                <div
                  key={idx}
                  className="p-3.5 sm:px-4 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate flex items-center gap-2">
                      <span>{item.productName}</span>
                      <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
                        {item.packagingType || "RGB"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      {item.unitsPerCrate || 24} pcs/crate •{" "}
                      {item.totalUnits.toLocaleString()} total units
                      {uPrice > 0 &&
                        ` • ETB ${uPrice.toFixed(2)} / unit (${crtPrice.toFixed(2)} / crt)`}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-1.5 justify-end">
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-black text-sm">
                        {item.crates} crt
                      </span>
                      {item.looseUnits > 0 && (
                        <span className="text-[11px] font-mono text-slate-400">
                          +{item.looseUnits} pcs
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Real-time available sellable balance</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition"
        >
          Close
        </button>
      </div>
    </div>
  );
}
