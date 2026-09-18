"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  SlidersHorizontal,
  AlertCircle,
  Loader2,
  Boxes,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  type WarehouseBalanceDto,
  RecordStockAdjustmentInput,
  StockAdjustmentResultDto,
  ProductDetailDto,
} from "@occd/contracts";

interface StockAdjustmentModalProps {
  isOpen: boolean;
  inline?: boolean;
  branchId: string;
  initialBalance?: WarehouseBalanceDto | null;
  onClose: () => void;
  onSuccess: (result: StockAdjustmentResultDto) => void;
}

interface VariantOption {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  packagingType: string;
  unitsPerCrate: number;
}

const COMMON_REASONS = [
  "Depot physical count audit variance",
  "Breakage during warehouse handling",
  "Crushed or damaged bottle write-off",
  "Expired or spoiled batch write-off",
  "Customer / Driver return defect exchange",
  "Found unrecorded surplus stock",
  "Other manual adjustment",
];

export function StockAdjustmentModal({
  isOpen,
  inline = true,
  branchId,
  initialBalance,
  onClose,
  onSuccess,
}: StockAdjustmentModalProps) {
  const { accessToken } = useAuth();

  const [availableVariants, setAvailableVariants] = useState<VariantOption[]>([]);
  const [loadingVariants, setLoadingVariants] = useState(false);

  // Form states
  const [selectedVariantId, setSelectedVariantId] = useState(
    initialBalance?.variantId || ""
  );
  const [adjustmentType, setAdjustmentType] = useState<
    "ADJUSTMENT_ADD" | "ADJUSTMENT_SUBTRACT"
  >("ADJUSTMENT_SUBTRACT");

  // Quantity input mode: "crates" (crates + loose) vs "units" (direct base units)
  const [inputMode, setInputMode] = useState<"crates" | "units">("crates");
  const [crates, setCrates] = useState<number | "">(0);
  const [looseUnits, setLooseUnits] = useState<number | "">(0);
  const [directUnits, setDirectUnits] = useState<number | "">("");

  const [reason, setReason] = useState(COMMON_REASONS[1]);
  const [customReason, setCustomReason] = useState("");
  const [notes, setNotes] = useState("");
  const [batchNumber, setBatchNumber] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load catalog variants if needed
  useEffect(() => {
    const fetchCatalogVariants = async () => {
      if (!isOpen || !accessToken) return;
      setLoadingVariants(true);
      try {
        const response = await fetchApi<{ items: ProductDetailDto[] }>(
          "/products?limit=100",
          {},
          accessToken
        );
        const options: VariantOption[] = [];
        for (const prod of response.items || []) {
          for (const v of prod.variants || []) {
            options.push({
              variantId: v.id,
              productName: prod.name,
              variantName: v.name,
              sku: v.sku,
              packagingType: v.packagingType,
              unitsPerCrate: v.unitsPerCrate,
            });
          }
        }
        setAvailableVariants(options);

        if (!selectedVariantId && options.length > 0) {
          setSelectedVariantId(options[0].variantId);
        }
      } catch {
        // Ignored
      } finally {
        setLoadingVariants(false);
      }
    };

    fetchCatalogVariants();
  }, [isOpen, accessToken, selectedVariantId]);

  // Selected variant details
  const activeVariant =
    availableVariants.find((v) => v.variantId === selectedVariantId) ||
    (initialBalance
      ? {
          variantId: initialBalance.variantId,
          productName: initialBalance.productName || "Product",
          variantName: initialBalance.variantName || "",
          sku: initialBalance.variantSku || "",
          packagingType: initialBalance.packagingType || "RGB",
          unitsPerCrate: initialBalance.unitsPerCrate || 24,
        }
      : null);

  const unitsPerCrate = activeVariant?.unitsPerCrate || 24;

  // Compute calculated base units
  const computedUnits =
    inputMode === "crates"
      ? (Number(crates) || 0) * unitsPerCrate + (Number(looseUnits) || 0)
      : Number(directUnits) || 0;

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchId) {
      setError("Authoritative branch context is required.");
      return;
    }
    if (!selectedVariantId) {
      setError("Please select a beverage variant.");
      return;
    }

    if (computedUnits <= 0) {
      setError("Please enter a positive adjustment quantity (crates or units).");
      return;
    }

    const effectiveReason =
      reason === "Other manual adjustment"
        ? customReason.trim()
        : reason;

    if (!effectiveReason) {
      setError("Please provide a reason for the stock adjustment.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload: RecordStockAdjustmentInput = {
        branchId,
        variantId: selectedVariantId,
        adjustmentType,
        units: computedUnits,
        reason: effectiveReason,
        notes: notes.trim() || undefined,
        batchNumber: batchNumber.trim() || undefined,
      };

      const result = await fetchApi<StockAdjustmentResultDto>(
        "/inventory/adjustments",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        accessToken
      );

      onSuccess(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record stock adjustment";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className={inline ? "bg-slate-900 border border-amber-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300" : "bg-slate-900 border border-slate-700/70 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />}
      {/* Modal Header */}
      <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/40 rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-400 border border-amber-500/20">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Record Stock Adjustment</h3>
            <p className="text-xs text-slate-400">
              Adjust warehouse inventory for breakage, audit discrepancy, or returns
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded-lg transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

        {/* Modal Content */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Beverage Variant Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Beverage Variant
            </label>
            {initialBalance ? (
              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">
                    {initialBalance.productName || initialBalance.variantName}
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5 font-mono">
                    <span>{initialBalance.variantSku}</span>
                    <span>• {initialBalance.packagingType}</span>
                    <span>• {initialBalance.unitsPerCrate} units/crate</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Current On Hand</div>
                  <div className="text-sm font-mono font-bold text-slate-200">
                    {initialBalance.quantityOnHand.toLocaleString()} btl
                  </div>
                </div>
              </div>
            ) : (
              <select
                value={selectedVariantId}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                disabled={loadingVariants}
                className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500/80"
              >
                {availableVariants.map((v) => (
                  <option key={v.variantId} value={v.variantId}>
                    {v.productName} — {v.variantName} ({v.sku}) [{v.packagingType} • {v.unitsPerCrate} btl/cr]
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Adjustment Direction: ADD vs SUBTRACT */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Adjustment Type
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAdjustmentType("ADJUSTMENT_SUBTRACT")}
                className={`flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs font-bold transition ${
                  adjustmentType === "ADJUSTMENT_SUBTRACT"
                    ? "bg-red-500/20 border-red-500 text-red-300 shadow-md shadow-red-500/10"
                    : "bg-slate-950/40 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                <ArrowDownRight className="w-4 h-4 text-red-400" />
                <span>Subtract (Deduct Stock)</span>
              </button>

              <button
                type="button"
                onClick={() => setAdjustmentType("ADJUSTMENT_ADD")}
                className={`flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs font-bold transition ${
                  adjustmentType === "ADJUSTMENT_ADD"
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-500/10"
                    : "bg-slate-950/40 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                <ArrowUpRight className="w-4 h-4 text-emerald-400" />
                <span>Add (Surplus Stock)</span>
              </button>
            </div>
          </div>

          {/* Quantity Input Section */}
          <div className="bg-slate-950/40 border border-slate-800/80 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">Adjustment Quantity</label>
              <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setInputMode("crates")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition ${
                    inputMode === "crates"
                      ? "bg-amber-500/20 text-amber-300 font-bold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Crates + Loose
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("units")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition ${
                    inputMode === "units"
                      ? "bg-amber-500/20 text-amber-300 font-bold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Exact Base Units
                </button>
              </div>
            </div>

            {inputMode === "crates" ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Crates ({unitsPerCrate} btl/cr)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={crates}
                      onChange={(e) =>
                        setCrates(e.target.value === "" ? "" : Math.max(0, parseInt(e.target.value) || 0))
                      }
                      placeholder="0"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Loose Bottles (pcs)</label>
                    <input
                      type="number"
                      min="0"
                      value={looseUnits}
                      onChange={(e) =>
                        setLooseUnits(
                          e.target.value === "" ? "" : Math.max(0, parseInt(e.target.value) || 0)
                        )
                      }
                      placeholder="0"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Quick Increment Taps for Breakage / Counts */}
                <div className="pt-2 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 font-semibold">🍾 Quick Breakage (Bottles):</span>
                    {[1, 2, 3, 6, 12].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setLooseUnits((prev) => (Number(prev) || 0) + n);
                          setAdjustmentType("ADJUSTMENT_SUBTRACT");
                        }}
                        className="px-2 py-0.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60 text-[10px] font-mono transition active:scale-95"
                      >
                        +{n} btl
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 font-semibold">📦 Crates:</span>
                    {[1, 5, 10].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCrates((prev) => (Number(prev) || 0) + c)}
                        className="px-2 py-0.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 hover:text-white border border-slate-700/60 text-[10px] font-mono font-bold transition active:scale-95"
                      >
                        +{c} crt
                      </button>
                    ))}
                    {(Number(crates) > 0 || Number(looseUnits) > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCrates(0);
                          setLooseUnits(0);
                        }}
                        className="px-2 py-0.5 rounded-lg bg-red-950/40 hover:bg-red-900/50 text-red-400 border border-red-800/40 text-[10px] transition"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Direct Quantity (Bottles / Units)
                </label>
                <input
                  type="number"
                  min="0"
                  value={directUnits}
                  onChange={(e) =>
                    setDirectUnits(e.target.value === "" ? "" : Math.max(0, parseInt(e.target.value) || 0))
                  }
                  placeholder="0"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-amber-500"
                />
              </div>
            )}

            {/* Live conversion summary badge */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Boxes className="w-3.5 h-3.5 text-amber-400" />
                <span>Calculated Total Base Units:</span>
              </span>
              <span className="font-mono font-bold text-amber-300 text-sm">
                {adjustmentType === "ADJUSTMENT_SUBTRACT" ? "-" : "+"}
                {computedUnits.toLocaleString()} bottles
              </span>
            </div>
          </div>

          {/* Reason Preset Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Adjustment Reason Preset
              </label>
              <span className="text-[10px] text-slate-400">1-click common scenarios</span>
            </div>

            {/* Quick Reason Pills */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAdjustmentType("ADJUSTMENT_SUBTRACT");
                  setReason("Breakage during warehouse handling");
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-medium border transition active:scale-95 ${
                  reason === "Breakage during warehouse handling"
                    ? "bg-red-500/20 text-red-300 border-red-500/50 font-bold"
                    : "bg-slate-950/40 text-slate-400 border-slate-800 hover:text-white"
                }`}
              >
                🍾 Glass Bottle Breakage
              </button>
              <button
                type="button"
                onClick={() => {
                  setReason("Depot physical count audit variance");
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-medium border transition active:scale-95 ${
                  reason === "Depot physical count audit variance"
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/50 font-bold"
                    : "bg-slate-950/40 text-slate-400 border-slate-800 hover:text-white"
                }`}
              >
                📋 Physical Audit Variance
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjustmentType("ADJUSTMENT_SUBTRACT");
                  setReason("Crushed or damaged bottle write-off");
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-medium border transition active:scale-95 ${
                  reason === "Crushed or damaged bottle write-off"
                    ? "bg-red-500/20 text-red-300 border-red-500/50 font-bold"
                    : "bg-slate-950/40 text-slate-400 border-slate-800 hover:text-white"
                }`}
              >
                📦 Crushed / Damaged Bottle
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjustmentType("ADJUSTMENT_ADD");
                  setReason("Found unrecorded surplus stock");
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-medium border transition active:scale-95 ${
                  reason === "Found unrecorded surplus stock"
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold"
                    : "bg-slate-950/40 text-slate-400 border-slate-800 hover:text-white"
                }`}
              >
                ➕ Found Surplus Stock
              </button>
            </div>

            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500/80 mt-1"
            >
              {COMMON_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            {reason === "Other manual adjustment" && (
              <input
                type="text"
                required
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Specify exact reason..."
                className="mt-2 w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            )}
          </div>

          {/* Batch Number & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Batch / Lot # (Optional)
              </label>
              <input
                type="text"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="e.g. LOT-2026-B01"
                className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Operational Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Supervisor verified breakage"
                className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/40 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || computedUnits <= 0}
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white transition disabled:opacity-50 shadow-lg shadow-amber-600/20"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Commit Adjustment</span>
          </button>
        </div>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      {content}
    </div>
  );
}
