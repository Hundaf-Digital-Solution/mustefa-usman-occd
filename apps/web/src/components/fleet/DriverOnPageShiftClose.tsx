"use client";

import React, { useState, useMemo } from "react";
import {
  CheckSquare,
  Wine,
  CreditCard,
  Boxes,
  CheckCircle2,
  Clock,
  UserCheck,
} from "lucide-react";
import { type SaleDto } from "@occd/contracts";
import {
  type ShiftHandoverItem,
  saveShiftHandover,
  getShiftHandovers,
} from "@/lib/shift-handover";

interface DriverOnPageShiftCloseProps {
  sales: SaleDto[];
  userId: string;
  driverName: string;
  branchId: string;
  branchName: string;
  vehiclePlate?: string;
  onShiftSubmitted?: (handover: ShiftHandoverItem) => void;
}

export function DriverOnPageShiftClose({
  sales,
  userId,
  driverName,
  branchId,
  branchName,
  vehiclePlate,
  onShiftSubmitted,
}: DriverOnPageShiftCloseProps) {
  // Check if there is already a submitted handover today for this driver
  const existingHandovers = getShiftHandovers();
  const driverActiveHandover = existingHandovers.find(
    (h) => h.userId === userId && h.channel === "VEHICLE",
  );

  const [submittedHandover, setSubmittedHandover] =
    useState<ShiftHandoverItem | null>(driverActiveHandover || null);

  // 1. Auto-Help: Aggregate products sold by variant/type from today's route sales
  const productsSoldMap = useMemo(() => {
    const map: Record<
      string,
      {
        productName: string;
        packagingType: string;
        crates: number;
        looseUnits: number;
        totalUnits: number;
      }
    > = {};

    sales.forEach((s) => {
      (s.items || []).forEach((it) => {
        const key = it.variantId || it.productName || "Beverage";
        const unitsPerCrate = it.unitsPerCrate || 24;
        const crt = Math.floor((it.quantity || 0) / unitsPerCrate);
        const loose = (it.quantity || 0) % unitsPerCrate;

        if (!map[key]) {
          map[key] = {
            productName: it.productName || "Soft Drink",
            packagingType: it.packagingType || "RGB",
            crates: 0,
            looseUnits: 0,
            totalUnits: 0,
          };
        }
        map[key].crates += crt;
        map[key].looseUnits += loose;
        map[key].totalUnits += it.quantity || 0;
      });
    });

    return Object.values(map);
  }, [sales]);

  // 2. Auto-Help: Finance Totals (Cash, Digital Transfer, Customer Credit, Gross)
  const financeTotals = useMemo(() => {
    let cash = 0;
    let transfer = 0;
    let credit = 0;
    let gross = 0;

    sales.forEach((s) => {
      const g = parseFloat(s.netAmount || s.totalAmount || "0");
      const paid = parseFloat(s.paidAmount || "0");
      const outstanding = parseFloat(s.outstandingAmount || "0");

      gross += g;
      credit += outstanding;

      const isTransfer =
        s.notes?.includes("TRANSFER") ||
        s.notes?.includes("Telebirr") ||
        s.notes?.includes("CBE") ||
        s.notes?.includes("BANK_TRANSFER");

      if (isTransfer) {
        transfer += paid;
      } else {
        cash += paid;
      }
    });

    return { cash, transfer, credit, gross };
  }, [sales]);

  // 3. Auto-Help: Bottle & Empties Return Totals
  const bottleTotals = useMemo(() => {
    let returnedCrates = 0;
    let creditCrates = 0;

    sales.forEach((s) => {
      const match = s.notes?.match(/\[BOTTLE:\s*([^\]]+)\]/);
      if (match) {
        const info = match[1];
        const retMatch = info.match(/Returned:\s*(\d+)/);
        const credMatch = info.match(/Bottle Credit:\s*(\d+)/);
        if (retMatch) returnedCrates += parseInt(retMatch[1]) || 0;
        if (credMatch) creditCrates += parseInt(credMatch[1]) || 0;
      } else {
        const rgbCrates = (s.items || []).reduce((acc, it) => {
          const isRgb =
            it.packagingType === "RGB" ||
            it.packagingType === "RGB_BOTTLE" ||
            !it.packagingType ||
            it.packagingType.toLowerCase().includes("bottle");
          return isRgb
            ? acc + Math.floor(it.quantity / (it.unitsPerCrate || 24))
            : acc;
        }, 0);
        returnedCrates += rgbCrates;
      }
    });

    return {
      emptiesReturnedCrates: returnedCrates,
      bottleCreditCrates: creditCrates,
      totalCirculationCrates: returnedCrates + creditCrates,
    };
  }, [sales]);

  // Editable fields for physical cash handover and notes
  const [cashHandoverInput, setCashHandoverInput] = useState(
    financeTotals.cash.toFixed(2),
  );
  const [notesInput, setNotesInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmitHandover = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const shiftNumber = `SFT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-TRK01`;
    const handover: ShiftHandoverItem = {
      id: `handover_${Date.now()}`,
      shiftNumber,
      userId,
      staffName: driverName,
      staffRole: "DRIVER",
      channel: "VEHICLE",
      branchId,
      branchName,
      vehiclePlate: vehiclePlate || "ET-3-84721",
      submittedAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      status: "SUBMITTED",
      productsSold: productsSoldMap,
      finance: {
        totalGross: financeTotals.gross,
        cashCollected: parseFloat(cashHandoverInput) || financeTotals.cash,
        transferCollected: financeTotals.transfer,
        creditIssued: financeTotals.credit,
      },
      bottles: bottleTotals,
      notes:
        notesInput ||
        "Route completed. Physical cash & empty crates counted for cashier handover.",
    };

    saveShiftHandover(handover);
    setSubmittedHandover(handover);
    setIsSubmitting(false);
    onShiftSubmitted?.(handover);
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold">
            <CheckSquare className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <span>End-of-Shift Handover to Cashier</span>
              {submittedHandover ? (
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                  {submittedHandover.status === "VERIFIED"
                    ? "✓ Verified by Cashier"
                    : "✓ Handover Submitted"}
                </span>
              ) : (
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold">
                  Ready to Close Shift
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-400">
              System auto-calculates sold drinks, finance breakdown, and empty
              bottles to hand over to Cashier Tigist
            </p>
          </div>
        </div>

        {submittedHandover && (
          <div className="text-right text-xs bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
            <span className="text-slate-400">Submitted at: </span>
            <strong className="text-emerald-400 font-mono">
              {submittedHandover.submittedAt}
            </strong>
          </div>
        )}
      </div>

      {submittedHandover ? (
        <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>
              Shift Handover Successfully Submitted to Cashier Tigist!
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] uppercase font-bold">
                Cash to Handover
              </span>
              <div className="text-base font-black font-mono text-emerald-400 mt-1">
                ETB {submittedHandover.finance.cashCollected.toFixed(2)}
              </div>
            </div>
            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] uppercase font-bold">
                Digital Transfers
              </span>
              <div className="text-base font-black font-mono text-cyan-400 mt-1">
                ETB {submittedHandover.finance.transferCollected.toFixed(2)}
              </div>
            </div>
            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] uppercase font-bold">
                Empties Returned
              </span>
              <div className="text-base font-black font-mono text-white mt-1">
                {submittedHandover.bottles.emptiesReturnedCrates} Crates
              </div>
            </div>
            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] uppercase font-bold">
                Cashier Status
              </span>
              <div className="text-xs font-bold text-amber-400 mt-1">
                {submittedHandover.status === "VERIFIED"
                  ? "Signed Off"
                  : "Pending Sign-Off"}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-300">
            Cashier Tigist will inspect the cash bills, verify digital transfer
            receipts, confirm empty crates in depot yard, and complete final
            sign-off.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmitHandover} className="space-y-5">
          {/* Step 1: Products Sold Breakdown (Auto-Calculated) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Boxes className="w-3.5 h-3.5 text-purple-400" />
                <span>
                  1. Products Sold Today by Type (Auto-Aggregated from Route
                  Sales)
                </span>
              </label>
              <span className="text-[11px] text-slate-500 font-mono">
                {sales.length} customer sales recorded
              </span>
            </div>

            {productsSoldMap.length === 0 ? (
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 text-center text-xs text-slate-500">
                No products sold yet on this shift. Make route sales above to
                automatically populate your shift breakdown.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {productsSoldMap.map((p) => (
                  <div
                    key={p.productName}
                    className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-xs text-white">
                        {p.productName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {p.packagingType || "RGB"} • {p.totalUnits} bottles
                      </div>
                    </div>
                    <div className="text-right">
                      <strong className="text-sm font-black font-mono text-emerald-400">
                        {p.crates} crt
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Financial Handover Matrix */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
              <span>2. Financial Summary to Hand Over to Cashier</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Cash Handover Input */}
              <div className="bg-slate-900 border border-emerald-500/30 rounded-xl p-3 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  💵 Physical Cash Handover
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={cashHandoverInput}
                  onChange={(e) => setCashHandoverInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 font-mono font-bold text-base text-emerald-400 outline-none focus:border-emerald-500"
                />
                <span className="text-[10px] text-slate-400 block">
                  Expected: ETB {financeTotals.cash.toFixed(2)}
                </span>
              </div>

              {/* Digital Transfers */}
              <div className="bg-slate-900 border border-cyan-500/30 rounded-xl p-3 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  📱 Telebirr / CBE Transfers
                </span>
                <div className="text-lg font-black font-mono text-cyan-400 pt-1">
                  ETB {financeTotals.transfer.toFixed(2)}
                </div>
                <span className="text-[10px] text-slate-400 block">
                  Verified via digital refs
                </span>
              </div>

              {/* Customer Credit Extended */}
              <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-3 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  📋 Customer Credit Charged
                </span>
                <div className="text-lg font-black font-mono text-amber-400 pt-1">
                  ETB {financeTotals.credit.toFixed(2)}
                </div>
                <span className="text-[10px] text-slate-400 block">
                  Added to customer debt
                </span>
              </div>
            </div>
          </div>

          {/* Step 3: Bottle Returns Protocol */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Wine className="w-3.5 h-3.5 text-cyan-400" />
              <span>3. Empty Bottle & Crate Depot Handover</span>
            </label>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-900 border border-emerald-500/20 rounded-xl p-3">
                <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Empty Crates on Truck
                </span>
                <div className="text-xl font-black font-mono text-white mt-1">
                  {bottleTotals.emptiesReturnedCrates} Crates
                </div>
                <span className="text-[10px] text-slate-400">
                  Physically returned to depot yard
                </span>
              </div>

              <div className="bg-slate-900 border border-rose-500/20 rounded-xl p-3">
                <span className="text-[10px] font-bold text-rose-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Retailer Bottle Debt
                </span>
                <div className="text-xl font-black font-mono text-rose-400 mt-1">
                  {bottleTotals.bottleCreditCrates} Crates
                </div>
                <span className="text-[10px] text-rose-400/80">
                  Unreturned empties recorded to shop debt
                </span>
              </div>
            </div>
          </div>

          {/* Notes for Cashier */}
          <div>
            <label className="text-[11px] font-bold text-slate-400 block mb-1">
              Handover Remarks for Cashier Tigist (Optional):
            </label>
            <input
              type="text"
              placeholder="e.g. All cash bills counted, 2 crates of empties returned to warehouse"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white outline-none focus:border-amber-500"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || sales.length === 0}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 disabled:opacity-40 text-white font-black text-sm shadow-xl shadow-amber-950/40 transition cursor-pointer active:scale-98 flex items-center justify-center gap-2"
          >
            <UserCheck className="w-4 h-4" />
            <span>Submit Shift Handover to Cashier Tigist</span>
          </button>
        </form>
      )}
    </div>
  );
}
