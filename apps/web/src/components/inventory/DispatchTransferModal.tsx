"use client";

import React, { useState } from "react";
import { X, Send, Truck, AlertTriangle, Loader2 } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  type StockTransferDto,
  type DispatchStockTransferInput,
} from "@occd/contracts";

interface DispatchTransferModalProps {
  isOpen: boolean;
  transfer: StockTransferDto | null;
  onClose: () => void;
  onSuccess: (result: StockTransferDto) => void;
}

export function DispatchTransferModal({
  isOpen,
  transfer,
  onClose,
  onSuccess,
}: DispatchTransferModalProps) {
  const { accessToken } = useAuth();

  const [vehiclePlate, setVehiclePlate] = useState(
    transfer?.vehiclePlateNumber || "",
  );
  const [driverName, setDriverName] = useState(transfer?.driverName || "");
  const [dispatchNotes, setDispatchNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !transfer) return null;

  const totalCrates = Math.floor((transfer.totalRequestedUnits || 0) / 24);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const payload: DispatchStockTransferInput = {
        notes: dispatchNotes.trim() || undefined,
      };

      const result = await fetchApi<StockTransferDto>(
        `/inventory/transfers/${transfer.id}/dispatch`,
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
          : "Failed to dispatch stock transfer";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-100">
                Dispatch Stock Transfer
              </h2>
              <p className="text-xs text-zinc-400">
                Transfer #{transfer.transferNumber} •{" "}
                {transfer.sourceBranchName} → {transfer.destinationBranchName}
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
        <form
          onSubmit={handleSubmit}
          className="p-6 overflow-y-auto flex-1 space-y-5"
        >
          {error && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* In-Transit Isolation Notice */}
          <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-xs space-y-1.5 text-zinc-300">
            <div className="flex items-center gap-2 font-semibold text-indigo-400">
              <Truck className="w-4 h-4" />
              <span>In-Transit Stock Isolation Rule</span>
            </div>
            <p className="text-zinc-400 leading-relaxed">
              Upon dispatch, physical inventory ({totalCrates} crates /{" "}
              {transfer.totalRequestedUnits?.toLocaleString()} bottles) will be{" "}
              <span className="text-zinc-200 font-medium">
                immediately deducted
              </span>{" "}
              from {transfer.sourceBranchName} and marked as{" "}
              <span className="text-indigo-400 font-medium">
                IN-TRANSIT (isolated on truck)
              </span>
              . Stock will NOT be accessible at {transfer.destinationBranchName}{" "}
              until receipt is physically verified at the destination gate.
            </p>
          </div>

          {/* Manifest Summary */}
          <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800/80 space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Dispatch Manifest
            </h4>
            <div className="divide-y divide-zinc-800/60 text-xs">
              {transfer.items.map((item) => {
                const crates = Math.floor(
                  item.quantityRequested / (item.unitsPerCrate || 24),
                );
                const loose =
                  item.quantityRequested % (item.unitsPerCrate || 24);
                return (
                  <div
                    key={item.id}
                    className="py-2 flex items-center justify-between"
                  >
                    <div>
                      <span className="font-medium text-zinc-200">
                        {item.productName} — {item.variantName}
                      </span>
                      <span className="text-zinc-500 block text-[11px] font-mono">
                        {item.variantSku}
                      </span>
                    </div>
                    <div className="text-right font-mono">
                      <span className="font-semibold text-zinc-100">
                        {crates} crates {loose > 0 ? `+ ${loose} units` : ""}
                      </span>
                      <span className="text-zinc-500 block text-[11px]">
                        ({item.quantityRequested.toLocaleString()} bottles)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Transport Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Assigned Truck Plate #
              </label>
              <input
                type="text"
                placeholder="e.g. ET-3-12345 (Isuzu NPR)"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                Driver Name
              </label>
              <input
                type="text"
                placeholder="e.g. Ahmed Kemal"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
              Dispatch Verification Notes
            </label>
            <input
              type="text"
              placeholder="e.g. Verified seal #488192, loaded by Bale Robe Bay 2 team"
              value={dispatchNotes}
              onChange={(e) => setDispatchNotes(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50"
            />
          </div>

          {/* Footer inside form */}
          <div className="pt-4 border-t border-zinc-800 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white font-bold rounded-xl text-xs transition-all shadow-lg flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Deducting & Dispatching...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Confirm Dispatch (Put In-Transit)
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
