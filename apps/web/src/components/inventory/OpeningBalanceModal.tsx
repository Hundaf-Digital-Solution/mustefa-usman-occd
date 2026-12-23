"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Sparkles,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
  Boxes,
  Building,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  InitializeOpeningBalanceInput,
  OpeningBalanceResultDto,
  ProductDetailDto,
} from "@occd/contracts";

interface OpeningBalanceModalProps {
  isOpen: boolean;
  inline?: boolean;
  branchId: string;
  branches?: { id: string; name: string; code: string }[];
  canChangeBranch?: boolean;
  onClose: () => void;
  onSuccess: (result: OpeningBalanceResultDto) => void;
}

interface VariantOption {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  packagingType: string;
  unitsPerCrate: number;
}

interface OpeningBalanceRow {
  variantId: string;
  crates: number | "";
  looseUnits: number | "";
  batchNumber: string;
}

export function OpeningBalanceModal({
  isOpen,
  inline = true,
  branchId: initialBranchId,
  branches = [],
  canChangeBranch = false,
  onClose,
  onSuccess,
}: OpeningBalanceModalProps) {
  const { accessToken } = useAuth();

  const [targetBranchId, setTargetBranchId] = useState(initialBranchId);
  const [notes, setNotes] = useState(
    "Initial physical depot warehouse audit opening balance",
  );

  const [availableVariants, setAvailableVariants] = useState<VariantOption[]>(
    [],
  );
  const [loadingVariants, setLoadingVariants] = useState(false);

  const [lineItems, setLineItems] = useState<OpeningBalanceRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTargetBranchId(initialBranchId);
  }, [initialBranchId]);

  // Load catalog variants and initialize empty rows
  useEffect(() => {
    const fetchCatalog = async () => {
      if (!isOpen || !accessToken) return;
      setLoadingVariants(true);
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
              unitsPerCrate: v.unitsPerCrate,
            });
          }
        }
        setAvailableVariants(options);

        // Pre-populate with one row or active variants
        if (options.length > 0) {
          setLineItems(
            options.map((v) => ({
              variantId: v.variantId,
              crates: 0,
              looseUnits: 0,
              batchNumber: "INITIAL-STOCK",
            })),
          );
        }
      } catch {
        // Ignored
      } finally {
        setLoadingVariants(false);
      }
    };

    fetchCatalog();
  }, [isOpen, accessToken]);

  if (!isOpen) return null;

  const handleRowChange = (
    index: number,
    field: keyof OpeningBalanceRow,
    value: unknown,
  ) => {
    setLineItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleAddRow = () => {
    const defaultVariant = availableVariants[0]?.variantId || "";
    setLineItems((prev) => [
      ...prev,
      {
        variantId: defaultVariant,
        crates: 0,
        looseUnits: 0,
        batchNumber: "INITIAL-STOCK",
      },
    ]);
  };

  const handleRemoveRow = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Real-time totals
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBranchId) {
      setError("Please select a target warehouse branch.");
      return;
    }

    // Filter to rows with positive quantities
    const activeItems = lineItems
      .filter(
        (row) =>
          (Number(row.crates) || 0) > 0 || (Number(row.looseUnits) || 0) > 0,
      )
      .map((row) => ({
        variantId: row.variantId,
        crates: Number(row.crates) || 0,
        looseUnits: Number(row.looseUnits) || 0,
        batchNumber: row.batchNumber.trim() || undefined,
      }));

    if (activeItems.length === 0) {
      setError(
        "Please specify opening stock (> 0 crates or units) for at least one beverage variant.",
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload: InitializeOpeningBalanceInput = {
        branchId: targetBranchId,
        notes: notes.trim() || undefined,
        items: activeItems,
      };

      const result = await fetchApi<OpeningBalanceResultDto>(
        "/inventory/opening-balances",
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
          : "Failed to initialize opening balances";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div
      className={
        inline
          ? "bg-slate-900 border border-red-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300"
          : "bg-slate-900 border border-slate-700/70 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
      }
    >
      {inline && (
        <div className="absolute top-0 right-0 w-64 h-32 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
      )}
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/40 rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-400 border border-red-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">
              Initialize Depot Opening Balance
            </h3>
            <p className="text-xs text-slate-400">
              Baseline starting stock on hand for this regional branch warehouse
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

      {/* Content */}
      <form
        onSubmit={handleSubmit}
        className="p-6 overflow-y-auto space-y-5 flex-1"
      >
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Branch & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Target Branch Depot
            </label>
            {canChangeBranch && branches.length > 0 ? (
              <select
                value={targetBranchId}
                onChange={(e) => setTargetBranchId(e.target.value)}
                className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-red-500"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            ) : (
              <div className="px-3.5 py-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-xs text-slate-200 flex items-center gap-2">
                <Building className="w-3.5 h-3.5 text-red-400" />
                <span>
                  {branches.find((b) => b.id === targetBranchId)?.name ||
                    "Assigned Depot"}
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Audit Initialization Reference
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Physical count audit (Coca-Cola, Fanta, Sprite & Ambo Wuha RGB/PET)"
              className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        {/* Line items table */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-slate-300">
              Opening Stock Matrix (Enter starting crate & loose bottle counts)
            </label>
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5 text-red-400" />
              <span>Add Row</span>
            </button>
          </div>

          <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/40">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Beverage Variant</th>
                  <th className="py-2.5 px-2 text-right w-24">Crates</th>
                  <th className="py-2.5 px-2 text-right w-24">Loose (pcs)</th>
                  <th className="py-2.5 px-3 w-32">Batch #</th>
                  <th className="py-2.5 px-2 text-right w-28">Total Bottles</th>
                  <th className="py-2.5 px-2 text-center w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {lineItems.map((row, idx) => {
                  const variant = availableVariants.find(
                    (v) => v.variantId === row.variantId,
                  );
                  const upc = variant?.unitsPerCrate || 24;
                  const c = Number(row.crates) || 0;
                  const l = Number(row.looseUnits) || 0;
                  const rowUnits = c * upc + l;

                  return (
                    <tr key={idx} className="hover:bg-slate-800/20">
                      {/* Variant */}
                      <td className="py-2.5 px-3">
                        <select
                          value={row.variantId}
                          onChange={(e) =>
                            handleRowChange(idx, "variantId", e.target.value)
                          }
                          disabled={loadingVariants}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-red-500"
                        >
                          {availableVariants.map((v) => (
                            <option key={v.variantId} value={v.variantId}>
                              {v.productName} — {v.variantName} (
                              {v.packagingType}, {v.unitsPerCrate} btl/cr)
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Crates */}
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          value={row.crates}
                          onChange={(e) =>
                            handleRowChange(
                              idx,
                              "crates",
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0),
                            )
                          }
                          placeholder="0"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white text-right font-mono focus:outline-none focus:border-red-500"
                        />
                      </td>

                      {/* Loose */}
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          value={row.looseUnits}
                          onChange={(e) =>
                            handleRowChange(
                              idx,
                              "looseUnits",
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0),
                            )
                          }
                          placeholder="0"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white text-right font-mono focus:outline-none focus:border-red-500"
                        />
                      </td>

                      {/* Batch Number */}
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={row.batchNumber}
                          onChange={(e) =>
                            handleRowChange(idx, "batchNumber", e.target.value)
                          }
                          placeholder="Batch #"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-red-500"
                        />
                      </td>

                      {/* Total Row Bottles */}
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-red-400">
                        {rowUnits.toLocaleString()}
                      </td>

                      {/* Remove */}
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          disabled={lineItems.length <= 1}
                          onClick={() => handleRemoveRow(idx)}
                          className="p-1 rounded text-slate-500 hover:text-red-400 disabled:opacity-30 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals Summary */}
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-red-300 font-semibold">
            <Boxes className="w-4 h-4 text-red-400" />
            <span>Total Starting Inventory:</span>
          </div>
          <div className="flex items-center gap-4 text-right">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold block">
                Total Crates
              </span>
              <span className="text-sm font-mono font-bold text-white">
                {totalCrates.toLocaleString()} cr
                {totalLoose > 0 && ` + ${totalLoose} pcs`}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold block">
                Total Base Units
              </span>
              <span className="text-sm font-mono font-black text-red-400">
                {totalBaseUnits.toLocaleString()} btl
              </span>
            </div>
          </div>
        </div>
      </form>

      {/* Footer */}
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
          disabled={submitting || totalBaseUnits <= 0}
          className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 text-white transition disabled:opacity-50 shadow-lg shadow-red-600/20"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Commit Opening Stock</span>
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
