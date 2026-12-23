"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Zap,
  Plus,
  Minus,
  CheckCircle2,
  ArrowLeft,
  Warehouse,
  Truck,
  Store,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  requestStaffTopUp,
  type StockHandoverItem,
  type StockHandoverLineItem,
} from "@/lib/stock-handover";
import { useToast } from "@/lib/toast-context";

export interface MidDayTopUpFormProps {
  channel: "BRANCH_COUNTER" | "VEHICLE";
  recipientType: "SALES" | "DRIVER";
  recipientName: string;
  recipientId: string;
  branchId: string;
  branchName: string;
  vehiclePlate?: string;
  backUrl?: string;
  onSuccess?: (handover: StockHandoverItem) => void;
}

interface SkuDraft {
  productName: string;
  packagingType: string;
  crates: number;
  unitsPerCrate: number;
}

const AVAILABLE_CATALOG_SKUS = [
  {
    productName: "Coca-Cola Regular 300ml RGB",
    packagingType: "RGB",
    unitsPerCrate: 24,
  },
  {
    productName: "Fanta Orange 300ml RGB",
    packagingType: "RGB",
    unitsPerCrate: 24,
  },
  { productName: "Sprite 300ml RGB", packagingType: "RGB", unitsPerCrate: 24 },
  {
    productName: "Coca-Cola Zero 300ml RGB",
    packagingType: "RGB",
    unitsPerCrate: 24,
  },
  {
    productName: "Novida Pineapple 300ml RGB",
    packagingType: "RGB",
    unitsPerCrate: 24,
  },
  {
    productName: "Schweppes Tonic 300ml RGB",
    packagingType: "RGB",
    unitsPerCrate: 24,
  },
  {
    productName: "Ambo Mineral Water 330ml RGB",
    packagingType: "RGB",
    unitsPerCrate: 24,
  },
  {
    productName: "Predator Energy Drink 250ml CAN",
    packagingType: "CAN",
    unitsPerCrate: 24,
  },
];

const DEFAULT_SKUS: SkuDraft[] = [
  {
    productName: "Coca-Cola Regular 300ml RGB",
    packagingType: "RGB",
    crates: 20,
    unitsPerCrate: 24,
  },
  {
    productName: "Fanta Orange 300ml RGB",
    packagingType: "RGB",
    crates: 15,
    unitsPerCrate: 24,
  },
  {
    productName: "Sprite 300ml RGB",
    packagingType: "RGB",
    crates: 10,
    unitsPerCrate: 24,
  },
  {
    productName: "Coca-Cola Zero 300ml RGB",
    packagingType: "RGB",
    crates: 5,
    unitsPerCrate: 24,
  },
];

export function MidDayTopUpForm({
  channel,
  recipientType,
  recipientName,
  recipientId,
  branchId,
  branchName,
  vehiclePlate,
  backUrl,
  onSuccess,
}: MidDayTopUpFormProps) {
  const router = useRouter();
  const toast = useToast();

  const [skus, setSkus] = useState<SkuDraft[]>(DEFAULT_SKUS);
  const [selectedSkuToAdd, setSelectedSkuToAdd] = useState<string>("");
  const [notes, setNotes] = useState(
    "Mid-day rush replenishment for afternoon demand",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalCrates = skus.reduce((sum, item) => sum + item.crates, 0);
  const totalUnits = skus.reduce(
    (sum, item) => sum + item.crates * item.unitsPerCrate,
    0,
  );

  const handleUpdateCrates = (idx: number, delta: number) => {
    setSkus((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const newCrates = Math.max(0, item.crates + delta);
        return { ...item, crates: newCrates };
      }),
    );
  };

  const handleDirectChange = (idx: number, val: number) => {
    setSkus((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        return { ...item, crates: Math.max(0, val) };
      }),
    );
  };

  const handleAddSku = () => {
    if (!selectedSkuToAdd) return;
    const existing = skus.find((s) => s.productName === selectedSkuToAdd);
    if (existing) {
      toast.error(
        `${selectedSkuToAdd} is already listed. Adjust its quantity directly.`,
      );
      return;
    }
    const match = AVAILABLE_CATALOG_SKUS.find(
      (s) => s.productName === selectedSkuToAdd,
    );
    if (match) {
      setSkus((prev) => [...prev, { ...match, crates: 5 }]);
      setSelectedSkuToAdd("");
    }
  };

  const handleRemoveSku = (idx: number) => {
    setSkus((prev) => prev.filter((_, i) => i !== idx));
  };

  const applyPreset = (totalTarget: number) => {
    const coke = Math.round(totalTarget * 0.5);
    const fanta = Math.round(totalTarget * 0.3);
    const sprite = Math.max(0, totalTarget - coke - fanta);
    setSkus([
      {
        productName: "Coca-Cola Regular 300ml RGB",
        packagingType: "RGB",
        crates: coke,
        unitsPerCrate: 24,
      },
      {
        productName: "Fanta Orange 300ml RGB",
        packagingType: "RGB",
        crates: fanta,
        unitsPerCrate: 24,
      },
      {
        productName: "Sprite 300ml RGB",
        packagingType: "RGB",
        crates: sprite,
        unitsPerCrate: 24,
      },
      {
        productName: "Coca-Cola Zero 300ml RGB",
        packagingType: "RGB",
        crates: 0,
        unitsPerCrate: 24,
      },
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalCrates <= 0) {
      toast.error("Please specify at least 1 crate for mid-day top-up");
      return;
    }

    setIsSubmitting(true);
    try {
      const items: StockHandoverLineItem[] = skus
        .filter((s) => s.crates > 0)
        .map((s) => ({
          productName: s.productName,
          packagingType: s.packagingType,
          crates: s.crates,
          looseUnits: 0,
          totalUnits: s.crates * s.unitsPerCrate,
        }));

      const handover = requestStaffTopUp({
        channel,
        recipientType,
        recipientId,
        recipientName,
        branchId,
        branchName: branchName || "Regional Depot",
        vehiclePlate:
          channel === "VEHICLE" ? vehiclePlate || "Route Truck" : undefined,
        type: "MIDDAY_TOPUP",
        status: "REQUESTED",
        totalCrates,
        totalUnits,
        notes:
          notes.trim() || `Mid-Day Top-Up replenishment for ${recipientName}`,
        items,
        isStaffRequest: true,
        requestMessage: notes.trim() || "Mid-day replenishment requested",
      });

      toast.success(
        `Top-Up Request ${handover.handoverNumber} submitted to Depot Admin! +${totalCrates} crates across ${items.length} beverage types requested.`,
      );

      if (onSuccess) {
        onSuccess(handover);
      } else if (backUrl) {
        router.push(backUrl);
      } else {
        router.back();
      }
    } catch {
      toast.error("Failed to submit mid-day top-up request");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    if (backUrl) {
      router.push(backUrl);
    } else {
      router.back();
    }
  };

  const isCounter = channel === "BRANCH_COUNTER";

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-200">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleBack}
            className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition border border-slate-700/80 cursor-pointer shadow-md group"
            title="Return to previous screen"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Warehouse className="w-3.5 h-3.5" />
                {branchName || "Regional Depot"}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 uppercase tracking-wider flex items-center gap-1">
                <Zap className="w-3 h-3 fill-amber-400" />
                Mid-Day Replenishment
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2.5">
              {isCounter ? (
                <>
                  <Store className="w-6 h-6 text-amber-400" />
                  <span>Request Mid-Day Counter Replenishment</span>
                </>
              ) : (
                <>
                  <Truck className="w-6 h-6 text-indigo-400" />
                  <span>
                    Request Route Delivery Replenishment (
                    {vehiclePlate || "Route Truck"})
                  </span>
                </>
              )}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Staff: <strong className="text-white">{recipientName}</strong> •
              Request top-up payload directly from the warehouse depot
              storekeeper.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Presets & Volumes */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div>
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Quick Replenishment Presets
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Quickly select a standard high-velocity beverage volume to
                populate requirements
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[20, 40, 60, 100].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => applyPreset(count)}
                className={`py-3 px-4 rounded-2xl border text-xs font-black transition cursor-pointer text-center flex flex-col items-center gap-1 ${
                  totalCrates === count
                    ? "bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-950/40"
                    : "bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                }`}
              >
                <span className="text-base font-black font-mono">+{count}</span>
                <span className="text-[10px] uppercase tracking-wider opacity-80">
                  Crates
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Itemized Steppers */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div>
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-300">
                Itemized Top-Up Quantities
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Adjust specific crate quantities per beverage line item
              </p>
            </div>
            <span className="text-amber-400 font-mono font-black text-sm">
              {totalCrates} Crates Total
            </span>
          </div>

          <div className="space-y-3">
            {skus.map((sku, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-800/80 hover:border-slate-700 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white truncate">
                    {sku.productName}
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold">
                      {sku.packagingType}
                    </span>
                    <span>
                      {sku.crates * sku.unitsPerCrate} Bottles (
                      {sku.unitsPerCrate} per crate)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => handleUpdateCrates(idx, -5)}
                    disabled={sku.crates <= 0}
                    className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-slate-200 flex items-center justify-center cursor-pointer transition font-bold"
                    title="Subtract 5 crates"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      value={sku.crates}
                      onChange={(e) =>
                        handleDirectChange(idx, parseInt(e.target.value) || 0)
                      }
                      className="w-20 text-center bg-slate-900 border border-slate-800 rounded-xl py-2 px-2 text-sm font-bold text-white focus:outline-none focus:border-amber-500 font-mono"
                    />
                    <span className="absolute right-2 top-2.5 text-[9px] text-slate-500 font-bold uppercase pointer-events-none">
                      crt
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUpdateCrates(idx, 5)}
                    className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer transition font-bold"
                    title="Add 5 crates"
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  {skus.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSku(idx)}
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                      title="Remove product from request"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Add Beverage Variant Selector */}
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-2 border-t border-slate-800/80">
              <select
                value={selectedSkuToAdd}
                onChange={(e) => setSelectedSkuToAdd(e.target.value)}
                className="flex-1 w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="">
                  -- Add Another Beverage Variant to Request --
                </option>
                {AVAILABLE_CATALOG_SKUS.map((item) => (
                  <option key={item.productName} value={item.productName}>
                    {item.productName} ({item.packagingType})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleAddSku}
                disabled={!selectedSkuToAdd}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>
          </div>

          {/* Tallies */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-950/80 rounded-2xl border border-slate-800/80">
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Total Top-Up Crates
              </div>
              <div className="text-xl font-black text-amber-400 font-mono mt-0.5">
                {totalCrates} Crates
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Total Units
              </div>
              <div className="text-xl font-black text-white font-mono mt-0.5">
                {totalUnits} Bottles
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Active Lines
              </div>
              <div className="text-xl font-black text-emerald-400 font-mono mt-0.5">
                {skus.filter((s) => s.crates > 0).length} SKUs
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Reason / Staging Bay Location Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Counter inventory depleted due to afternoon event demand"
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl">
          <button
            type="button"
            id="cancel-top-up-btn"
            onClick={handleBack}
            className="px-5 py-3 rounded-2xl text-xs font-bold text-slate-400 hover:text-white bg-slate-950 border border-slate-800 transition cursor-pointer"
          >
            ← Cancel Request
          </button>

          <button
            type="submit"
            id="submit-top-up-btn"
            disabled={isSubmitting || totalCrates <= 0}
            className="flex items-center gap-2 px-8 py-3.5 rounded-2xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow-lg shadow-amber-950/40 disabled:opacity-50 cursor-pointer active:scale-95"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isSubmitting
                ? "Submitting Request..."
                : `Submit Top-Up Request (+${totalCrates} Crates)`}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
