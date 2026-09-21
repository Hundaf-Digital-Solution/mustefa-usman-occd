"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Sun,
  Truck,
  Store,
  User,
  CheckCircle2,
  Clock,
  AlertCircle,
  PackagePlus,
} from "lucide-react";
import { useToast } from "@/lib/toast-context";
import {
  type StockHandoverItem,
  getStockHandovers,
  createStockHandover,
} from "@/lib/stock-handover";

interface MorningShiftOpeningPanelProps {
  branchName: string;
  branchId: string;
  onShiftOpened?: () => void;
}

interface ShiftStatus {
  isOpen: boolean;
  openedAt?: string;
  openedBy?: string;
  staffName: string;
  role: string;
  stockSummary: string;
  allocatedCrates: number;
}

const STORAGE_KEY_SESSIONS = "occd_morning_sessions_v1";

export function MorningShiftOpeningPanel({
  branchName,
  branchId,
  onShiftOpened,
}: MorningShiftOpeningPanelProps) {
  const toast = useToast();

  const [counterSession, setCounterSession] = useState<ShiftStatus>({
    isOpen: true,
    openedAt: "08:00 AM",
    openedBy: "Admin Mustefa Usman",
    staffName: "Abebe Kebede",
    role: "Depot Counter Sales",
    stockSummary: "150 Crates Morning Staging Allocated",
    allocatedCrates: 150,
  });

  const [routeSession, setRouteSession] = useState<ShiftStatus>({
    isOpen: true,
    openedAt: "08:15 AM",
    openedBy: "Admin Mustefa Usman",
    staffName: "Bekele Tadesse",
    role: "Truck Route Driver (TRK-01)",
    stockSummary: "180 Crates Morning Payload Loaded",
    allocatedCrates: 180,
  });

  // Live stock handover states
  const [counterHandover, setCounterHandover] = useState<StockHandoverItem | null>(null);
  const [routeHandover, setRouteHandover] = useState<StockHandoverItem | null>(null);

  const syncHandovers = useCallback(() => {
    const all = getStockHandovers(branchId);
    const counterItems = all.filter((h) => h.channel === "BRANCH_COUNTER");
    if (counterItems.length > 0) {
      setCounterHandover(counterItems[0]);
    }
    const routeItems = all.filter((h) => h.channel === "VEHICLE");
    if (routeItems.length > 0) {
      setRouteHandover(routeItems[0]);
    }
  }, [branchId]);

  // Load from local storage if existing & sync handovers
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY_SESSIONS}_${branchId || "default"}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.counter) setCounterSession(parsed.counter);
        if (parsed.route) setRouteSession(parsed.route);
      }
    } catch {
      // Ignore
    }
    syncHandovers();
  }, [branchId, syncHandovers]);

  const handleOpenCounterShift = (crates: number = counterSession.allocatedCrates) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const updated: ShiftStatus = {
      isOpen: true,
      openedAt: timeStr,
      openedBy: "Depot Admin",
      staffName: "Abebe Kebede",
      role: "Depot Counter Sales",
      stockSummary: `${crates} Crates Counter Bay Staging Allocated`,
      allocatedCrates: crates,
    };
    setCounterSession(updated);
    saveSessions(updated, routeSession);

    // Create official stock handover for Abebe
    const handover = createStockHandover({
      channel: "BRANCH_COUNTER",
      recipientType: "SALES",
      recipientId: "sales_abebe",
      recipientName: "Abebe Kebede",
      branchId: branchId || "branch_bale_robe",
      branchName: branchName || "Bale Robe Regional Depot",
      type: "MORNING_LOAD",
      status: "PENDING_ACCEPTANCE",
      dispatchedBy: "Admin Mustefa Usman",
      totalCrates: crates,
      totalUnits: crates * 24,
      notes: "Morning walk-in counter opening staging quota",
      items: [
        {
          productName: "Coca-Cola Regular 300ml RGB",
          packagingType: "RGB",
          crates: Math.round(crates * 0.5),
          looseUnits: 0,
          totalUnits: Math.round(crates * 0.5) * 24,
        },
        {
          productName: "Fanta Orange 300ml RGB",
          packagingType: "RGB",
          crates: Math.round(crates * 0.3),
          looseUnits: 0,
          totalUnits: Math.round(crates * 0.3) * 24,
        },
        {
          productName: "Sprite 300ml RGB",
          packagingType: "RGB",
          crates: Math.max(0, crates - Math.round(crates * 0.5) - Math.round(crates * 0.3)),
          looseUnits: 0,
          totalUnits: Math.max(0, crates - Math.round(crates * 0.5) - Math.round(crates * 0.3)) * 24,
        },
      ],
    });

    syncHandovers();
    toast.success(`Dispatched ${crates} crates to Abebe Kebede (${handover.handoverNumber}). Waiting for seller acceptance.`);
    onShiftOpened?.();
  };

  const handleTopupCounter = (addedCrates: number = 50) => {
    const newTotal = (counterSession.allocatedCrates || 0) + addedCrates;
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const updated: ShiftStatus = {
      ...counterSession,
      allocatedCrates: newTotal,
      stockSummary: `${newTotal} Crates (+${addedCrates} Top-up at ${timeStr})`,
    };
    setCounterSession(updated);
    saveSessions(updated, routeSession);

    createStockHandover({
      channel: "BRANCH_COUNTER",
      recipientType: "SALES",
      recipientId: "sales_abebe",
      recipientName: "Abebe Kebede",
      branchId: branchId || "branch_bale_robe",
      branchName: branchName || "Bale Robe Regional Depot",
      type: "MIDDAY_TOPUP",
      status: "PENDING_ACCEPTANCE",
      dispatchedBy: "Depot Storekeeper",
      totalCrates: addedCrates,
      totalUnits: addedCrates * 24,
      notes: "Mid-day rush counter top-up allocation",
      items: [
        {
          productName: "Coca-Cola Regular 300ml RGB",
          packagingType: "RGB",
          crates: 30,
          looseUnits: 0,
          totalUnits: 720,
        },
        {
          productName: "Fanta Orange 300ml RGB",
          packagingType: "RGB",
          crates: 20,
          looseUnits: 0,
          totalUnits: 480,
        },
      ],
    });

    syncHandovers();
    toast.success(`Dispatched +${addedCrates} crates top-up to Abebe Kebede. Waiting for acceptance.`);
    onShiftOpened?.();
  };

  const handleOpenRouteShift = (crates: number = routeSession.allocatedCrates) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const updated: ShiftStatus = {
      isOpen: true,
      openedAt: timeStr,
      openedBy: "Depot Admin",
      staffName: "Bekele Tadesse",
      role: "Truck Route Driver (TRK-01)",
      stockSummary: `${crates} Crates Truck TRK-01 Payload Loaded`,
      allocatedCrates: crates,
    };
    setRouteSession(updated);
    saveSessions(counterSession, updated);

    // Create official stock handover for Driver Bekele
    const handover = createStockHandover({
      channel: "VEHICLE",
      recipientType: "DRIVER",
      recipientId: "driver_bekele",
      recipientName: "Bekele Tadesse",
      vehiclePlate: "TRK-01",
      branchId: branchId || "branch_bale_robe",
      branchName: branchName || "Bale Robe Regional Depot",
      type: "MORNING_LOAD",
      status: "PENDING_ACCEPTANCE",
      dispatchedBy: "Admin Mustefa Usman",
      totalCrates: crates,
      totalUnits: crates * 24,
      notes: "Route Delivery Morning Payload for TRK-01",
      items: [
        {
          productName: "Coca-Cola Regular 300ml RGB",
          packagingType: "RGB",
          crates: Math.round(crates * 0.5),
          looseUnits: 0,
          totalUnits: Math.round(crates * 0.5) * 24,
        },
        {
          productName: "Fanta Orange 300ml RGB",
          packagingType: "RGB",
          crates: Math.round(crates * 0.3),
          looseUnits: 0,
          totalUnits: Math.round(crates * 0.3) * 24,
        },
        {
          productName: "Sprite 300ml RGB",
          packagingType: "RGB",
          crates: Math.max(0, crates - Math.round(crates * 0.5) - Math.round(crates * 0.3)),
          looseUnits: 0,
          totalUnits: Math.max(0, crates - Math.round(crates * 0.5) - Math.round(crates * 0.3)) * 24,
        },
      ],
    });

    syncHandovers();
    toast.success(`Dispatched ${crates} crates to Truck TRK-01 / Bekele Tadesse (${handover.handoverNumber}). Waiting for driver acceptance.`);
    onShiftOpened?.();
  };

  const saveSessions = (counter: ShiftStatus, route: ShiftStatus) => {
    try {
      localStorage.setItem(
        `${STORAGE_KEY_SESSIONS}_${branchId || "default"}`,
        JSON.stringify({ counter, route })
      );
    } catch {
      // Ignore
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <Sun className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Daily Operations & Dispatch Desk
              </span>
              <span className="text-xs text-slate-500">•</span>
              <span className="text-xs text-slate-400 font-medium">{branchName}</span>
            </div>
            <h2 className="text-lg font-black text-white mt-0.5">
              Staff Stock Allocation & Handover Management
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>Active Operations Shift</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Counter Sales Shift Card */}
        <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Depot Walk-in Counter Shift
                </h3>
                <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>Seller: <strong className="text-white">{counterSession.staffName}</strong></span>
                </div>
              </div>
            </div>

            {/* Staff Acceptance Live Badge */}
            {counterHandover?.status === "ACCEPTED" ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> ACCEPTED BY SELLER
              </span>
            ) : counterHandover?.status === "DISPUTED" ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> DISPUTE REPORTED
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                <Clock className="w-3 h-3" /> WAITING FOR SELLER
              </span>
            )}
          </div>

          <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800 space-y-2 text-xs font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Opened At:</span>
              <span className="text-white font-bold">{counterSession.openedAt || "08:00 AM"}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Authorized By:</span>
              <span className="text-slate-200">{counterSession.openedBy || "Admin"}</span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Allocated Quota:</span>
              <span className="text-amber-400 font-bold">{counterSession.allocatedCrates} Crates</span>
            </div>

            {/* Acceptance Detail Line */}
            <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Handover Status:</span>
              {counterHandover?.status === "ACCEPTED" ? (
                <span className="text-emerald-400 font-bold">
                  ✓ Accepted at {counterHandover.acceptedAt || "08:20 AM"}
                </span>
              ) : counterHandover?.status === "DISPUTED" ? (
                <span className="text-rose-400 font-bold" title={counterHandover.disputeReason}>
                  ⚠ Discrepancy logged
                </span>
              ) : (
                <span className="text-amber-300 font-bold">
                  ⏳ Dispatched, awaiting acceptance
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 pt-2">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Quick Quota:</span>
              <button
                type="button"
                onClick={() => handleOpenCounterShift(100)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                100 crt
              </button>
              <button
                type="button"
                onClick={() => handleOpenCounterShift(150)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                150 crt
              </button>
              <button
                type="button"
                onClick={() => handleOpenCounterShift(250)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                250 crt
              </button>
              <button
                type="button"
                onClick={() => handleTopupCounter(50)}
                className="ml-auto px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-bold border border-amber-500/30 flex items-center gap-1 cursor-pointer"
                title="Dispatch +50 crates from warehouse to counter staging"
              >
                <PackagePlus className="w-3 h-3" /> +50 Top-up
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400">
              Allocated counter staging bay stock.
            </span>
            <button
              type="button"
              onClick={() => handleOpenCounterShift()}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
            >
              Re-dispatch / Sync Shift
            </button>
          </div>
        </div>

        {/* 2. Route Delivery Truck Shift Card */}
        <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Route Delivery Truck Shift (TRK-01)
                </h3>
                <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>Driver: <strong className="text-white">{routeSession.staffName}</strong></span>
                </div>
              </div>
            </div>

            {/* Driver Acceptance Live Badge */}
            {routeHandover?.status === "ACCEPTED" ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> ACCEPTED BY DRIVER
              </span>
            ) : routeHandover?.status === "DISPUTED" ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> DISPUTE REPORTED
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                <Clock className="w-3 h-3" /> WAITING FOR DRIVER
              </span>
            )}
          </div>

          <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800 space-y-2 text-xs font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Opened At:</span>
              <span className="text-white font-bold">{routeSession.openedAt || "08:15 AM"}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Assigned Vehicle:</span>
              <span className="text-white font-bold">Truck TRK-01 (Plate 3-02919)</span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Loaded Payload:</span>
              <span className="text-indigo-400 font-bold">{routeSession.allocatedCrates} Crates</span>
            </div>

            {/* Acceptance Detail Line */}
            <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Handover Status:</span>
              {routeHandover?.status === "ACCEPTED" ? (
                <span className="text-emerald-400 font-bold">
                  ✓ Accepted at {routeHandover.acceptedAt || "08:25 AM"}
                </span>
              ) : routeHandover?.status === "DISPUTED" ? (
                <span className="text-rose-400 font-bold" title={routeHandover.disputeReason}>
                  ⚠ Discrepancy logged
                </span>
              ) : (
                <span className="text-amber-300 font-bold">
                  ⏳ Dispatched, awaiting acceptance
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 pt-2">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Quick Payload:</span>
              <button
                type="button"
                onClick={() => handleOpenRouteShift(120)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                120 crt
              </button>
              <button
                type="button"
                onClick={() => handleOpenRouteShift(180)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                180 crt
              </button>
              <button
                type="button"
                onClick={() => handleOpenRouteShift(240)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                240 crt
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400">
              Driver truck active on retail delivery route.
            </span>
            <button
              type="button"
              onClick={() => handleOpenRouteShift()}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
            >
              Re-dispatch / Sync Shift
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
