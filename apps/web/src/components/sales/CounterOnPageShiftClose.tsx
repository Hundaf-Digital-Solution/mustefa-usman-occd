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
import { useToast } from "@/lib/toast-context";

interface CounterOnPageShiftCloseProps {
  sales: SaleDto[];
  userId: string;
  sellerName: string;
  branchId: string;
  branchName: string;
  allocatedCrates?: number;
  onShiftSubmitted?: (handover: ShiftHandoverItem) => void;
}

export function CounterOnPageShiftClose({
  sales,
  userId,
  sellerName,
  branchId,
  branchName,
  allocatedCrates = 150,
  onShiftSubmitted,
}: CounterOnPageShiftCloseProps) {
  const toast = useToast();
  // Check if there is already a submitted handover today for counter sales
  const existingHandovers = getShiftHandovers();
  const counterActiveHandover = existingHandovers.find(
    (h) =>
      h.userId === userId && h.channel === "COUNTER" && h.branchId === branchId,
  );

  const [submittedHandover, setSubmittedHandover] =
    useState<ShiftHandoverItem | null>(counterActiveHandover || null);

  // Filter sales to counter / direct depot transactions
  const counterSales = useMemo(() => {
    return sales.filter((s) => s.channel !== "VEHICLE");
  }, [sales]);

  // 1. Auto-Help: Aggregate products sold by variant/type from today's counter sales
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

    counterSales.forEach((s) => {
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
  }, [counterSales]);

  // 2. Auto-Help: Finance Totals (Cash, Digital Transfer, Customer Credit, Gross)
  const financeTotals = useMemo(() => {
    let cash = 0;
    let transfer = 0;
    let credit = 0;
    let gross = 0;

    counterSales.forEach((s) => {
      const g = parseFloat(s.netAmount || s.totalAmount || "0");
      const paid = parseFloat(s.paidAmount || "0");
      const unpaid = parseFloat(s.outstandingAmount || "0");
      gross += g;
      credit += unpaid;

      // Note check for digital vs cash
      const notes = (s.notes || "").toUpperCase();
      if (
        notes.includes("TRANSFER") ||
        notes.includes("TELEBIRR") ||
        notes.includes("CBE") ||
        notes.includes("BANK")
      ) {
        transfer += paid;
      } else {
        cash += paid;
      }
    });

    return { cash, transfer, credit, gross };
  }, [counterSales]);

  // 3. Auto-Help: Bottle Circulation & Empty Swap Totals
  const bottleTotals = useMemo(() => {
    let emptiesReturned = 0;
    let bottleCredit = 0;

    counterSales.forEach((s) => {
      const notes = s.notes || "";
      const matchReturned = notes.match(/Returned:\s*(\d+)\s*crates/i);
      const matchCredit = notes.match(/Credit:\s*(\d+)\s*crates/i);

      if (matchReturned) {
        emptiesReturned += parseInt(matchReturned[1], 10);
      }
      if (matchCredit) {
        bottleCredit += parseInt(matchCredit[1], 10);
      }
    });

    // Total crates sold in RGB glass
    const totalRgbCrates = productsSoldMap
      .filter(
        (p) => p.packagingType === "RGB" || p.packagingType?.includes("Glass"),
      )
      .reduce((sum, p) => sum + p.crates, 0);

    // If no notes, default to full exchange
    if (emptiesReturned === 0 && bottleCredit === 0 && totalRgbCrates > 0) {
      emptiesReturned = totalRgbCrates;
    }

    return {
      emptiesReturned,
      bottleCredit,
      totalCirculation: emptiesReturned + bottleCredit,
    };
  }, [counterSales, productsSoldMap]);

  // Local state for editable cash count and notes
  const [countedCash, setCountedCash] = useState<string>(
    financeTotals.cash.toString(),
  );
  const [closingNotes, setClosingNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync counted cash if finance totals change before user inputs
  React.useEffect(() => {
    if (!submittedHandover) {
      setCountedCash(financeTotals.cash.toString());
    }
  }, [financeTotals.cash, submittedHandover]);

  const handleSubmitHandover = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const handoverItem: ShiftHandoverItem = {
        id: submittedHandover?.id || `handover-${Date.now()}`,
        shiftNumber: `SH-CTR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-01`,
        userId,
        staffName: sellerName,
        staffRole: "SALES",
        channel: "COUNTER",
        branchId,
        branchName,
        submittedAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        status: "SUBMITTED",
        productsSold: productsSoldMap,
        finance: {
          totalGross: financeTotals.gross,
          cashCollected: parseFloat(countedCash) || financeTotals.cash,
          transferCollected: financeTotals.transfer,
          creditIssued: financeTotals.credit,
        },
        bottles: {
          emptiesReturnedCrates: bottleTotals.emptiesReturned,
          bottleCreditCrates: bottleTotals.bottleCredit,
          totalCirculationCrates: bottleTotals.totalCirculation,
        },
        notes:
          closingNotes ||
          `Counter sales shift closed. Physical cash counted ETB ${countedCash}.`,
      };

      saveShiftHandover(handoverItem);
      setSubmittedHandover(handoverItem);
      toast.success(
        `Shift handover ${handoverItem.shiftNumber} submitted successfully to Cashier Tigist!`,
      );
      if (onShiftSubmitted) {
        onShiftSubmitted(handoverItem);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-6 text-white animate-fadeIn">
      {/* 1. Header with Depot & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold">
            <CheckSquare className="w-3.5 h-3.5" /> Counter Sales Shift Closing
            & Settlement
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            Daily Counter Handover to Cashier Tigist
          </h2>
          <p className="text-xs text-slate-400">
            Auto-collated products sold, cash drawer reconciliation & empty
            crate exchange for{" "}
            <strong className="text-slate-200">{branchName}</strong>
          </p>
        </div>

        {/* Shift Status Badge */}
        <div>
          {submittedHandover?.status === "VERIFIED" ? (
            <div className="flex items-center gap-2 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-3.5 py-2 rounded-2xl text-xs font-bold shadow-lg shadow-emerald-950/40">
              <UserCheck className="w-4 h-4" />
              <span>
                Shift Verified by Cashier Tigist ({submittedHandover.verifiedAt}
                )
              </span>
            </div>
          ) : submittedHandover?.status === "SUBMITTED" ? (
            <div className="flex items-center gap-2 bg-amber-500/15 border border-amber-500/30 text-amber-400 px-3.5 py-2 rounded-2xl text-xs font-bold animate-pulse">
              <Clock className="w-4 h-4" />
              <span>
                Awaiting Cashier Sign-off (Submitted{" "}
                {submittedHandover.submittedAt})
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 text-slate-300 px-3.5 py-2 rounded-2xl text-xs font-bold">
              <Clock className="w-4 h-4 text-slate-400" />
              <span>
                Shift In Progress ({counterSales.length} counter sales today)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 2. AUTO-HELP SUMMARY CARDS (Products Sold, Cash, Bottles) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* A. Products Sold by Type */}
        <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Boxes className="w-4 h-4 text-amber-400" />
              <span>Products Sold by Variant</span>
            </span>
            <span className="text-[11px] font-mono text-amber-400 font-bold">
              {productsSoldMap.reduce((s, p) => s + p.crates, 0)} Crates Total
            </span>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {productsSoldMap.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-4">
                No products sold at counter yet today
              </div>
            ) : (
              productsSoldMap.map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">
                      {p.productName}
                    </span>
                    <span className="block text-[10px] text-slate-400">
                      {p.packagingType === "RGB"
                        ? "🔴 Glass Bottle (RGB)"
                        : "🔵 Plastic (PET)"}
                    </span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-black text-white">
                      {p.crates} crt
                    </span>
                    {p.looseUnits > 0 && (
                      <span className="text-[10px] text-slate-400 block">
                        +{p.looseUnits} btl
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* B. Financial Breakdown */}
        <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>Finance Breakdown</span>
            </span>
            <span className="text-[11px] font-mono text-emerald-400 font-bold">
              ETB {financeTotals.gross.toFixed(2)}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-xl">
              <div>
                <span className="font-bold text-emerald-400 block">
                  Physical Cash in Drawer
                </span>
                <span className="text-[10px] text-slate-400">
                  To physically count & hand to Cashier
                </span>
              </div>
              <span className="text-sm font-black font-mono text-emerald-400">
                ETB {financeTotals.cash.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between bg-indigo-500/10 border border-indigo-500/20 p-2.5 rounded-xl">
              <div>
                <span className="font-bold text-indigo-400 block">
                  Digital Transfers
                </span>
                <span className="text-[10px] text-slate-400">
                  Telebirr / CBE verified slips
                </span>
              </div>
              <span className="text-sm font-black font-mono text-indigo-400">
                ETB {financeTotals.transfer.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl">
              <div>
                <span className="font-bold text-amber-400 block">
                  Customer Credit Issued
                </span>
                <span className="text-[10px] text-slate-400">
                  Recorded to customer AR ledgers
                </span>
              </div>
              <span className="text-sm font-black font-mono text-amber-400">
                ETB {financeTotals.credit.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* C. Empty Glass Bottle Exchange & Credit */}
        <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Wine className="w-4 h-4 text-rose-400" />
              <span>Empty Bottle Swaps</span>
            </span>
            <span className="text-[11px] font-mono text-rose-400 font-bold">
              {bottleTotals.totalCirculation} Crates Total
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
              <div>
                <span className="font-bold text-emerald-400 block">
                  Physical Empties Returned
                </span>
                <span className="text-[10px] text-slate-400">
                  Stocked into depot yard
                </span>
              </div>
              <span className="text-sm font-black font-mono text-emerald-400">
                {bottleTotals.emptiesReturned} Crates
              </span>
            </div>

            <div className="flex items-center justify-between bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
              <div>
                <span className="font-bold text-amber-400 block">
                  Customer Bottle Credit
                </span>
                <span className="text-[10px] text-slate-400">
                  Empties still owed by walk-ins
                </span>
              </div>
              <span className="text-sm font-black font-mono text-amber-400">
                {bottleTotals.bottleCredit} Crates
              </span>
            </div>

            <div className="p-2 bg-slate-900/50 rounded-xl border border-slate-800 text-[11px] text-slate-400">
              ✓ Bottle balance reconciled with depot warehouse keeper.
            </div>
          </div>
        </div>
      </div>

      {/* 3. CONFIRMATION & 1-CLICK HANDOVER FORM */}
      <form
        onSubmit={handleSubmitHandover}
        className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-4"
      >
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Handover Confirmation to Cashier
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Cash Drawer Physical Count (ETB)
            </label>
            <input
              type="number"
              step="0.01"
              required
              value={countedCash}
              onChange={(e) => setCountedCash(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-base font-black font-mono text-emerald-400 outline-none transition"
              placeholder="0.00"
            />
            <span className="text-[10px] text-slate-500 mt-1 block">
              System expected cash from counter sales: ETB{" "}
              {financeTotals.cash.toFixed(2)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Shift Closing Notes / Discrepancy (Optional)
            </label>
            <input
              type="text"
              value={closingNotes}
              onChange={(e) => setClosingNotes(e.target.value)}
              placeholder="e.g. All cash verified against counter register slips"
              className="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none transition"
            />
          </div>
        </div>

        {/* Warehouse Physical Crate Return Reconciliation */}
        <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-400 flex items-center gap-1.5">
              <Boxes className="w-4 h-4" />
              <span>Physical Unsold Crates Handback to Warehouse</span>
            </span>
            <span className="font-mono font-bold text-emerald-400 text-sm">
              {Math.max(
                0,
                allocatedCrates -
                  productsSoldMap.reduce((s, p) => s + p.crates, 0),
              )}{" "}
              Crates to Return
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-slate-400 pt-1">
            <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800/80">
              <span className="text-slate-500 block text-[9px] uppercase font-bold">
                Opening Quota
              </span>
              <strong className="text-white text-xs">
                {allocatedCrates} crt
              </strong>
            </div>
            <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800/80">
              <span className="text-slate-500 block text-[9px] uppercase font-bold">
                Sold on Invoices
              </span>
              <strong className="text-amber-400 text-xs">
                {productsSoldMap.reduce((s, p) => s + p.crates, 0)} crt
              </strong>
            </div>
            <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800/80">
              <span className="text-slate-500 block text-[9px] uppercase font-bold">
                Return to Bay 1
              </span>
              <strong className="text-emerald-400 text-xs">
                {Math.max(
                  0,
                  allocatedCrates -
                    productsSoldMap.reduce((s, p) => s + p.crates, 0),
                )}{" "}
                crt
              </strong>
            </div>
          </div>
          <p className="text-[10px] text-slate-400 pt-1">
            ✓ Depot Admin / Store Manager receives the physical unsold crates
            back into Bay 1 storage.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-400">
            Recipient:{" "}
            <strong className="text-white">Cashier Tigist (Cash Office)</strong>{" "}
            • Shift will appear immediately for verification.
          </div>

          <button
            type="submit"
            disabled={isSubmitting || submittedHandover?.status === "VERIFIED"}
            className={`w-full sm:w-auto px-6 py-3 rounded-2xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer shadow-xl ${
              submittedHandover?.status === "VERIFIED"
                ? "bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 cursor-not-allowed"
                : "bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-amber-500/20 active:scale-95"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {submittedHandover?.status === "VERIFIED"
                ? "Shift Already Verified"
                : submittedHandover?.status === "SUBMITTED"
                  ? "Re-Submit Updated Shift to Cashier"
                  : "Submit Shift Handover to Cashier Tigist"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
