"use client";

import React, { useState, useEffect, useCallback } from "react";
import { X, Boxes, Truck, AlertCircle, RefreshCw } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type VehicleDto, type VehicleBalanceDto } from "@occd/contracts";

interface VehicleStockModalProps {
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  vehicle: VehicleDto | null;
  token: string | null;
  onLoadClick?: () => void;
  onReturnClick?: () => void;
}

export function VehicleStockModal({
  isOpen,
  inline = true,
  onClose,
  vehicle,
  token,
  onLoadClick,
  onReturnClick,
}: VehicleStockModalProps) {
  const [balances, setBalances] = useState<VehicleBalanceDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStock = useCallback(async () => {
    if (!vehicle || !token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<VehicleBalanceDto[]>(
        `/fleet/vehicles/${vehicle.id}/balances`,
        {},
        token,
      );
      setBalances(Array.isArray(res) ? res : []);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load mobile stock";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [vehicle, token]);

  useEffect(() => {
    if (isOpen && vehicle && token) {
      loadStock();
    }
  }, [isOpen, vehicle, token, loadStock]);

  if (!isOpen || !vehicle) return null;

  const totalCratesLoaded = balances.reduce(
    (sum, b) => sum + (b.crates || 0),
    0,
  );
  const totalBaseUnits = balances.reduce(
    (sum, b) => sum + (b.quantityOnHand || 0),
    0,
  );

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
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Mobile Inventory on Vehicle
            </h2>
            <p className="text-xs text-slate-400">
              {vehicle.code} — {vehicle.plateNumber} (Driver:{" "}
              {vehicle.assignedDriverName || "Unassigned"})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadStock}
            disabled={loading}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Refresh stock"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-2.5 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Quick Metrics Bar */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 bg-slate-800/50 border border-slate-700/60 rounded-2xl">
            <div className="text-[11px] text-slate-400 font-medium">
              Loaded Crates
            </div>
            <div className="text-lg font-black text-cyan-400 mt-0.5">
              {totalCratesLoaded} crates
            </div>
          </div>
          <div className="p-3.5 bg-slate-800/50 border border-slate-700/60 rounded-2xl">
            <div className="text-[11px] text-slate-400 font-medium">
              Total Base Units
            </div>
            <div className="text-lg font-black text-white mt-0.5">
              {totalBaseUnits} units
            </div>
          </div>
          <div className="p-3.5 bg-slate-800/50 border border-slate-700/60 rounded-2xl">
            <div className="text-[11px] text-slate-400 font-medium">
              Vehicle Capacity
            </div>
            <div className="text-lg font-black text-slate-300 mt-0.5">
              {vehicle.capacityCrates} crates
            </div>
          </div>
        </div>

        {/* Stock Table */}
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Loading stock balances...
          </div>
        ) : balances.length === 0 ? (
          <div className="p-8 bg-slate-800/30 border border-slate-700/40 rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-500 mx-auto">
              <Truck className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-300">
              Vehicle is Empty
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              No active mobile inventory is currently loaded onto this vehicle.
              Dispatch a loading manifest to add route stock.
            </p>
          </div>
        ) : (
          <div className="border border-slate-800 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 font-semibold">
                <tr>
                  <th className="px-4 py-3">Beverage Product</th>
                  <th className="px-4 py-3">Packaging</th>
                  <th className="px-4 py-3 text-right">Crates Breakdown</th>
                  <th className="px-4 py-3 text-right">Total Units</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {balances.map((b) => (
                  <tr
                    key={b.variantId}
                    className="hover:bg-slate-800/40 transition"
                  >
                    <td className="px-4 py-3">
                      <div className="font-bold text-white">
                        {b.productName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {b.variantName}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-semibold">
                        {b.packagingType || "RGB"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-cyan-400">
                      {b.displayQuantity}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-white">
                      {b.quantityOnHand}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Action Footer */}
        <div className="pt-4 flex items-center justify-between border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
          >
            Close
          </button>
          <div className="flex items-center gap-2.5">
            {onReturnClick && balances.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReturnClick();
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition"
              >
                Record Evening Return
              </button>
            )}
            {onLoadClick && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLoadClick();
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition"
              >
                Load More Stock
              </button>
            )}
          </div>
        </div>
      </div>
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
