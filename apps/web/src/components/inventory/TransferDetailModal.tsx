"use client";

import React from "react";
import {
  X,
  ArrowRightLeft,
  Truck,
  CheckCircle2,
  Clock,
  Boxes,
} from "lucide-react";
import { type StockTransferDto, STOCK_TRANSFER_STATUS } from "@occd/contracts";

interface TransferDetailModalProps {
  isOpen: boolean;
  transfer: StockTransferDto | null;
  onClose: () => void;
}

export function TransferDetailModal({
  isOpen,
  transfer,
  onClose,
}: TransferDetailModalProps) {
  if (!isOpen || !transfer) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-zinc-100 font-mono">
                  {transfer.transferNumber}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-300 border border-zinc-700">
                  {transfer.status}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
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

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6 text-xs">
          {/* Progress Timeline Tracker */}
          <div className="bg-zinc-950/60 p-5 rounded-2xl border border-zinc-800">
            <h4 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-4">
              Transfer Workflow & Custody Chain
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 relative">
              {/* 1. Requested */}
              <div className="flex flex-col gap-1.5 border-l-2 sm:border-l-0 sm:border-t-2 border-amber-500 pl-3 sm:pl-0 sm:pt-3">
                <span className="font-bold text-amber-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> 1. Requested
                </span>
                <span className="text-zinc-300 font-medium">
                  {transfer.requestedByUserName || "Staff"}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {transfer.requestedAt
                    ? new Date(transfer.requestedAt).toLocaleString()
                    : new Date(transfer.createdAt).toLocaleString()}
                </span>
              </div>

              {/* 2. Approved */}
              <div
                className={`flex flex-col gap-1.5 border-l-2 sm:border-l-0 sm:border-t-2 pl-3 sm:pl-0 sm:pt-3 ${
                  transfer.approvedAt
                    ? "border-blue-500 text-blue-400"
                    : "border-zinc-800 text-zinc-600"
                }`}
              >
                <span className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> 2. Approved
                </span>
                <span
                  className={
                    transfer.approvedAt
                      ? "text-zinc-300 font-medium"
                      : "text-zinc-600"
                  }
                >
                  {transfer.approvedByUserName || "Pending approval"}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {transfer.approvedAt
                    ? new Date(transfer.approvedAt).toLocaleString()
                    : "—"}
                </span>
              </div>

              {/* 3. Dispatched / In-Transit */}
              <div
                className={`flex flex-col gap-1.5 border-l-2 sm:border-l-0 sm:border-t-2 pl-3 sm:pl-0 sm:pt-3 ${
                  transfer.dispatchedAt
                    ? "border-indigo-500 text-indigo-400"
                    : "border-zinc-800 text-zinc-600"
                }`}
              >
                <span className="font-bold flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" /> 3. Dispatched (Transit)
                </span>
                <span
                  className={
                    transfer.dispatchedAt
                      ? "text-zinc-300 font-medium"
                      : "text-zinc-600"
                  }
                >
                  {transfer.dispatchedByUserName || "Awaiting dispatch"}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {transfer.dispatchedAt
                    ? new Date(transfer.dispatchedAt).toLocaleString()
                    : "—"}
                </span>
              </div>

              {/* 4. Received */}
              <div
                className={`flex flex-col gap-1.5 border-l-2 sm:border-l-0 sm:border-t-2 pl-3 sm:pl-0 sm:pt-3 ${
                  transfer.receivedAt
                    ? "border-emerald-500 text-emerald-400"
                    : "border-zinc-800 text-zinc-600"
                }`}
              >
                <span className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> 4. Received
                </span>
                <span
                  className={
                    transfer.receivedAt
                      ? "text-zinc-300 font-medium"
                      : "text-zinc-600"
                  }
                >
                  {transfer.receivedByUserName || "Pending gate arrival"}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {transfer.receivedAt
                    ? new Date(transfer.receivedAt).toLocaleString()
                    : "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Shipment Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl">
              <span className="text-zinc-500 uppercase tracking-wider text-[10px] block mb-1">
                Route & Depots
              </span>
              <div className="font-medium text-zinc-200">
                Origin:{" "}
                <span className="text-zinc-100">
                  {transfer.sourceBranchName}
                </span>
              </div>
              <div className="font-medium text-amber-400 mt-1">
                Dest:{" "}
                <span className="text-amber-300">
                  {transfer.destinationBranchName}
                </span>
              </div>
            </div>

            <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl">
              <span className="text-zinc-500 uppercase tracking-wider text-[10px] block mb-1">
                Vehicle & Driver
              </span>
              <div className="font-mono text-zinc-100 font-medium">
                {transfer.vehiclePlateNumber || "Unassigned"}
              </div>
              <div className="text-zinc-400 mt-1">
                {transfer.driverName || "Driver not assigned"}
              </div>
            </div>

            <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl">
              <span className="text-zinc-500 uppercase tracking-wider text-[10px] block mb-1">
                Breakage & Losses
              </span>
              <div className="font-bold text-base font-mono text-rose-400">
                {(transfer.totalDamagedUnits || 0).toLocaleString()} bottles
              </div>
              <div className="text-[11px] text-zinc-500 mt-1">
                {transfer.status === STOCK_TRANSFER_STATUS.RECEIVED
                  ? "Logged upon arrival at destination"
                  : "Inspection occurs at destination gate"}
              </div>
            </div>
          </div>

          {/* Itemized Manifest Table */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
              <Boxes className="w-4 h-4 text-amber-500" />
              Itemized Product Manifest
            </h4>

            <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900 text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-3.5">Product & SKU</th>
                    <th className="py-2.5 px-3.5 text-right">Requested</th>
                    <th className="py-2.5 px-3.5 text-right">Dispatched</th>
                    <th className="py-2.5 px-3.5 text-right">Received Good</th>
                    <th className="py-2.5 px-3.5 text-right">Damaged</th>
                    <th className="py-2.5 px-3.5">Breakage Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {transfer.items.map((item) => {
                    const upc = item.unitsPerCrate || 24;
                    const reqCrates = Math.floor(item.quantityRequested / upc);
                    const dispCrates = Math.floor(
                      (item.quantityDispatched || 0) / upc,
                    );
                    const recCrates = Math.floor(
                      (item.quantityReceived || 0) / upc,
                    );
                    const damCrates = Math.floor(
                      (item.quantityDamaged || 0) / upc,
                    );

                    return (
                      <tr key={item.id} className="hover:bg-zinc-900/40">
                        <td className="py-3 px-3.5">
                          <span className="font-medium text-zinc-100 block">
                            {item.productName} — {item.variantName}
                          </span>
                          <span className="text-[11px] text-zinc-500 font-mono">
                            {item.variantSku}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono">
                          <span className="text-zinc-200 font-medium">
                            {reqCrates} crates
                          </span>
                          <span className="text-zinc-500 block text-[11px]">
                            ({item.quantityRequested} btls)
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono">
                          <span className="text-zinc-200 font-medium">
                            {dispCrates} crates
                          </span>
                          <span className="text-zinc-500 block text-[11px]">
                            ({item.quantityDispatched} btls)
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono text-emerald-400">
                          <span className="font-medium">
                            {recCrates} crates
                          </span>
                          <span className="text-emerald-500/70 block text-[11px]">
                            ({item.quantityReceived} btls)
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono text-rose-400">
                          {item.quantityDamaged > 0 ? (
                            <>
                              <span className="font-bold">
                                {item.quantityDamaged} btls
                              </span>
                              <span className="text-rose-500/70 block text-[11px]">
                                ({damCrates} crates)
                              </span>
                            </>
                          ) : (
                            <span className="text-zinc-600">0</span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-zinc-400 text-[11px] italic">
                          {item.notes || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes & Audit */}
          {transfer.notes && (
            <div className="p-3.5 bg-zinc-950/40 border border-zinc-800 rounded-xl">
              <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                Transfer Notes & Log
              </span>
              <p className="text-zinc-300 leading-relaxed">{transfer.notes}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-zinc-800 bg-zinc-950/80 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium rounded-xl text-xs transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
