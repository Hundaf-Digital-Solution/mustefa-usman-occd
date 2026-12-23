"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  CheckSquare,
  Plus,
  Trash2,
  AlertCircle,
  RotateCcw,
  CircleDollarSign,
  Boxes,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { VEHICLE_RETURN_TYPE } from "@occd/config";
import {
  type VehicleBalanceDto,
  type DailyStockSessionDto,
} from "@occd/contracts";

interface ReturnItemLine {
  variantId: string;
  returnType: string;
  crates: number;
  looseUnits: number;
}

interface CloseSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: DailyStockSessionDto;
  token: string | null;
  onSuccess: (closedSession: DailyStockSessionDto) => void;
}

export function CloseSessionModal({
  isOpen,
  onClose,
  session,
  token,
  onSuccess,
}: CloseSessionModalProps) {
  const [balances, setBalances] = useState<VehicleBalanceDto[]>([]);
  const [items, setItems] = useState<ReturnItemLine[]>([]);
  const [returnedEmptiesCrates, setReturnedEmptiesCrates] = useState<number>(0);
  const [returnedEmptiesLooseBottles, setReturnedEmptiesLooseBottles] =
    useState<number>(0);
  const [cashHandedIn, setCashHandedIn] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load vehicle balances for this vehicle
  useEffect(() => {
    if (!isOpen || !token || !session.vehicleId) return;
    const loadBalances = async () => {
      setLoadingBalances(true);
      try {
        const res = await fetchApi<
          { data: VehicleBalanceDto[] } | VehicleBalanceDto[]
        >(`/fleet/vehicles/${session.vehicleId}/balances`, {}, token);
        const list = Array.isArray(res) ? res : res.data || [];
        setBalances(list);

        // Pre-populate return items with on-hand items that have positive stock
        const defaultLines: ReturnItemLine[] = list
          .filter((b) => (b.quantityOnHand || 0) > 0)
          .map((b) => ({
            variantId: b.variantId,
            returnType: VEHICLE_RETURN_TYPE.SALEABLE,
            crates: b.crates || 0,
            looseUnits: b.looseUnits || 0,
          }));
        setItems(defaultLines);
      } catch (err: unknown) {
        console.error("Failed to load vehicle balances:", err);
      } finally {
        setLoadingBalances(false);
      }
    };
    loadBalances();
  }, [isOpen, token, session.vehicleId]);

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        variantId: balances[0]?.variantId || "",
        returnType: VEHICLE_RETURN_TYPE.SALEABLE,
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
    field: keyof ReturnItemLine,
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

    // Filter valid return items
    const validItems: {
      variantId: string;
      returnType:
        | typeof VEHICLE_RETURN_TYPE.SALEABLE
        | typeof VEHICLE_RETURN_TYPE.DAMAGED;
      crates: number;
      looseUnits: number;
    }[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.variantId && (item.crates > 0 || item.looseUnits > 0)) {
        validItems.push({
          variantId: item.variantId,
          returnType: item.returnType as
            | typeof VEHICLE_RETURN_TYPE.SALEABLE
            | typeof VEHICLE_RETURN_TYPE.DAMAGED,
          crates: item.crates || 0,
          looseUnits: item.looseUnits || 0,
        });
      }
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        returnedItems: validItems.length > 0 ? validItems : undefined,
        returnedEmptiesCrates: returnedEmptiesCrates || 0,
        returnedEmptiesLooseBottles: returnedEmptiesLooseBottles || 0,
        cashHandedIn: cashHandedIn
          ? Math.round(parseFloat(cashHandedIn) * 100)
          : undefined,
        notes: notes.trim() || undefined,
      };

      const res = await fetchApi<
        { data: DailyStockSessionDto } | DailyStockSessionDto
      >(
        `/fleet/sessions/${session.id}/close`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        token,
      );

      const closed = "data" in res ? res.data : res;
      onSuccess(closed);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to close daily session";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-emerald-500/10 via-transparent to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Close Daily Shift & Return Truck
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Session:{" "}
                <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                  {session.sessionNumber}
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
          {/* Unsold Goods Unloading Section */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Boxes className="w-3.5 h-3.5 text-emerald-500" />
                  1. Unsold Stock Returns (Depot Offload){" "}
                  {loadingBalances && (
                    <span className="text-[10px] font-normal lowercase text-slate-400 animate-pulse">
                      (loading truck balances...)
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Saleable bottles return to depot stock; broken/damaged bottles
                  are written off
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </button>
            </div>

            {items.length === 0 ? (
              <div className="py-5 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-xs text-slate-400">
                  Zero unsold stock returned. Entire morning load & top-ups were
                  sold on the route.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {items.map((line, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <select
                        value={line.variantId}
                        onChange={(e) =>
                          handleItemChange(idx, "variantId", e.target.value)
                        }
                        className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium focus:ring-1 focus:ring-emerald-500 outline-none cursor-pointer"
                      >
                        <option value="">Select beverage...</option>
                        {balances.map((b) => (
                          <option key={b.variantId} value={b.variantId}>
                            {b.productName} ({b.variantName}) — Truck on-hand:{" "}
                            {b.crates} crates ({b.quantityOnHand} units)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <select
                        value={line.returnType}
                        onChange={(e) =>
                          handleItemChange(idx, "returnType", e.target.value)
                        }
                        className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
                      >
                        <option value={VEHICLE_RETURN_TYPE.SALEABLE}>
                          Saleable (Good)
                        </option>
                        <option value={VEHICLE_RETURN_TYPE.DAMAGED}>
                          Damaged (Breakage)
                        </option>
                      </select>

                      <input
                        type="number"
                        min="0"
                        placeholder="Crates"
                        value={line.crates || ""}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "crates",
                            parseInt(e.target.value) || 0,
                          )
                        }
                        className="w-20 px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-emerald-500 outline-none"
                      />

                      <input
                        type="number"
                        min="0"
                        placeholder="Loose"
                        value={line.looseUnits || ""}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "looseUnits",
                            parseInt(e.target.value) || 0,
                          )
                        }
                        className="w-20 px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-emerald-500 outline-none"
                      />

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Customer Empties Returned */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
              2. Customer Empties Collected (Returnable RGB Crates & Bottles)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
              Standard 24-bottle crate equivalents and loose glass bottles
              brought back from customers
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Crates Returned (24 bottles each)
                </label>
                <input
                  type="number"
                  min="0"
                  value={returnedEmptiesCrates || ""}
                  onChange={(e) =>
                    setReturnedEmptiesCrates(parseInt(e.target.value) || 0)
                  }
                  placeholder="e.g. 15"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-mono focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Loose Bottles Returned
                </label>
                <input
                  type="number"
                  min="0"
                  value={returnedEmptiesLooseBottles || ""}
                  onChange={(e) =>
                    setReturnedEmptiesLooseBottles(
                      parseInt(e.target.value) || 0,
                    )
                  }
                  placeholder="e.g. 8"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-mono focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>

            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Total physical empties returned:{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {(returnedEmptiesCrates || 0) * 24 +
                  (returnedEmptiesLooseBottles || 0)}{" "}
                bottles
              </span>
            </div>
          </div>

          {/* Cash Collected Hand-in */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <CircleDollarSign className="w-3.5 h-3.5 text-emerald-500" />
              3. Cash Handed In to Depot Cashier
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
              Physical cash handed over at the end of the shift (ETB)
            </p>
            <div className="w-full sm:w-64">
              <input
                type="number"
                step="0.01"
                min="0"
                value={cashHandedIn}
                onChange={(e) => setCashHandedIn(e.target.value)}
                placeholder="0.00 ETB"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-mono font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Closing & Reconciliation Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. 2 bottles broken on cobblestone road in Robe market; customer credit collection notes..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 outline-none transition"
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
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>Reconciling & Closing...</>
              ) : (
                <>
                  <CheckSquare className="w-4 h-4" />
                  Close Shift & Reconcile
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
