"use client";

import React, { useState } from "react";
import { X, Truck, AlertCircle } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type VehicleDto } from "@occd/contracts";

interface RegisterVehicleModalProps {
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  branchId: string;
  token: string | null;
  onSuccess: (vehicle: VehicleDto) => void;
}

export function RegisterVehicleModal({
  isOpen,
  inline = true,
  onClose,
  branchId,
  token,
  onSuccess,
}: RegisterVehicleModalProps) {
  const [code, setCode] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [model, setModel] = useState("");
  const [capacityCrates, setCapacityCrates] = useState<number>(200);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!code.trim() || !plateNumber.trim()) {
      setError("Fleet Code and Plate Number are required.");
      return;
    }

    if (capacityCrates <= 0) {
      setError("Crate capacity must be greater than zero.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const created = await fetchApi<VehicleDto>(
        "/fleet/vehicles",
        {
          method: "POST",
          body: JSON.stringify({
            branchId,
            code: code.trim().toUpperCase(),
            plateNumber: plateNumber.trim().toUpperCase(),
            model: model.trim() || undefined,
            capacityCrates: Number(capacityCrates),
            status: "ACTIVE",
          }),
        },
        token
      );

      onSuccess(created);
      onClose();
      setCode("");
      setPlateNumber("");
      setModel("");
      setCapacityCrates(200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to register vehicle";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className={inline ? "bg-slate-900 border border-cyan-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300" : "bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />}
      <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60 rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Register Fleet Vehicle</h2>
            <p className="text-xs text-slate-400">Add delivery truck or van to depot</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-2.5 text-xs text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Vehicle Fleet Code *
              </label>
              <input
                type="text"
                placeholder="e.g. TRK-01"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                className="w-full bg-slate-800/80 border border-slate-700 focus:border-cyan-500 rounded-2xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                License Plate Number *
              </label>
              <input
                type="text"
                placeholder="e.g. ET-3-A1234"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                required
                className="w-full bg-slate-800/80 border border-slate-700 focus:border-cyan-500 rounded-2xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Make & Model
            </label>
            <input
              type="text"
              placeholder="e.g. Isuzu NPR 2024 / FSR Turbo"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700 focus:border-cyan-500 rounded-2xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Maximum Crate Capacity *
            </label>
            <input
              type="number"
              min={1}
              max={2000}
              value={capacityCrates}
              onChange={(e) => setCapacityCrates(Number(e.target.value))}
              required
              className="w-full bg-slate-800/80 border border-slate-700 focus:border-cyan-500 rounded-2xl px-4 py-2.5 text-sm text-white outline-none transition"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Dispatch loading checks strictly reject loading manifests exceeding this limit.
            </p>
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
              disabled={loading}
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition disabled:opacity-50"
            >
              {loading ? "Registering..." : "Register Vehicle"}
            </button>
          </div>
        </form>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      {content}
    </div>
  );
}
