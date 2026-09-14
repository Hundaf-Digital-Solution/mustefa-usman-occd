"use client";

import React, { useState, useEffect } from "react";
import { X, PackagePlus, Plus, Trash2, AlertCircle, CheckCircle2 } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type VehicleDto,
  type WarehouseBalanceDto,
  type VehicleLoadingDocumentDto,
} from "@occd/contracts";

interface LoadingItemLine {
  variantId: string;
  crates: number;
  looseUnits: number;
}

interface VehicleLoadingModalProps {
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  branchId: string;
  token: string | null;
  vehicles: VehicleDto[];
  preselectedVehicleId?: string;
  onSuccess: (document: VehicleLoadingDocumentDto) => void;
}

export function VehicleLoadingModal({
  isOpen,
  inline = true,
  onClose,
  branchId,
  token,
  vehicles,
  preselectedVehicleId,
  onSuccess,
}: VehicleLoadingModalProps) {
  const [vehicleId, setVehicleId] = useState<string>("");
  const [warehouseBalances, setWarehouseBalances] = useState<WarehouseBalanceDto[]>([]);
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [items, setItems] = useState<LoadingItemLine[]>([
    { variantId: "", crates: 0, looseUnits: 0 },
  ]);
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

  // Load warehouse balances for branch
  useEffect(() => {
    if (!isOpen || !token || !branchId) return;

    const loadBalances = async () => {
      setLoadingBalances(true);
      try {
        const res = await fetchApi<{ data: WarehouseBalanceDto[] } | WarehouseBalanceDto[]>(
          `/inventory/balances?branchId=${branchId}`,
          {},
          token
        );
        const list = Array.isArray(res) ? res : res.data || [];
        setWarehouseBalances(list);
      } catch (err: unknown) {
        console.error("Failed to load warehouse stock balances:", err);
      } finally {
        setLoadingBalances(false);
      }
    };

    loadBalances();
  }, [isOpen, token, branchId]);

  if (!isOpen) return null;

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);

  // Calculate totals
  const totalCrates = items.reduce((sum, item) => sum + (Number(item.crates) || 0), 0);
  const maxCapacity = selectedVehicle?.capacityCrates || 0;
  const isOverCapacity = maxCapacity > 0 && totalCrates > maxCapacity;

  const handleAddItem = () => {
    setItems((prev) => [...prev, { variantId: "", crates: 0, looseUnits: 0 }]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (
    index: number,
    field: keyof LoadingItemLine,
    value: string | number
  ) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedVehicle) return;

    if (!selectedVehicle.assignedDriverId) {
      setError(
        "Cannot load vehicle without an assigned driver. Please assign a driver to this vehicle first."
      );
      return;
    }

    const validItems = items.filter((item) => item.variantId && (item.crates > 0 || item.looseUnits > 0));
    if (validItems.length === 0) {
      setError("Please add at least one product with crates or loose units to load.");
      return;
    }

    if (isOverCapacity) {
      setError(
        `Loading manifests cannot exceed vehicle capacity (${totalCrates} / ${maxCapacity} crates).`
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const document = await fetchApi<VehicleLoadingDocumentDto>(
        "/fleet/loadings",
        {
          method: "POST",
          body: JSON.stringify({
            branchId,
            vehicleId: selectedVehicle.id,
            driverId: selectedVehicle.assignedDriverId,
            notes: notes.trim() || undefined,
            items: validItems.map((i) => ({
              variantId: i.variantId,
              crates: Number(i.crates) || 0,
              looseUnits: Number(i.looseUnits) || 0,
            })),
          }),
        },
        token
      );

      onSuccess(document);
      onClose();
      setItems([{ variantId: "", crates: 0, looseUnits: 0 }]);
      setNotes("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record vehicle loading";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className={inline ? "bg-slate-900 border border-cyan-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-6 relative overflow-hidden transition-all duration-300" : "bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl my-8"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
            <PackagePlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Record Vehicle Loading Manifest</h2>
            <p className="text-xs text-slate-400">
              Dispatch warehouse inventory into mobile delivery truck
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

          {/* Vehicle Selection & Driver Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Target Vehicle *
              </label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                required
                className="w-full bg-slate-800/80 border border-slate-700 focus:border-cyan-500 rounded-2xl px-4 py-2.5 text-sm text-white outline-none transition"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.code} ({v.plateNumber}) — Cap: {v.capacityCrates} crates
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Assigned Driver
              </label>
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl px-4 py-2.5 text-sm text-slate-200">
                {selectedVehicle?.assignedDriverName ? (
                  <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {selectedVehicle.assignedDriverName}
                  </span>
                ) : (
                  <span className="text-amber-400 text-xs">
                    No driver assigned (assignment required)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Crate Capacity Progress Indicator */}
          {selectedVehicle && (
            <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-slate-400">Vehicle Loading Load Status:</span>
                <span
                  className={
                    isOverCapacity
                      ? "text-red-400 font-bold"
                      : "text-cyan-400 font-bold"
                  }
                >
                  {totalCrates} / {maxCapacity} Crates ({Math.round((totalCrates / (maxCapacity || 1)) * 100)}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-700/50 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    isOverCapacity ? "bg-red-500" : "bg-cyan-500"
                  }`}
                  style={{ width: `${Math.min(100, (totalCrates / (maxCapacity || 1)) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Product Items Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Beverage Products to Dispatch
              </label>
              <button
                type="button"
                onClick={handleAddItem}
                className="px-3 py-1 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 text-xs font-semibold transition flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            </div>

            {loadingBalances ? (
              <div className="py-4 text-center text-xs text-slate-400">
                Loading available warehouse inventory...
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item, idx) => {
                  const balance = warehouseBalances.find((b) => b.variantId === item.variantId);
                  const availableCrates = balance?.crates || 0;

                  return (
                    <div
                      key={idx}
                      className="p-3.5 bg-slate-800/60 border border-slate-700/60 rounded-2xl grid grid-cols-12 gap-3 items-center"
                    >
                      <div className="col-span-12 sm:col-span-6">
                        <select
                          value={item.variantId}
                          onChange={(e) => handleItemChange(idx, "variantId", e.target.value)}
                          required
                          className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                        >
                          <option value="">-- Select Product Variant --</option>
                          {warehouseBalances.map((b) => (
                            <option key={b.variantId} value={b.variantId}>
                              {b.productName} ({b.variantName}) — Available: {b.displayQuantity}
                            </option>
                          ))}
                        </select>
                        {balance && (
                          <div className="text-[11px] text-slate-400 mt-1">
                            Available in Warehouse: {availableCrates} crates
                          </div>
                        )}
                      </div>

                      <div className="col-span-5 sm:col-span-2">
                        <label className="block text-[10px] text-slate-400 mb-0.5">Crates</label>
                        <input
                          type="number"
                          min={0}
                          value={item.crates}
                          onChange={(e) =>
                            handleItemChange(idx, "crates", Math.max(0, Number(e.target.value)))
                          }
                          className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
                        />
                      </div>

                      <div className="col-span-5 sm:col-span-2">
                        <label className="block text-[10px] text-slate-400 mb-0.5">Loose Bottles</label>
                        <input
                          type="number"
                          min={0}
                          value={item.looseUnits}
                          onChange={(e) =>
                            handleItemChange(idx, "looseUnits", Math.max(0, Number(e.target.value)))
                          }
                          className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
                        />
                      </div>

                      <div className="col-span-2 sm:col-span-2 flex justify-end">
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition mt-3 sm:mt-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dispatch Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Manifest Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Morning delivery route dispatch to Robe town market"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700 focus:border-cyan-500 rounded-2xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition"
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
              disabled={submitting || isOverCapacity}
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition disabled:opacity-50"
            >
              {submitting ? "Dispatching..." : "Confirm & Dispatch Load"}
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
