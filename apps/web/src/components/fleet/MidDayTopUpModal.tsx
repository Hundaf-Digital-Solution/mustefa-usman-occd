"use client";

import React, { useState, useEffect } from "react";
import { X, Zap, Plus, Trash2, AlertCircle } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type WarehouseBalanceDto,
  type StockAllocationRequestDto,
} from "@occd/contracts";

interface TopUpLine {
  variantId: string;
  crates: number;
  looseUnits: number;
}

interface MidDayTopUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId: string;
  sessionNumber: string;
  branchId: string;
  token: string | null;
  onSuccess: (allocation: StockAllocationRequestDto) => void;
}

export function MidDayTopUpModal({
  isOpen,
  onClose,
  sessionId,
  sessionNumber,
  branchId,
  token,
  onSuccess,
}: MidDayTopUpModalProps) {
  const [warehouseBalances, setWarehouseBalances] = useState<
    WarehouseBalanceDto[]
  >([]);
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [items, setItems] = useState<TopUpLine[]>([
    { variantId: "", crates: 5, looseUnits: 0 },
  ]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load warehouse balances for branch
  useEffect(() => {
    if (!isOpen || !token || !branchId) return;
    const loadBalances = async () => {
      setLoadingBalances(true);
      try {
        const res = await fetchApi<
          { data?: WarehouseBalanceDto[] } | WarehouseBalanceDto[]
        >(`/inventory/balances?branchId=${branchId}&limit=100`, {}, token);
        const list = Array.isArray(res)
          ? res
          : (res as { data?: WarehouseBalanceDto[] })?.data || [];
        setWarehouseBalances(list);
        if (list.length > 0 && items.length === 1 && !items[0].variantId) {
          setItems([
            { variantId: list[0].variantId, crates: 5, looseUnits: 0 },
          ]);
        }
      } catch (err: unknown) {
        console.error("Failed to load warehouse balances:", err);
      } finally {
        setLoadingBalances(false);
      }
    };
    loadBalances();
  }, [isOpen, token, branchId]);

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        variantId: warehouseBalances[0]?.variantId || "",
        crates: 0,
        looseUnits: 0,
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (
    index: number,
    field: keyof TopUpLine,
    value: string | number,
  ) => {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (items.length === 0) {
      setError("Please add at least one beverage variant for top-up");
      return;
    }

    const validItems: {
      variantId: string;
      crates: number;
      looseUnits: number;
    }[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.variantId) {
        setError(`Please select a beverage variant for row ${i + 1}`);
        return;
      }
      if (item.crates <= 0 && item.looseUnits <= 0) {
        setError(
          `Row ${i + 1} must have either positive crates or loose units`,
        );
        return;
      }
      validItems.push({
        variantId: item.variantId,
        crates: item.crates || 0,
        looseUnits: item.looseUnits || 0,
      });
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        sessionId,
        notes: notes.trim() || undefined,
        items: validItems,
      };

      const res = await fetchApi<
        { data: StockAllocationRequestDto } | StockAllocationRequestDto
      >(
        "/fleet/allocations",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        token,
      );

      const allocation = "data" in res ? res.data : res;
      onSuccess(allocation);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to submit top-up request";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-amber-500/10 via-transparent to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Request Mid-Day Top-Up Stock
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Session:{" "}
                <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                  {sessionNumber}
                </span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 flex items-center gap-2.5 text-rose-600 dark:text-rose-400 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Beverage Replenishment Lines{" "}
                  {loadingBalances && (
                    <span className="text-[10px] font-normal lowercase text-slate-400 animate-pulse">
                      (loading balances...)
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Specify crates and loose bottles needed to continue the
                  delivery route
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-semibold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </button>
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {items.map((line, idx) => {
                const bal = warehouseBalances.find(
                  (b) => b.variantId === line.variantId,
                );
                return (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center gap-2.5"
                  >
                    <div className="flex-1 min-w-0">
                      <select
                        value={line.variantId}
                        onChange={(e) =>
                          handleItemChange(idx, "variantId", e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium focus:ring-1 focus:ring-amber-500 outline-none cursor-pointer"
                      >
                        <option value="">Select beverage variant...</option>
                        {warehouseBalances.map((wb) => {
                          const crates = Math.floor(
                            wb.quantityOnHand / (wb.unitsPerCrate || 24),
                          );
                          return (
                            <option key={wb.variantId} value={wb.variantId}>
                              {wb.productName} ({wb.variantName}) — Depot has{" "}
                              {crates} crates
                            </option>
                          );
                        })}
                      </select>
                      {bal && (
                        <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                          Stock at depot:{" "}
                          {Math.floor(
                            bal.quantityOnHand / (bal.unitsPerCrate || 24),
                          )}{" "}
                          crates ({bal.quantityOnHand} units)
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <div className="w-24">
                        <label className="block text-[10px] text-slate-400 mb-0.5">
                          Crates
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={line.crates || ""}
                          onChange={(e) =>
                            handleItemChange(
                              idx,
                              "crates",
                              parseInt(e.target.value) || 0,
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                        />
                      </div>
                      <div className="w-24">
                        <label className="block text-[10px] text-slate-400 mb-0.5">
                          Loose Units
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={line.looseUnits || ""}
                          onChange={(e) =>
                            handleItemChange(
                              idx,
                              "looseUnits",
                              parseInt(e.target.value) || 0,
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                        />
                      </div>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer self-end mb-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Top-Up Urgency / Route Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Sold out of Coca-Cola 300ml at Robe Market Square, meeting top-up truck at main roundabout..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 outline-none transition"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>Submitting...</>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  Submit Top-Up Request
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
