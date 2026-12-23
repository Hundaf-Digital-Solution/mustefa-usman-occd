"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  CornerDownLeft,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type VehicleDto,
  type VehicleBalanceDto,
  type VehicleReturnDocumentDto,
} from "@occd/contracts";

interface ReturnItemState {
  variantId: string;
  productName: string;
  variantName: string;
  unitsPerCrate: number;
  mobileOnHand: number;
  saleableCrates: number;
  saleableLoose: number;
  damagedLoose: number;
}

interface VehicleReturnModalProps {
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  branchId: string;
  token: string | null;
  vehicles: VehicleDto[];
  preselectedVehicleId?: string;
  onSuccess: (document: VehicleReturnDocumentDto) => void;
}

export function VehicleReturnModal({
  isOpen,
  inline = true,
  onClose,
  branchId,
  token,
  vehicles,
  preselectedVehicleId,
  onSuccess,
}: VehicleReturnModalProps) {
  const [vehicleId, setVehicleId] = useState<string>("");
  const [vehicleBalances, setVehicleBalances] = useState<VehicleBalanceDto[]>(
    [],
  );
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [items, setItems] = useState<ReturnItemState[]>([]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize selected vehicle
  useEffect(() => {
    if (!isOpen) return;
    if (preselectedVehicleId) {
      setVehicleId(preselectedVehicleId);
    } else if (vehicles.length > 0 && !vehicleId) {
      setVehicleId(vehicles[0].id);
    }
  }, [isOpen, preselectedVehicleId, vehicles, vehicleId]);

  // Load mobile stock balances for selected vehicle
  useEffect(() => {
    if (!isOpen || !token || !vehicleId) return;

    const loadBalances = async () => {
      setLoadingBalances(true);
      setError(null);
      try {
        const res = await fetchApi<VehicleBalanceDto[]>(
          `/fleet/vehicles/${vehicleId}/balances`,
          {},
          token,
        );
        const list = Array.isArray(res) ? res : [];
        setVehicleBalances(list);

        // Map into editable return state
        setItems(
          list.map((b) => ({
            variantId: b.variantId,
            productName: b.productName || "Beverage Product",
            variantName: b.variantName || "Variant",
            unitsPerCrate: b.unitsPerCrate || 24,
            mobileOnHand: b.quantityOnHand,
            saleableCrates: 0,
            saleableLoose: 0,
            damagedLoose: 0,
          })),
        );
      } catch (err: unknown) {
        console.error("Failed to load vehicle mobile balances:", err);
      } finally {
        setLoadingBalances(false);
      }
    };

    loadBalances();
  }, [isOpen, token, vehicleId]);

  if (!isOpen) return null;

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);

  const handleItemChange = (
    index: number,
    field: "saleableCrates" | "saleableLoose" | "damagedLoose",
    val: number,
  ) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: Math.max(0, val) };
      return updated;
    });
  };

  // 1-Click: Reconcile 100% remaining truck stock as clean saleable return
  const handleReturnAllSaleable = () => {
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        saleableCrates: Math.floor(item.mobileOnHand / item.unitsPerCrate),
        saleableLoose: item.mobileOnHand % item.unitsPerCrate,
        damagedLoose: 0,
      })),
    );
    setError(null);
  };

  const handleReturnItemAll = (index: number) => {
    setItems((prev) => {
      const next = [...prev];
      const it = next[index];
      next[index] = {
        ...it,
        saleableCrates: Math.floor(it.mobileOnHand / it.unitsPerCrate),
        saleableLoose: it.mobileOnHand % it.unitsPerCrate,
        damagedLoose: 0,
      };
      return next;
    });
  };

  const handleBreakageDelta = (index: number, delta: number) => {
    setItems((prev) => {
      const next = [...prev];
      const it = next[index];
      const currentDamaged = it.damagedLoose || 0;
      const newDamaged = Math.min(
        it.mobileOnHand,
        Math.max(0, currentDamaged + delta),
      );
      const remainingForSaleable = Math.max(0, it.mobileOnHand - newDamaged);
      next[index] = {
        ...it,
        damagedLoose: newDamaged,
        saleableCrates: Math.floor(remainingForSaleable / it.unitsPerCrate),
        saleableLoose: remainingForSaleable % it.unitsPerCrate,
      };
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedVehicle) return;

    if (!selectedVehicle.assignedDriverId) {
      setError("Cannot record return without an assigned driver.");
      return;
    }

    // Build payload lines
    const returnItemsPayload: Array<{
      variantId: string;
      returnType: "SALEABLE" | "DAMAGED";
      crates?: number;
      looseUnits?: number;
      units?: number;
    }> = [];

    let hasAnyReturn = false;

    for (const item of items) {
      const saleableUnits =
        item.saleableCrates * item.unitsPerCrate + item.saleableLoose;
      const damagedUnits = item.damagedLoose;
      const totalAttemptedReturn = saleableUnits + damagedUnits;

      if (totalAttemptedReturn > item.mobileOnHand) {
        setError(
          `Cannot return more stock than vehicle holds for ${item.productName}. On truck: ${item.mobileOnHand} units, attempted return: ${totalAttemptedReturn} units.`,
        );
        return;
      }

      if (saleableUnits > 0) {
        hasAnyReturn = true;
        returnItemsPayload.push({
          variantId: item.variantId,
          returnType: "SALEABLE",
          crates: item.saleableCrates,
          looseUnits: item.saleableLoose,
        });
      }

      if (damagedUnits > 0) {
        hasAnyReturn = true;
        returnItemsPayload.push({
          variantId: item.variantId,
          returnType: "DAMAGED",
          units: damagedUnits,
        });
      }
    }

    if (!hasAnyReturn) {
      setError(
        "Please specify at least one return quantity (saleable stock or breakage).",
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const document = await fetchApi<VehicleReturnDocumentDto>(
        "/fleet/returns",
        {
          method: "POST",
          body: JSON.stringify({
            branchId,
            vehicleId: selectedVehicle.id,
            driverId: selectedVehicle.assignedDriverId,
            notes: notes.trim() || undefined,
            items: returnItemsPayload,
          }),
        },
        token,
      );

      onSuccess(document);
      onClose();
      setNotes("");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to record vehicle return";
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
          ? "bg-slate-900 border border-emerald-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-6 relative overflow-hidden transition-all duration-300"
          : "bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl my-8"
      }
    >
      {inline && (
        <div className="absolute top-0 right-0 w-64 h-32 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
      )}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <CornerDownLeft className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Evening Return & Stock Reconciliation
            </h2>
            <p className="text-xs text-slate-400">
              Reconcile mobile truck inventory and write off route bottle
              breakage
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-2.5 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Vehicle Selection & Driver */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Returning Vehicle *
            </label>
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              required
              className="w-full bg-slate-800/80 border border-slate-700 focus:border-emerald-500 rounded-2xl px-4 py-2.5 text-sm text-white outline-none transition"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.code} ({v.plateNumber})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Driver Receiving From
            </label>
            <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl px-4 py-2.5 text-sm text-slate-200">
              {selectedVehicle?.assignedDriverName ? (
                <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {selectedVehicle.assignedDriverName}
                </span>
              ) : (
                <span className="text-amber-400 text-xs">
                  No driver assigned
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Stock Inventory Reconciliation List */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-300 block">
                Loaded Mobile Stock on Vehicle
              </label>
              <span className="text-[11px] text-slate-400">
                Damaged bottles are written off; saleable stock is credited back
                to depot warehouse
              </span>
            </div>
            {vehicleBalances.length > 0 && (
              <button
                type="button"
                onClick={handleReturnAllSaleable}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold transition active:scale-95 flex items-center gap-1.5"
              >
                <span>⚡ Return All Remaining Stock as Saleable</span>
              </button>
            )}
          </div>

          {loadingBalances ? (
            <div className="py-4 text-center text-xs text-slate-400">
              Loading vehicle mobile stock...
            </div>
          ) : vehicleBalances.length === 0 ? (
            <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl text-center text-xs text-slate-400">
              Vehicle does not currently hold any mobile inventory.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={item.variantId}
                  className="p-4 bg-slate-800/50 border border-slate-700/60 rounded-2xl space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">
                        {item.productName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {item.variantName} ({item.unitsPerCrate} bottles/crate)
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-400 font-bold">
                        On Truck: {item.mobileOnHand} units (
                        {Math.floor(item.mobileOnHand / item.unitsPerCrate)}{" "}
                        crt, {item.mobileOnHand % item.unitsPerCrate} btl)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleReturnItemAll(idx)}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold border border-slate-700 active:scale-95 transition"
                      >
                        Return 100%
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-700/40">
                    <div>
                      <label className="block text-[10px] font-semibold text-emerald-400 mb-1">
                        Saleable Crates Return
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={item.saleableCrates}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "saleableCrates",
                            Number(e.target.value),
                          )
                        }
                        className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-emerald-400 mb-1">
                        Saleable Loose Bottles
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={item.saleableLoose}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "saleableLoose",
                            Number(e.target.value),
                          )
                        }
                        className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none font-mono"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[10px] font-semibold text-amber-400 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Damaged / Breakage</span>
                        </label>
                        <div className="flex items-center gap-1">
                          {[1, 2, 6].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => handleBreakageDelta(idx, num)}
                              className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-[10px] text-amber-300 border border-amber-500/30 active:scale-95 transition"
                              title={`Add ${num} damaged and adjust saleable`}
                            >
                              +{num}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={item.damagedLoose}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "damagedLoose",
                            Number(e.target.value),
                          )
                        }
                        className="w-full bg-slate-900 border border-amber-500/40 focus:border-amber-500 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none font-mono"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Return Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Reconciliation Notes (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Evening route return, 2 bottles cracked during transit over gravel road"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700 focus:border-emerald-500 rounded-2xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition"
          />
        </div>

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || vehicleBalances.length === 0}
            className="px-6 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition disabled:opacity-50"
          >
            {submitting ? "Reconciling..." : "Confirm & Reconcile Return"}
          </button>
        </div>
      </form>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      {content}
    </div>
  );
}
