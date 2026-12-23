"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  PackagePlus,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type VehicleDto,
  type WarehouseBalanceDto,
  type VehicleLoadingDocumentDto,
} from "@occd/contracts";
import { createStockHandover } from "@/lib/stock-handover";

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
  const [warehouseBalances, setWarehouseBalances] = useState<
    WarehouseBalanceDto[]
  >([]);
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
    if (
      preselectedVehicleId &&
      vehicles.some((v) => v.id === preselectedVehicleId)
    ) {
      setVehicleId(preselectedVehicleId);
    } else if (
      vehicles.length > 0 &&
      (!vehicleId || !vehicles.some((v) => v.id === vehicleId))
    ) {
      setVehicleId(vehicles[0].id);
    }
  }, [isOpen, preselectedVehicleId, vehicles, vehicleId]);

  // Load warehouse balances for branch
  useEffect(() => {
    if (!isOpen || !token || !branchId) return;

    const loadBalances = async () => {
      setLoadingBalances(true);
      try {
        const res = await fetchApi<
          { data: WarehouseBalanceDto[] } | WarehouseBalanceDto[]
        >(`/inventory/balances?branchId=${branchId}`, {}, token);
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
  const totalCrates = items.reduce(
    (sum, item) => sum + (Number(item.crates) || 0),
    0,
  );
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
    value: string | number,
  ) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleQuickAddVariant = (variantId: string, addCrates = 25) => {
    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.variantId === variantId);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          crates: (Number(next[existingIdx].crates) || 0) + addCrates,
        };
        return next;
      }
      if (prev.length === 1 && !prev[0].variantId && !prev[0].crates) {
        return [{ variantId, crates: addCrates, looseUnits: 0 }];
      }
      return [...prev, { variantId, crates: addCrates, looseUnits: 0 }];
    });
  };

  const handleCrateDelta = (index: number, delta: number) => {
    setItems((prev) => {
      const next = [...prev];
      const cur = Number(next[index].crates) || 0;
      next[index] = { ...next[index], crates: Math.max(0, cur + delta) };
      return next;
    });
  };

  const autoFillBalancedLoad = () => {
    if (warehouseBalances.length === 0 || !selectedVehicle) return;
    const targetCrates = selectedVehicle.capacityCrates || 400;
    const inStock = warehouseBalances.filter((b) => (b.crates || 0) > 0);
    if (inStock.length === 0) return;
    const itemsToPick = inStock.slice(0, 4);
    const perItem = Math.floor(targetCrates / itemsToPick.length);
    const newItems = itemsToPick.map((b, idx) => {
      const cratesToLoad =
        idx === 0 ? perItem + (targetCrates % itemsToPick.length) : perItem;
      return {
        variantId: b.variantId,
        crates: Math.min(cratesToLoad, b.crates || 0),
        looseUnits: 0,
      };
    });
    setItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedVehicle) return;

    if (!selectedVehicle.assignedDriverId) {
      setError(
        "Cannot load vehicle without an assigned driver. Please assign a driver to this vehicle first.",
      );
      return;
    }

    const validItems = items.filter(
      (item) => item.variantId && (item.crates > 0 || item.looseUnits > 0),
    );
    if (validItems.length === 0) {
      setError(
        "Please add at least one product with crates or loose units to load.",
      );
      return;
    }

    if (isOverCapacity) {
      setError(
        `Loading manifests cannot exceed vehicle capacity (${totalCrates} / ${maxCapacity} crates).`,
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
        token,
      );

      try {
        const balMap = new Map(warehouseBalances.map((b) => [b.variantId, b]));
        createStockHandover({
          channel: "VEHICLE",
          recipientType: "DRIVER",
          recipientId: selectedVehicle.assignedDriverId || "",
          recipientName: selectedVehicle.assignedDriverName || "Route Driver",
          vehiclePlate: `${selectedVehicle.code} (${selectedVehicle.plateNumber})`,
          branchId,
          branchName: selectedVehicle.branchName || "Branch Depot",
          type: "MORNING_LOAD",
          status: "PENDING_ACCEPTANCE",
          dispatchedBy: "Depot Dispatcher",
          totalCrates,
          totalUnits: validItems.reduce(
            (acc, it) =>
              acc +
              (Number(it.crates) *
                (balMap.get(it.variantId)?.unitsPerCrate || 24) +
                Number(it.looseUnits)),
            0,
          ),
          notes: notes.trim() || `Loading Manifest ${document.documentNumber}`,
          items: validItems.map((i) => {
            const bal = balMap.get(i.variantId);
            const upc = bal?.unitsPerCrate || 24;
            return {
              variantId: i.variantId,
              productName: bal?.productName || "Beverage Product",
              packagingType: bal?.packagingType || "RGB",
              crates: Number(i.crates) || 0,
              looseUnits: Number(i.looseUnits) || 0,
              totalUnits: Number(i.crates) * upc + Number(i.looseUnits),
            };
          }),
        });
      } catch (e) {
        console.error("Failed to sync stock handover item:", e);
      }

      onSuccess(document);
      onClose();
      setItems([{ variantId: "", crates: 0, looseUnits: 0 }]);
      setNotes("");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to record vehicle loading";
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
          ? "bg-slate-900 border border-cyan-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-6 relative overflow-hidden transition-all duration-300"
          : "bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl my-8"
      }
    >
      {inline && (
        <div className="absolute top-0 right-0 w-64 h-32 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />
      )}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
            <PackagePlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Record Vehicle Loading Manifest
            </h2>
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
              {vehicles.length === 0 ? (
                <option value="" disabled>
                  No vehicles available in depot fleet
                </option>
              ) : (
                vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.code} ({v.plateNumber}) — Cap: {v.capacityCrates} crates
                  </option>
                ))
              )}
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
              <span className="text-slate-400">
                Vehicle Loading Load Status:
              </span>
              <span
                className={
                  isOverCapacity
                    ? "text-red-400 font-bold"
                    : "text-cyan-400 font-bold"
                }
              >
                {totalCrates} / {maxCapacity} Crates (
                {Math.round((totalCrates / (maxCapacity || 1)) * 100)}%)
              </span>
            </div>
            <div className="w-full h-2 bg-slate-700/50 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  isOverCapacity ? "bg-red-500" : "bg-cyan-500"
                }`}
                style={{
                  width: `${Math.min(100, (totalCrates / (maxCapacity || 1)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Product Items Table */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-300">
              Beverage Products to Dispatch
            </label>
            <div className="flex items-center gap-2">
              {selectedVehicle && warehouseBalances.length > 0 && (
                <button
                  type="button"
                  onClick={autoFillBalancedLoad}
                  className="px-2.5 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-xs font-bold transition active:scale-95"
                >
                  ⚡ Auto-Fill Full Truckload ({selectedVehicle.capacityCrates}{" "}
                  Crates)
                </button>
              )}
              <button
                type="button"
                onClick={handleAddItem}
                className="px-3 py-1 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 text-xs font-semibold transition flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Line</span>
              </button>
            </div>
          </div>

          {/* Quick Add Warehouse Stock Chips */}
          {warehouseBalances.length > 0 && (
            <div className="p-3 bg-slate-800/40 border border-slate-700/50 rounded-2xl space-y-1.5">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                ⚡ Quick Add Warehouse In-Stock Crates:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {warehouseBalances
                  .filter((b) => (b.crates || 0) > 0)
                  .slice(0, 6)
                  .map((b) => (
                    <button
                      key={b.variantId}
                      type="button"
                      onClick={() => handleQuickAddVariant(b.variantId, 25)}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-cyan-950/40 text-slate-300 hover:text-cyan-300 border border-slate-700/60 text-[10px] font-medium transition active:scale-95 flex items-center gap-1"
                    >
                      <Plus className="w-2.5 h-2.5 text-cyan-400" />
                      <span>
                        {b.productName} ({b.variantSku || b.variantName}) +25 cr
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {loadingBalances ? (
            <div className="py-4 text-center text-xs text-slate-400">
              Loading available warehouse inventory...
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item, idx) => {
                const balance = warehouseBalances.find(
                  (b) => b.variantId === item.variantId,
                );
                const availableCrates = balance?.crates || 0;

                return (
                  <div
                    key={idx}
                    className="p-3.5 bg-slate-800/60 border border-slate-700/60 rounded-2xl grid grid-cols-12 gap-3 items-center"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <select
                        value={item.variantId}
                        onChange={(e) =>
                          handleItemChange(idx, "variantId", e.target.value)
                        }
                        required
                        className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                      >
                        <option value="">-- Select Product Variant --</option>
                        {warehouseBalances.map((b) => (
                          <option key={b.variantId} value={b.variantId}>
                            {b.productName} ({b.variantName}) — Available:{" "}
                            {b.displayQuantity}
                          </option>
                        ))}
                      </select>
                      {balance && (
                        <div className="text-[11px] text-slate-400 mt-1">
                          Available in Warehouse: {availableCrates} crates
                        </div>
                      )}
                    </div>

                    <div className="col-span-6 sm:col-span-4">
                      <label className="block text-[10px] text-slate-400 mb-0.5">
                        Crates
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          value={item.crates}
                          onChange={(e) =>
                            handleItemChange(
                              idx,
                              "crates",
                              Math.max(0, Number(e.target.value)),
                            )
                          }
                          className="w-16 bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded-xl px-2 py-1.5 text-xs text-white outline-none font-mono font-bold text-right"
                        />
                        <button
                          type="button"
                          onClick={() => handleCrateDelta(idx, 10)}
                          className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-cyan-300 border border-slate-700 active:scale-95 transition"
                          title="Add 10 crates"
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCrateDelta(idx, 50)}
                          className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-cyan-300 border border-slate-700 active:scale-95 transition"
                          title="Add 50 crates"
                        >
                          +50
                        </button>
                      </div>
                    </div>

                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-0.5">
                        Loose (pcs)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={item.looseUnits}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            "looseUnits",
                            Math.max(0, Number(e.target.value)),
                          )
                        }
                        className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none font-mono text-right"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-1 flex justify-end">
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
