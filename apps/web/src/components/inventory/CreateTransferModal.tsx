"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  ArrowRightLeft,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
  Boxes,
  Building,
  Sparkles,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  type CreateStockTransferInput,
  type StockTransferDto,
  type ProductDetailDto,
} from "@occd/contracts";

interface CreateTransferModalProps {
  isOpen: boolean;
  branches: { id: string; name: string; code: string }[];
  onClose: () => void;
  onSuccess: (result: StockTransferDto) => void;
}

interface VariantOption {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  packagingType: string;
  unitsPerCrate: number;
}

interface TransferLineRow {
  variantId: string;
  crates: number | "";
  looseUnits: number | "";
  batchNumber: string;
}

export function CreateTransferModal({
  isOpen,
  branches,
  onClose,
  onSuccess,
}: CreateTransferModalProps) {
  const { accessToken } = useAuth();

  const [sourceBranchId, setSourceBranchId] = useState("");
  const [destinationBranchId, setDestinationBranchId] = useState("");
  const [notes, setNotes] = useState("");
  const [availableVariants, setAvailableVariants] = useState<VariantOption[]>(
    [],
  );

  // Live Source Depot Balances
  const [sourceBalances, setSourceBalances] = useState<
    Record<
      string,
      {
        quantityOnHand: number;
        availableQuantity: number;
        crates?: number;
        looseUnits?: number;
        unitsPerCrate?: number;
      }
    >
  >({});
  const [loadingBalances, setLoadingBalances] = useState(false);

  const [lineItems, setLineItems] = useState<TransferLineRow[]>([
    { variantId: "", crates: "", looseUnits: 0, batchNumber: "" },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (branches.length >= 2) {
      setSourceBranchId(branches[0].id);
      setDestinationBranchId(branches[1].id);
    } else if (branches.length === 1) {
      setSourceBranchId(branches[0].id);
    }
  }, [branches]);

  useEffect(() => {
    const fetchCatalog = async () => {
      if (!isOpen || !accessToken) return;
      try {
        const response = await fetchApi<{ items: ProductDetailDto[] }>(
          "/products?limit=100",
          {},
          accessToken,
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
              unitsPerCrate: v.unitsPerCrate || 24,
            });
          }
        }
        setAvailableVariants(options);
        if (options.length > 0) {
          setLineItems((prev) => {
            if (prev.length === 1 && !prev[0].variantId) {
              return [
                {
                  variantId: options[0].variantId,
                  crates: 50,
                  looseUnits: 0,
                  batchNumber: "",
                },
              ];
            }
            return prev;
          });
        }
      } catch (err: unknown) {
        console.error("Failed to load catalog for transfers:", err);
      }
    };

    fetchCatalog();
  }, [isOpen, accessToken]);

  // Fetch live available stock balances at source branch depot
  useEffect(() => {
    if (!sourceBranchId || !accessToken || !isOpen) return;
    const fetchSourceBalances = async () => {
      setLoadingBalances(true);
      try {
        type BalanceItem = {
          variantId: string;
          quantityOnHand: number;
          availableQuantity: number;
          crates?: number;
          looseUnits?: number;
          unitsPerCrate?: number;
        };
        const res = await fetchApi<{ data?: BalanceItem[] } | BalanceItem[]>(
          `/inventory/balances?branchId=${sourceBranchId}&limit=100`,
          {},
          accessToken,
        );
        const list = Array.isArray(res) ? res : res?.data || [];
        const map: Record<string, BalanceItem> = {};
        for (const b of list) {
          map[b.variantId] = b;
        }
        setSourceBalances(map);
      } catch (err) {
        console.error("Failed to load source depot balances:", err);
      } finally {
        setLoadingBalances(false);
      }
    };

    fetchSourceBalances();
  }, [sourceBranchId, accessToken, isOpen]);

  if (!isOpen) return null;

  const handleAddRow = () => {
    const defaultVariant = availableVariants[0]?.variantId || "";
    setLineItems((prev) => [
      ...prev,
      { variantId: defaultVariant, crates: "", looseUnits: 0, batchNumber: "" },
    ]);
  };

  const handleRemoveRow = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const applyPresetAssortment = (
    presetType: "FULL_TRUCK" | "FAST_MOVERS" | "PET_MIX",
  ) => {
    if (availableVariants.length === 0) return;

    const findVariantId = (query: string) => {
      const q = query.toUpperCase();
      return availableVariants.find(
        (v) =>
          v.sku.toUpperCase().includes(q) ||
          v.productName.toUpperCase().includes(q) ||
          v.variantName.toUpperCase().includes(q),
      )?.variantId;
    };

    const newRows: TransferLineRow[] = [];

    if (presetType === "FULL_TRUCK") {
      const cc = findVariantId("CC-RGB-300") || findVariantId("COCA");
      const fanta = findVariantId("FANTA-RGB-300") || findVariantId("FANTA");
      const sprite = findVariantId("SPRITE-RGB-300") || findVariantId("SPRITE");
      const ambo = findVariantId("AMBO-RGB-500") || findVariantId("AMBO");

      if (cc)
        newRows.push({
          variantId: cc,
          crates: 150,
          looseUnits: 0,
          batchNumber: "CONVOY-01",
        });
      if (fanta)
        newRows.push({
          variantId: fanta,
          crates: 100,
          looseUnits: 0,
          batchNumber: "CONVOY-01",
        });
      if (sprite)
        newRows.push({
          variantId: sprite,
          crates: 75,
          looseUnits: 0,
          batchNumber: "CONVOY-01",
        });
      if (ambo)
        newRows.push({
          variantId: ambo,
          crates: 75,
          looseUnits: 0,
          batchNumber: "CONVOY-01",
        });
    } else if (presetType === "FAST_MOVERS") {
      const cc = findVariantId("CC-RGB-300") || findVariantId("COCA");
      const fanta = findVariantId("FANTA-RGB-300") || findVariantId("FANTA");
      const ambo = findVariantId("AMBO-RGB-500") || findVariantId("AMBO");

      if (cc)
        newRows.push({
          variantId: cc,
          crates: 100,
          looseUnits: 0,
          batchNumber: "FAST-MOV",
        });
      if (fanta)
        newRows.push({
          variantId: fanta,
          crates: 50,
          looseUnits: 0,
          batchNumber: "FAST-MOV",
        });
      if (ambo)
        newRows.push({
          variantId: ambo,
          crates: 50,
          looseUnits: 0,
          batchNumber: "FAST-MOV",
        });
    } else if (presetType === "PET_MIX") {
      const pet = availableVariants.filter((v) => v.packagingType === "PET");
      for (const p of pet.slice(0, 3)) {
        newRows.push({
          variantId: p.variantId,
          crates: 35,
          looseUnits: 0,
          batchNumber: "PET-MIX",
        });
      }
    }

    if (newRows.length > 0) {
      setLineItems(newRows);
    }
  };

  let totalCrates = 0;
  let totalLoose = 0;
  let totalBaseUnits = 0;

  for (const item of lineItems) {
    const variant = availableVariants.find(
      (v) => v.variantId === item.variantId,
    );
    const upc = variant?.unitsPerCrate || 24;
    const c = Number(item.crates) || 0;
    const l = Number(item.looseUnits) || 0;
    totalCrates += c;
    totalLoose += l;
    totalBaseUnits += c * upc + l;
  }

  const handleSubmit = async (submitDirectly: boolean) => {
    if (!sourceBranchId || !destinationBranchId) {
      setError("Please select both source and destination branches.");
      return;
    }

    if (sourceBranchId === destinationBranchId) {
      setError("Source and destination depots cannot be the same branch.");
      return;
    }

    if (lineItems.length === 0) {
      setError("Transfer must contain at least one line item.");
      return;
    }

    const itemsPayload = [];
    for (let i = 0; i < lineItems.length; i++) {
      const row = lineItems[i];
      if (!row.variantId) {
        setError(`Line #${i + 1}: Please select a beverage variant.`);
        return;
      }
      const c = Number(row.crates) || 0;
      const l = Number(row.looseUnits) || 0;
      if (c <= 0 && l <= 0) {
        setError(`Line #${i + 1}: Quantity must be greater than zero.`);
        return;
      }
      itemsPayload.push({
        variantId: row.variantId,
        crates: c,
        looseUnits: l,
        batchNumber: row.batchNumber.trim() || undefined,
      });
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload: CreateStockTransferInput = {
        sourceBranchId,
        destinationBranchId,
        notes: notes.trim() || undefined,
        submitDirectly,
        items: itemsPayload,
      };

      const result = await fetchApi<StockTransferDto>(
        "/inventory/transfers/orders",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      onSuccess(result);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to record inter-branch stock transfer";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-100">
                New Inter-Branch Stock Transfer
              </h2>
              <p className="text-xs text-zinc-400">
                Replenish regional branches from Central Hub with full
                In-Transit isolation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {error && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Depot Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-950/40 p-4 rounded-xl border border-zinc-800/80">
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-zinc-500" />
                Source Origin Depot
              </label>
              <select
                value={sourceBranchId}
                onChange={(e) => setSourceBranchId(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 px-3 py-2 rounded-lg text-xs font-medium text-zinc-200 focus:outline-none focus:border-amber-500/50"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-zinc-950/40 p-4 rounded-xl border border-zinc-800/80">
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-amber-500" />
                Destination Receiving Depot
              </label>
              <select
                value={destinationBranchId}
                onChange={(e) => setDestinationBranchId(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 px-3 py-2 rounded-lg text-xs font-medium text-zinc-200 focus:outline-none focus:border-amber-500/50"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-2 p-3 bg-zinc-950/60 rounded-xl border border-zinc-800/60">
            <span className="text-xs font-semibold text-zinc-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Quick Load:
            </span>
            <button
              type="button"
              onClick={() => applyPresetAssortment("FULL_TRUCK")}
              className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs rounded-lg transition-colors border border-zinc-700 font-medium"
            >
              🚛 Full Convoy (400 Crates)
            </button>
            <button
              type="button"
              onClick={() => applyPresetAssortment("FAST_MOVERS")}
              className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs rounded-lg transition-colors border border-zinc-700 font-medium"
            >
              ⚡ Fast Movers (200 Crates)
            </button>
            <button
              type="button"
              onClick={() => applyPresetAssortment("PET_MIX")}
              className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs rounded-lg transition-colors border border-zinc-700 font-medium"
            >
              🧴 PET Mix (105 Packs)
            </button>
          </div>

          {/* Items Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-300 flex items-center gap-2">
                <Boxes className="w-4 h-4 text-amber-500" /> Transfer Line
                Manifest
              </label>
              <button
                type="button"
                onClick={handleAddRow}
                className="text-xs font-medium text-amber-400 hover:text-amber-300 flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Product Line
              </button>
            </div>

            <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl overflow-hidden divide-y divide-zinc-800/60">
              {lineItems.map((item, idx) => {
                const variant = availableVariants.find(
                  (v) => v.variantId === item.variantId,
                );
                const upc = variant?.unitsPerCrate || 24;
                const c = Number(item.crates) || 0;
                const l = Number(item.looseUnits) || 0;
                const totalUnits = c * upc + l;

                return (
                  <div
                    key={idx}
                    className="p-3.5 flex flex-col md:flex-row items-start md:items-center gap-3 hover:bg-zinc-900/40 transition-colors"
                  >
                    {/* Variant Selector */}
                    <div className="flex-1 w-full">
                      <select
                        value={item.variantId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLineItems((prev) => {
                            const next = [...prev];
                            next[idx].variantId = val;
                            return next;
                          });
                        }}
                        className="w-full bg-zinc-900 border border-zinc-700 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-200 focus:outline-none focus:border-amber-500/50"
                      >
                        <option value="">Select Beverage...</option>
                        {availableVariants.map((v) => {
                          const bal = sourceBalances[v.variantId];
                          const upc = v.unitsPerCrate || 24;
                          const availCrt = bal
                            ? (bal.crates ??
                              Math.floor((bal.availableQuantity || 0) / upc))
                            : 0;
                          const availLoose = bal
                            ? (bal.looseUnits ??
                              (bal.availableQuantity || 0) % upc)
                            : 0;
                          return (
                            <option key={v.variantId} value={v.variantId}>
                              {v.productName} — {v.variantName} ({v.sku}) •
                              Stock: {availCrt} crt
                              {availLoose > 0 ? ` + ${availLoose} btl` : ""}
                            </option>
                          );
                        })}
                      </select>

                      {/* Live Source Depot Availability Badge */}
                      {item.variantId &&
                        (() => {
                          const bal = sourceBalances[item.variantId];
                          const upc = variant?.unitsPerCrate || 24;
                          const availCrt = bal
                            ? (bal.crates ??
                              Math.floor((bal.availableQuantity || 0) / upc))
                            : 0;
                          const availLoose = bal
                            ? (bal.looseUnits ??
                              (bal.availableQuantity || 0) % upc)
                            : 0;
                          const availTotal = bal?.availableQuantity || 0;
                          const enteredTotal =
                            (Number(item.crates) || 0) * upc +
                            (Number(item.looseUnits) || 0);
                          const isExceeded = enteredTotal > availTotal;

                          return (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span className="text-zinc-400">
                                Available at source:
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                                  availTotal > 0
                                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                    : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                }`}
                              >
                                {loadingBalances
                                  ? "Checking stock..."
                                  : `${availCrt} crates, ${availLoose} btl (${availTotal} units)`}
                              </span>
                              {isExceeded && (
                                <span className="text-rose-400 font-bold flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" /> Exceeds
                                  source stock!
                                </span>
                              )}
                            </div>
                          );
                        })()}
                    </div>

                    {/* Crates */}
                    <div className="w-28 shrink-0">
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          placeholder="Crates"
                          value={item.crates}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0);
                            setLineItems((prev) => {
                              const next = [...prev];
                              next[idx].crates = val;
                              return next;
                            });
                          }}
                          className="w-full bg-zinc-900 border border-zinc-700 px-3 py-1.5 rounded-lg text-xs font-mono font-medium text-zinc-200 focus:outline-none focus:border-amber-500/50"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                          crates
                        </span>
                      </div>
                    </div>

                    {/* Loose Units */}
                    <div className="w-24 shrink-0">
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          placeholder="Loose"
                          value={item.looseUnits}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0);
                            setLineItems((prev) => {
                              const next = [...prev];
                              next[idx].looseUnits = val;
                              return next;
                            });
                          }}
                          className="w-full bg-zinc-900 border border-zinc-700 px-3 py-1.5 rounded-lg text-xs font-mono font-medium text-zinc-200 focus:outline-none focus:border-amber-500/50"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                          loose
                        </span>
                      </div>
                    </div>

                    {/* Total Bottles Display */}
                    <div className="w-28 shrink-0 text-right font-mono text-xs font-semibold text-amber-400">
                      {totalUnits.toLocaleString()} units
                    </div>

                    {/* Remove Action */}
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      disabled={lineItems.length <= 1}
                      className="p-1.5 text-zinc-500 hover:text-rose-400 disabled:opacity-30 rounded transition-colors"
                      title="Remove line"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
              Shipment Instructions & Transfer Notes
            </label>
            <input
              type="text"
              placeholder="e.g., Mountain pass route convoy, check seals at Ginir gate"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          {/* Summary Panel */}
          <div className="p-4 bg-zinc-950/80 border border-zinc-800 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div>
                <span className="text-[11px] text-zinc-400 uppercase tracking-wider block">
                  Total Crates
                </span>
                <span className="text-lg font-bold text-zinc-100 font-mono">
                  {totalCrates.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-zinc-400 uppercase tracking-wider block">
                  Loose Bottles
                </span>
                <span className="text-lg font-bold text-zinc-100 font-mono">
                  {totalLoose.toLocaleString()}
                </span>
              </div>
              <div className="border-l border-zinc-800 pl-6">
                <span className="text-[11px] text-zinc-400 uppercase tracking-wider block">
                  Net Bottles / Base Units
                </span>
                <span className="text-lg font-bold text-amber-400 font-mono">
                  {totalBaseUnits.toLocaleString()}
                </span>
              </div>
            </div>
            <div className="text-right text-xs text-zinc-500">
              {lineItems.length} line items
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-950/80 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-xl transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              disabled={submitting || totalBaseUnits <= 0}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-medium transition-colors border border-zinc-700 disabled:opacity-50"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(true)}
              disabled={submitting || totalBaseUnits <= 0}
              className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl text-xs transition-all shadow-lg flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting Request...
                </>
              ) : (
                <>
                  <ArrowRightLeft className="w-4 h-4" />
                  Submit Transfer Request
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
