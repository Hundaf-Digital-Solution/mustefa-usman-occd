"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  FileCheck,
  Truck,
  User,
  Calendar,
  Building,
  RotateCcw,
  CircleDollarSign,
  Layers,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { STOCK_SESSION_STATUS } from "@occd/config";
import { type DailyStockSessionDto } from "@occd/contracts";

interface DailyStockSessionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId: string;
  token: string | null;
}

export function DailyStockSessionDetailModal({
  isOpen,
  onClose,
  sessionId,
  token,
}: DailyStockSessionDetailModalProps) {
  const [session, setSession] = useState<DailyStockSessionDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !token || !sessionId) return;
    const loadSession = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchApi<
          { data: DailyStockSessionDto } | DailyStockSessionDto
        >(`/fleet/sessions/${sessionId}`, {}, token);
        const data = "data" in res ? res.data : res;
        setSession(data);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to load session details";
        setError(msg);
      } finally {
        setLoading(false);
      }
    };
    loadSession();
  }, [isOpen, token, sessionId]);

  if (!isOpen) return null;

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat("en-ET", {
      style: "currency",
      currency: "ETB",
      minimumFractionDigits: 2,
    }).format(cents / 100);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-100 dark:from-slate-800/40 via-transparent to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-slate-900 dark:text-white">
                  Daily Stock Session Manifest
                </h2>
                {session && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      session.status === STOCK_SESSION_STATUS.OPEN
                        ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30"
                        : session.status === STOCK_SESSION_STATUS.CLOSED
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"
                          : "bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400"
                    }`}
                  >
                    {session.status}
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {session?.sessionNumber || sessionId}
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

        {/* Content */}
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading session reconciliation manifest...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-xs text-rose-500">{error}</div>
        ) : !session ? null : (
          <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
            {/* Metadata Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                  <Calendar className="w-3 h-3" /> Shift Date
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {session.sessionDate}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                  <Truck className="w-3 h-3" /> Vehicle
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {session.vehiclePlateNumber ||
                    session.vehicleCode ||
                    session.vehicleId}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                  <User className="w-3 h-3" /> Route Driver
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {session.driverName || session.driverId}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                  <Building className="w-3 h-3" /> Regional Depot
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {session.branchName || session.branchId}
                </div>
              </div>
            </div>

            {/* Inventory Flow Balance Equation */}
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-500" />
                Inventory Reconciliation Balance Flow
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20">
                  <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase">
                    1. Morning Load
                  </div>
                  <div className="text-base font-black text-slate-900 dark:text-white mt-1">
                    {session.totalMorningLoadedCrates}{" "}
                    <span className="text-xs font-normal">crates</span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {session.totalMorningLoadedUnits} units
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
                  <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase">
                    2. Mid-Day Top-Up
                  </div>
                  <div className="text-base font-black text-slate-900 dark:text-white mt-1">
                    +{session.totalTopUpCrates}{" "}
                    <span className="text-xs font-normal">crates</span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    +{session.totalTopUpUnits} units
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20">
                  <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                    3. Route Sales
                  </div>
                  <div className="text-base font-black text-slate-900 dark:text-white mt-1">
                    -{session.totalSoldCrates}{" "}
                    <span className="text-xs font-normal">crates</span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    -{session.totalSoldUnits} units
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                    4. Unsold Return
                  </div>
                  <div className="text-base font-black text-slate-900 dark:text-white mt-1">
                    {session.totalReturnedSaleableCrates}{" "}
                    <span className="text-xs font-normal">good</span>
                  </div>
                  <div className="text-[10px] text-rose-500 font-semibold">
                    {session.totalReturnedDamagedCrates} damaged
                  </div>
                </div>

                <div
                  className={`p-3 rounded-xl col-span-2 sm:col-span-1 border ${
                    session.stockDiscrepancyUnits === 0
                      ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30"
                      : "bg-rose-50 dark:bg-rose-500/10 border-rose-300 dark:border-rose-500/30"
                  }`}
                >
                  <div
                    className={`text-[10px] font-bold uppercase ${
                      session.stockDiscrepancyUnits === 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    5. Net Variance
                  </div>
                  <div className="text-base font-black text-slate-900 dark:text-white mt-1">
                    {session.stockDiscrepancyUnits === 0
                      ? "BALANCED"
                      : `${session.stockDiscrepancyUnits > 0 ? "+" : ""}${session.stockDiscrepancyUnits} units`}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {session.stockDiscrepancyUnits === 0
                      ? "0 discrepancy"
                      : "Audit required"}
                  </div>
                </div>
              </div>
            </div>

            {/* Empties & Financial Dual Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Empties Reconciliation */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
                  Returnable Customer Empties
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Expected RGB Bottles from Sales:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {session.expectedEmptiesBottles} bottles
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Physical Empties Brought Back:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {session.returnedEmptiesBottles} bottles (
                      {Math.floor(session.returnedEmptiesBottles / 24)} crates,{" "}
                      {session.returnedEmptiesBottles % 24} loose)
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Empties Reconciliation Variance:
                    </span>
                    <span
                      className={`font-mono font-bold px-2 py-0.5 rounded text-xs ${
                        session.emptiesDiscrepancyBottles === 0
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400"
                          : session.emptiesDiscrepancyBottles > 0
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-400"
                            : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-400"
                      }`}
                    >
                      {session.emptiesDiscrepancyBottles === 0
                        ? "100% Balanced"
                        : `${session.emptiesDiscrepancyBottles > 0 ? "+" : ""}${
                            session.emptiesDiscrepancyBottles
                          } bottles`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial Revenue Summary */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <CircleDollarSign className="w-3.5 h-3.5 text-emerald-500" />
                  Route Sales Revenue Collections
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Physical Cash Handed In:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatCurrency(session.cashCollected)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Direct Bank Deposit (CBE / Awash):</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatCurrency(session.bankCollected)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Telebirr Mobile Payments:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatCurrency(session.telebirrCollected)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Total Gross Route Sales:
                    </span>
                    <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                      {formatCurrency(session.totalSalesAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Line-by-Line Item Breakdown */}
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                Itemized Product Manifest & Stock Reconciliation
              </h3>
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <th className="px-3 py-2">Beverage Variant</th>
                      <th className="px-3 py-2 text-right">Morning Load</th>
                      <th className="px-3 py-2 text-right">Top-Up</th>
                      <th className="px-3 py-2 text-right">Sold</th>
                      <th className="px-3 py-2 text-right">Saleable Ret.</th>
                      <th className="px-3 py-2 text-right">Damaged</th>
                      <th className="px-3 py-2 text-right">Discrepancy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {!session.items || session.items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-6 text-center text-slate-400"
                        >
                          No itemized manifest lines recorded for this session.
                        </td>
                      </tr>
                    ) : (
                      session.items.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                            <div>
                              {item.productName
                                ? `${item.productName} (${item.variantName})`
                                : item.variantSku || item.variantId}
                            </div>
                            {item.variantSku && (
                              <div className="text-[10px] font-mono text-slate-400">
                                {item.variantSku}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                            {item.morningLoadedUnits}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-amber-600 dark:text-amber-400">
                            +{item.topUpUnits}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-emerald-600 dark:text-emerald-400">
                            -{item.soldUnits}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                            {item.returnedSaleableUnits}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-rose-500">
                            {item.returnedDamagedUnits}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[11px] ${
                                item.stockDiscrepancyUnits === 0
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10"
                              }`}
                            >
                              {item.stockDiscrepancyUnits > 0
                                ? `+${item.stockDiscrepancyUnits}`
                                : item.stockDiscrepancyUnits}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Notes & Audit Info */}
            {session.notes && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-bold text-slate-900 dark:text-white">
                  Session Notes:{" "}
                </span>
                {session.notes}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 flex items-center justify-between">
          <div className="text-[11px] text-slate-400">
            Created: {new Date(session?.createdAt || "").toLocaleString()}
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold transition cursor-pointer"
          >
            Close Manifest
          </button>
        </div>
      </div>
    </div>
  );
}
