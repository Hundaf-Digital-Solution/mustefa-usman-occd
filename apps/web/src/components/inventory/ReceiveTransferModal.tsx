"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Download,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Boxes,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  type StockTransferDto,
  type ReceiveStockTransferInput,
} from "@occd/contracts";

interface ReceiveTransferModalProps {
  isOpen: boolean;
  transfer: StockTransferDto | null;
  onClose: () => void;
  onSuccess: (result: StockTransferDto) => void;
}

interface ReceiveLineState {
  variantId: string;
  sku: string;
  productName: string;
  variantName: string;
  unitsPerCrate: number;
  dispatchedUnits: number;
  receivedCrates: number | "";
  receivedLoose: number | "";
  damagedCrates: number | "";
  damagedLoose: number | "";
  damageNotes: string;
}

export function ReceiveTransferModal({
  isOpen,
  transfer,
  onClose,
  onSuccess,
}: ReceiveTransferModalProps) {
  const { accessToken } = useAuth();

  const [lines, setLines] = useState<ReceiveLineState[]>([]);
  const [generalNotes, setGeneralNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (transfer) {
      const initialLines: ReceiveLineState[] = transfer.items.map((item) => {
        const upc = item.unitsPerCrate || 24;
        const dispatchedUnits =
          item.quantityDispatched || item.quantityRequested;
        const crates = Math.floor(dispatchedUnits / upc);
        const loose = dispatchedUnits % upc;

        return {
          variantId: item.variantId,
          sku: item.variantSku || "SKU",
          productName: item.productName || "Product",
          variantName: item.variantName || "Variant",
          unitsPerCrate: upc,
          dispatchedUnits,
          receivedCrates: crates,
          receivedLoose: loose,
          damagedCrates: 0,
          damagedLoose: 0,
          damageNotes: "",
        };
      });
      setLines(initialLines);
      setGeneralNotes("");
      setError(null);
    }
  }, [transfer]);

  if (!isOpen || !transfer) return null;

  // Compute live totals
  let totalGoodUnits = 0;
  let totalDamagedUnits = 0;
  let totalDispatchedUnits = 0;

  for (const l of lines) {
    totalDispatchedUnits += l.dispatchedUnits;
    const rc = Number(l.receivedCrates) || 0;
    const rl = Number(l.receivedLoose) || 0;
    const good = rc * l.unitsPerCrate + rl;
    totalGoodUnits += good;

    const dc = Number(l.damagedCrates) || 0;
    const dl = Number(l.damagedLoose) || 0;
    const damaged = dc * l.unitsPerCrate + dl;
    totalDamagedUnits += damaged;
  }

  const totalAccountedUnits = totalGoodUnits + totalDamagedUnits;
  const totalShortageUnits = Math.max(
    0,
    totalDispatchedUnits - totalAccountedUnits,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const itemsPayload = [];
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        const rc = Number(l.receivedCrates) || 0;
        const rl = Number(l.receivedLoose) || 0;
        const dc = Number(l.damagedCrates) || 0;
        const dl = Number(l.damagedLoose) || 0;

        const totalAccounted =
          rc * l.unitsPerCrate + rl + (dc * l.unitsPerCrate + dl);

        if (totalAccounted > l.dispatchedUnits) {
          setError(
            `${l.productName}: Total accounted units (${totalAccounted}) cannot exceed dispatched units (${l.dispatchedUnits})`,
          );
          setSubmitting(false);
          return;
        }

        itemsPayload.push({
          variantId: l.variantId,
          receivedCrates: rc,
          receivedLooseUnits: rl,
          damagedUnits: dc * l.unitsPerCrate + dl,
          damagedCrates: dc,
          damagedLooseUnits: dl,
          notes: l.damageNotes.trim() || undefined,
        });
      }

      const payload: ReceiveStockTransferInput = {
        notes: generalNotes.trim() || undefined,
        items: itemsPayload,
      };

      const result = await fetchApi<StockTransferDto>(
        `/inventory/transfers/${transfer.id}/receive`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      onSuccess(result);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to receive stock transfer";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-100">
                Receive Stock Transfer & Log Breakage
              </h2>
              <p className="text-xs text-zinc-400">
                Transfer #{transfer.transferNumber} • Arrival at{" "}
                {transfer.destinationBranchName}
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

          {/* Shipment Info Banner */}
          <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-4">
              <div>
                <span className="text-zinc-500 text-[11px] block">
                  Origin Depot
                </span>
                <span className="font-semibold text-zinc-200">
                  {transfer.sourceBranchName}
                </span>
              </div>
              <span className="text-zinc-600">→</span>
              <div>
                <span className="text-zinc-500 text-[11px] block">
                  Receiving Depot
                </span>
                <span className="font-semibold text-amber-400">
                  {transfer.destinationBranchName}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4 border-l border-zinc-800 pl-4">
              <div>
                <span className="text-zinc-500 text-[11px] block">
                  Truck & Driver
                </span>
                <span className="font-mono text-zinc-200">
                  {transfer.vehiclePlateNumber || "Plate N/A"} •{" "}
                  {transfer.driverName || "Driver N/A"}
                </span>
              </div>
            </div>
          </div>

          {/* Line by Line Receiving with Breakage */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-zinc-300 flex items-center gap-2">
              <Boxes className="w-4 h-4 text-emerald-500" />
              Delivery Inspection & Breakage Logging
            </h4>

            <div className="space-y-3">
              {lines.map((line, idx) => {
                const rc = Number(line.receivedCrates) || 0;
                const rl = Number(line.receivedLoose) || 0;
                const goodBottles = rc * line.unitsPerCrate + rl;

                const dc = Number(line.damagedCrates) || 0;
                const dl = Number(line.damagedLoose) || 0;
                const damagedBottles = dc * line.unitsPerCrate + dl;

                const totalDispatchedCrates = Math.floor(
                  line.dispatchedUnits / line.unitsPerCrate,
                );

                return (
                  <div
                    key={line.variantId}
                    className="p-4 bg-zinc-950/70 border border-zinc-800 rounded-xl space-y-3 hover:border-zinc-700 transition-colors"
                  >
                    {/* Line Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800/60 pb-2.5">
                      <div>
                        <span className="font-semibold text-zinc-100 text-xs">
                          {line.productName} — {line.variantName}
                        </span>
                        <span className="text-[11px] text-zinc-500 font-mono ml-2">
                          ({line.sku}, {line.unitsPerCrate} upc)
                        </span>
                      </div>
                      <div className="text-xs font-mono text-zinc-400">
                        Dispatched:{" "}
                        <span className="font-semibold text-zinc-200">
                          {totalDispatchedCrates} crates
                        </span>{" "}
                        ({line.dispatchedUnits.toLocaleString()} bottles)
                      </div>
                    </div>

                    {/* Quantity Inputs Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      {/* Good Received Crates */}
                      <div>
                        <label className="block text-[11px] font-semibold text-emerald-400 mb-1">
                          ✓ Good Crates Received
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={line.receivedCrates}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0);
                            setLines((prev) => {
                              const next = [...prev];
                              next[idx].receivedCrates = val;
                              return next;
                            });
                          }}
                          className="w-full bg-zinc-900 border border-zinc-700 px-3 py-1.5 rounded-lg text-zinc-100 font-mono text-xs focus:outline-none focus:border-emerald-500/50"
                        />
                      </div>

                      {/* Good Loose Bottles */}
                      <div>
                        <label className="block text-[11px] font-semibold text-emerald-400 mb-1">
                          ✓ Good Loose Bottles
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={line.receivedLoose}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0);
                            setLines((prev) => {
                              const next = [...prev];
                              next[idx].receivedLoose = val;
                              return next;
                            });
                          }}
                          className="w-full bg-zinc-900 border border-zinc-700 px-3 py-1.5 rounded-lg text-zinc-100 font-mono text-xs focus:outline-none focus:border-emerald-500/50"
                        />
                      </div>

                      {/* Damaged / Broken Crates */}
                      <div>
                        <label className="block text-[11px] font-semibold text-rose-400 mb-1">
                          ⚠ Broken/Damaged Crates
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={line.damagedCrates}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0);
                            setLines((prev) => {
                              const next = [...prev];
                              next[idx].damagedCrates = val;
                              return next;
                            });
                          }}
                          className="w-full bg-zinc-900 border border-rose-900/40 px-3 py-1.5 rounded-lg text-rose-300 font-mono text-xs focus:outline-none focus:border-rose-500/50"
                        />
                      </div>

                      {/* Damaged / Broken Loose Bottles */}
                      <div>
                        <label className="block text-[11px] font-semibold text-rose-400 mb-1">
                          ⚠ Broken Loose Bottles
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={line.damagedLoose}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0);
                            setLines((prev) => {
                              const next = [...prev];
                              next[idx].damagedLoose = val;
                              return next;
                            });
                          }}
                          className="w-full bg-zinc-900 border border-rose-900/40 px-3 py-1.5 rounded-lg text-rose-300 font-mono text-xs focus:outline-none focus:border-rose-500/50"
                        />
                      </div>
                    </div>

                    {/* Shortage Discrepancy & Breakage Note */}
                    {(() => {
                      const totalAccounted = goodBottles + damagedBottles;
                      const isShortage = totalAccounted < line.dispatchedUnits;
                      const shortageUnits =
                        line.dispatchedUnits - totalAccounted;
                      const shortageCrates = Math.floor(
                        shortageUnits / line.unitsPerCrate,
                      );
                      const shortageLoose = shortageUnits % line.unitsPerCrate;

                      return (
                        <div className="space-y-2">
                          {isShortage && (
                            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between">
                              <span className="font-semibold flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                                Physical Shortage Detected: {shortageCrates}{" "}
                                crates, {shortageLoose} loose bottles missing
                              </span>
                              <span className="text-[11px] text-amber-400 font-mono">
                                ({shortageUnits} units short)
                              </span>
                            </div>
                          )}

                          {(damagedBottles > 0 || isShortage) && (
                            <div>
                              <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                                {isShortage
                                  ? "Discrepancy & Adjustment Request Note for Super Admin"
                                  : "Transit Breakage Cause"}
                              </label>
                              <input
                                type="text"
                                placeholder={
                                  isShortage
                                    ? "Explain physical count difference (e.g. 5 crates missing upon driver delivery, requesting adjustment)"
                                    : "Breakage cause (e.g. mountain pass bumps, seal broken, crushed bottles)"
                                }
                                value={line.damageNotes}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setLines((prev) => {
                                    const next = [...prev];
                                    next[idx].damageNotes = val;
                                    return next;
                                  });
                                }}
                                className="w-full bg-zinc-900 border border-amber-900/40 px-3 py-1.5 rounded-lg text-amber-200 placeholder-zinc-600 text-xs focus:outline-none focus:border-amber-500/50"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Line Summary */}
                    <div className="flex flex-wrap items-center justify-between text-[11px] font-mono pt-1 text-zinc-400 gap-2">
                      <span className="text-emerald-400 font-medium">
                        ✓ Credited to depot warehouse:{" "}
                        {goodBottles.toLocaleString()} bottles (
                        {line.receivedCrates || 0} crt,{" "}
                        {line.receivedLoose || 0} btl)
                      </span>
                      <div className="flex items-center gap-3">
                        {damagedBottles > 0 && (
                          <span className="text-rose-400 font-semibold">
                            ⚠ Damaged: {damagedBottles.toLocaleString()} btl
                          </span>
                        )}
                        {goodBottles + damagedBottles <
                          line.dispatchedUnits && (
                          <span className="text-amber-400 font-semibold">
                            ⚠ Shortage:{" "}
                            {(
                              line.dispatchedUnits -
                              (goodBottles + damagedBottles)
                            ).toLocaleString()}{" "}
                            btl
                          </span>
                        )}
                        {goodBottles + damagedBottles ===
                          line.dispatchedUnits &&
                          damagedBottles === 0 && (
                            <span className="text-emerald-500/80">
                              100% matched dispatch count
                            </span>
                          )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* General Notes */}
          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
              Receiving Depot Confirmation Notes
            </label>
            <input
              type="text"
              placeholder="e.g. Received in Ginir depot bay 1, gate check verified"
              value={generalNotes}
              onChange={(e) => setGeneralNotes(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          {/* Summary Footer Box */}
          <div className="p-4 bg-zinc-950/90 border border-zinc-800 rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
              <div className="flex items-center gap-6">
                <div>
                  <span className="text-zinc-500 block uppercase text-[10px]">
                    Net Good Bottles (Adding to Depot)
                  </span>
                  <span className="text-lg font-bold text-emerald-400">
                    {totalGoodUnits.toLocaleString()}
                  </span>
                </div>

                {totalShortageUnits > 0 && (
                  <div className="border-l border-zinc-800 pl-6">
                    <span className="text-amber-500 block uppercase text-[10px] font-bold">
                      Physical Shortage / Discrepancy
                    </span>
                    <span className="text-lg font-bold text-amber-400">
                      -{totalShortageUnits.toLocaleString()} units
                    </span>
                  </div>
                )}

                <div className="border-l border-zinc-800 pl-6">
                  <span className="text-zinc-500 block uppercase text-[10px]">
                    Total Transit Breakage
                  </span>
                  <span
                    className={`text-lg font-bold ${
                      totalDamagedUnits > 0 ? "text-rose-400" : "text-zinc-400"
                    }`}
                  >
                    {totalDamagedUnits.toLocaleString()}
                  </span>
                </div>
              </div>

              {totalShortageUnits > 0 && (
                <div className="text-[11px] text-amber-400/90 font-sans max-w-xs text-right">
                  ⚠️ Physical count differs from Super Admin dispatch. This
                  discrepancy will be recorded on the transfer record for ledger
                  adjustment.
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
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
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-xl text-xs transition-all shadow-lg flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Receiving & Updating Inventory...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm Receipt & Add to Depot Stock
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
