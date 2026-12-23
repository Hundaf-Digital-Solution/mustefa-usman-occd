"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Sunrise,
  Plus,
  Trash2,
  AlertCircle,
  Truck,
  User,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type VehicleDto,
  type DriverDto,
  type WarehouseBalanceDto,
  type DailyStockSessionDto,
} from "@occd/contracts";

interface LoadingLine {
  variantId: string;
  crates: number;
  looseUnits: number;
}

interface StartMorningSessionModalProps {
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  branchId: string;
  token: string | null;
  vehicles: VehicleDto[];
  preselectedVehicleId?: string;
  preselectedDriverId?: string;
  onSuccess: (session: DailyStockSessionDto) => void;
}

export function StartMorningSessionModal({
  isOpen,
  inline = false,
  onClose,
  branchId,
  token,
  vehicles,
  preselectedVehicleId,
  preselectedDriverId,
  onSuccess,
}: StartMorningSessionModalProps) {
  const [vehicleId, setVehicleId] = useState<string>("");
  const [driverId, setDriverId] = useState<string>("");
  const [drivers, setDrivers] = useState<DriverDto[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [sessionDate, setSessionDate] = useState<string>(
    new Date().toISOString().split("T")[0],
  );
  const [warehouseBalances, setWarehouseBalances] = useState<
    WarehouseBalanceDto[]
  >([]);
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [items, setItems] = useState<LoadingLine[]>([]);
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

  // Load drivers for branch
  useEffect(() => {
    if (!isOpen || !token || !branchId) return;
    const loadDrivers = async () => {
      setLoadingDrivers(true);
      try {
        const res = await fetchApi<{ data: DriverDto[] } | DriverDto[]>(
          `/fleet/drivers?branchId=${branchId}`,
          {},
          token,
        );
        const list = Array.isArray(res) ? res : res.data || [];
        setDrivers(list);
        if (preselectedDriverId) {
          setDriverId(preselectedDriverId);
        } else if (list.length > 0 && !driverId) {
          setDriverId(list[0].id);
        }
      } catch (err: unknown) {
        console.error("Failed to load drivers:", err);
      } finally {
        setLoadingDrivers(false);
      }
    };
    loadDrivers();
  }, [isOpen, token, branchId, preselectedDriverId, driverId]);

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
      } catch (err: unknown) {
        console.error("Failed to load warehouse balances:", err);
      } finally {
        setLoadingBalances(false);
      }
    };
    loadBalances();
  }, [isOpen, token, branchId]);

  // Handle vehicle change -> auto-select assigned driver if available
  const handleVehicleChange = (vId: string) => {
    setVehicleId(vId);
    const assigned = drivers.find((d) => d.assignedVehicleId === vId);
    if (assigned) {
      setDriverId(assigned.id);
    }
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, { variantId: "", crates: 0, looseUnits: 0 }]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (
    index: number,
    field: keyof LoadingLine,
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
    if (!vehicleId) {
      setError("Please select a delivery vehicle");
      return;
    }
    if (!driverId) {
      setError("Please select an authorized route driver");
      return;
    }

    // Validate loading items if specified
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
        branchId,
        vehicleId,
        driverId,
        sessionDate,
        notes: notes.trim() || undefined,
        items: validItems.length > 0 ? validItems : undefined,
      };

      const res = await fetchApi<
        { data: DailyStockSessionDto } | DailyStockSessionDto
      >(
        "/fleet/sessions",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        token,
      );

      const session = "data" in res ? res.data : res;
      onSuccess(session);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to open daily stock session";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className={
        inline
          ? "w-full"
          : "fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto"
      }
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-amber-500/10 via-transparent to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Sunrise className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Start Morning Shift & Open Daily Session
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dispatch vehicle route with morning loading and live stock
                reconciliation tracking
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
          {/* Top Form Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Vehicle Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-slate-400" />
                Delivery Truck *
              </label>
              <select
                value={vehicleId}
                onChange={(e) => handleVehicleChange(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none transition cursor-pointer"
              >
                <option value="">Select vehicle...</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.code} — {v.plateNumber} ({v.capacityCrates} crates)
                  </option>
                ))}
              </select>
            </div>

            {/* Driver Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                Route Driver *
              </label>
              <select
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                required
                disabled={loadingDrivers}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none transition cursor-pointer disabled:opacity-50"
              >
                <option value="">Select driver...</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName || d.phone || d.licenseNumber}
                  </option>
                ))}
              </select>
            </div>

            {/* Session Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Shift Date *
              </label>
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none transition"
              />
            </div>
          </div>

          {/* Morning Stock Loading (Optional / Initial load) */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Morning Truck Loading (Optional){" "}
                  {loadingBalances && (
                    <span className="text-[10px] font-normal lowercase text-slate-400 animate-pulse">
                      (loading balances...)
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Deducts warehouse inventory and credits truck mobile balance
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-semibold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            </div>

            {items.length === 0 ? (
              <div className="py-6 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-xs text-slate-400">
                  No initial morning loading items specified. Truck can be
                  loaded or topped up later.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {items.map((line, idx) => {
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
                            const unitsPerCrate = wb.unitsPerCrate || 24;
                            const crates = Math.floor(
                              wb.quantityOnHand / unitsPerCrate,
                            );
                            const loose = wb.quantityOnHand % unitsPerCrate;
                            return (
                              <option key={wb.variantId} value={wb.variantId}>
                                {wb.productName} ({wb.variantName}) — {crates}{" "}
                                crates, {loose} loose in warehouse
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <div className="w-24">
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
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                          />
                        </div>
                        <div className="w-24">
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
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Shift Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Morning Shift Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Route destination (e.g. Robe City Market, Goba main street), specific customer orders, or truck pre-check notes..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 outline-none transition"
            />
          </div>

          {/* Footer Actions */}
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
                <>Opening Session...</>
              ) : (
                <>
                  <Sunrise className="w-4 h-4" />
                  Open Daily Shift Session
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
