"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Sun,
  Truck,
  Store,
  User,
  CheckCircle2,
  Clock,
  AlertCircle,
  PackagePlus,
  Sunrise,
} from "lucide-react";
import { useToast } from "@/lib/toast-context";
import { useAuth } from "@/lib/auth-context";
import { fetchApi } from "@/lib/api-client";
import { isUuid } from "@/lib/utils";
import {
  type StockHandoverItem,
  getStockHandovers,
  createStockHandover,
} from "@/lib/stock-handover";
import { ActiveStaffRequestsCard } from "@/components/admin/ActiveStaffRequestsCard";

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

const STORAGE_KEY_SESSIONS = "occd_morning_sessions_v2";

export function MorningShiftOpeningPanel({
  branchName,
  branchId,
  onShiftOpened,
}: MorningShiftOpeningPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const { user, accessToken } = useAuth();

  const isSuperAdmin =
    user?.role === "SUPER_ADMIN" || pathname?.startsWith("/admin");
  const assignBaseUrl = isSuperAdmin
    ? "/admin/dispatch/assign"
    : "/branch/dispatch/assign";

  const handleNavigateToAssign = (
    mode: "MORNING_STAGING" | "MIDDAY_TOPUP",
    target: "BRANCH_COUNTER" | "VEHICLE" = "BRANCH_COUNTER",
  ) => {
    router.push(
      `${assignBaseUrl}?mode=${mode}&target=${target}&branchId=${branchId}`,
    );
  };

  // Branch staff & fleet state
  const [branchSalesUsers, setBranchSalesUsers] = useState<
    Array<{ id: string; fullName: string; username: string; role: string }>
  >([]);
  const [branchDrivers, setBranchDrivers] = useState<
    Array<{ id: string; fullName: string; username: string; role: string }>
  >([]);
  const [branchVehicles, setBranchVehicles] = useState<
    Array<{
      id: string;
      code: string;
      plateNumber: string;
      assignedDriverId?: string;
      assignedDriverName?: string;
      model?: string;
    }>
  >([]);

  // Shift session state
  const [counterSession, setCounterSession] = useState<ShiftStatus>({
    isOpen: false,
    staffName: "",
    role: "Depot Counter Sales",
    stockSummary: "Awaiting Morning Counter Quota",
    allocatedCrates: 0,
  });

  const [routeSession, setRouteSession] = useState<ShiftStatus>({
    isOpen: false,
    staffName: "",
    role: "Truck Route Delivery",
    stockSummary: "Awaiting Route Payload Dispatch",
    allocatedCrates: 0,
  });

  // Live stock handover states
  const [counterHandover, setCounterHandover] =
    useState<StockHandoverItem | null>(null);
  const [routeHandover, setRouteHandover] = useState<StockHandoverItem | null>(
    null,
  );

  const syncHandovers = useCallback(() => {
    const all = getStockHandovers(branchId);
    const counterItems = all.filter((h) => h.channel === "BRANCH_COUNTER");
    setCounterHandover(counterItems.length > 0 ? counterItems[0] : null);

    const routeItems = all.filter((h) => h.channel === "VEHICLE");
    setRouteHandover(routeItems.length > 0 ? routeItems[0] : null);
  }, [branchId]);

  // Load real branch staff and vehicles
  useEffect(() => {
    if (!isUuid(branchId) || !accessToken) return;
    let isMounted = true;

    const loadStaffAndFleet = async () => {
      try {
        type UserItem = { id: string; fullName: string; username: string; role: string };
        type VehicleItem = {
          id: string;
          code: string;
          plateNumber: string;
          assignedDriverId?: string;
          assignedDriverName?: string;
          model?: string;
        };
        const [usersRes, vehiclesRes] = await Promise.all([
          fetchApi<{ data?: UserItem[] } | UserItem[]>(
            `/users?branchId=${branchId}&limit=100`,
            {},
            accessToken,
          ),
          fetchApi<{ data?: VehicleItem[] } | VehicleItem[]>(
            `/fleet/vehicles?branchId=${branchId}&limit=50`,
            {},
            accessToken,
          ),
        ]);
        if (!isMounted) return;

        const usersList = Array.isArray(usersRes)
          ? usersRes
          : usersRes?.data || [];
        setBranchSalesUsers(usersList.filter((u) => u.role === "SALES"));
        setBranchDrivers(usersList.filter((u) => u.role === "DRIVER"));

        const vehList = Array.isArray(vehiclesRes)
          ? vehiclesRes
          : vehiclesRes?.data || [];
        setBranchVehicles(vehList);
      } catch (err) {
        console.error("Failed to load branch staff/vehicles:", err);
      }
    };

    loadStaffAndFleet();
    return () => {
      isMounted = false;
    };
  }, [branchId, accessToken]);

  // Load from local storage if existing & sync handovers
  useEffect(() => {
    try {
      const raw = localStorage.getItem(
        `${STORAGE_KEY_SESSIONS}_${branchId || "default"}`,
      );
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

  // Derived display entities
  const defaultSeller = branchSalesUsers[0];
  const defaultDriver = branchDrivers[0];
  const defaultVehicle =
    branchVehicles.find(
      (v) =>
        defaultDriver &&
        (v.assignedDriverId === defaultDriver.id ||
          v.assignedDriverName ===
            (defaultDriver.fullName || defaultDriver.username)),
    ) || branchVehicles[0];

  const activeSellerName =
    counterHandover?.recipientName ||
    (counterSession.isOpen &&
    counterSession.staffName &&
    counterSession.staffName !== "Abebe Kebede"
      ? counterSession.staffName
      : null) ||
    (defaultSeller
      ? defaultSeller.fullName || defaultSeller.username
      : "No Sales Staff Assigned");

  const activeDriverName =
    routeHandover?.recipientName ||
    (routeSession.isOpen &&
    routeSession.staffName &&
    routeSession.staffName !== "Bekele Tadesse"
      ? routeSession.staffName
      : null) ||
    (defaultDriver
      ? defaultDriver.fullName || defaultDriver.username
      : "No Driver Assigned");

  const activeVehicleDisplay =
    routeHandover?.vehiclePlate ||
    (defaultVehicle
      ? `${defaultVehicle.code || "Vehicle"} (${defaultVehicle.plateNumber || defaultVehicle.model || "Active"})`
      : "No Vehicle Registered");

  const authorizerName =
    counterHandover?.dispatchedBy ||
    user?.fullName ||
    user?.username ||
    "Branch Admin";

  const counterAllocatedCrates = counterHandover
    ? counterHandover.totalCrates
    : counterSession.isOpen
      ? counterSession.allocatedCrates
      : 0;

  const routeAllocatedCrates = routeHandover
    ? routeHandover.totalCrates
    : routeSession.isOpen
      ? routeSession.allocatedCrates
      : 0;

  const saveSessions = (counter: ShiftStatus, route: ShiftStatus) => {
    try {
      localStorage.setItem(
        `${STORAGE_KEY_SESSIONS}_${branchId || "default"}`,
        JSON.stringify({ counter, route }),
      );
    } catch {
      // Ignore
    }
  };

  const handleOpenRouteShift = (
    crates: number = routeAllocatedCrates || 120,
  ) => {
    if (!defaultDriver) {
      toast.error(
        "No driver assigned to this branch depot. Please add a driver under Depot Staff first.",
      );
      return;
    }

    const timeStr = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const driverName = defaultDriver.fullName || defaultDriver.username;
    const vPlate =
      defaultVehicle?.plateNumber ||
      defaultVehicle?.code ||
      "Branch Delivery Truck";
    const authorizer = user?.fullName || user?.username || "Branch Admin";

    const updated: ShiftStatus = {
      isOpen: true,
      openedAt: timeStr,
      openedBy: authorizer,
      staffName: driverName,
      role: `Truck Route Driver (${vPlate})`,
      stockSummary: `${crates} Crates ${vPlate} Payload Loaded`,
      allocatedCrates: crates,
    };
    setRouteSession(updated);
    saveSessions(counterSession, updated);

    // Create official stock handover for this branch driver
    const handover = createStockHandover({
      channel: "VEHICLE",
      recipientType: "DRIVER",
      recipientId: defaultDriver.id,
      recipientName: driverName,
      vehiclePlate: vPlate,
      branchId: branchId,
      branchName: branchName,
      type: "MORNING_LOAD",
      status: "PENDING_ACCEPTANCE",
      dispatchedBy: authorizer,
      totalCrates: crates,
      totalUnits: crates * 24,
      notes: `Route Delivery Morning Payload for ${vPlate} / ${driverName}`,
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
          crates: Math.max(
            0,
            crates - Math.round(crates * 0.5) - Math.round(crates * 0.3),
          ),
          looseUnits: 0,
          totalUnits:
            Math.max(
              0,
              crates - Math.round(crates * 0.5) - Math.round(crates * 0.3),
            ) * 24,
        },
      ],
    });

    syncHandovers();
    toast.success(
      `Dispatched ${crates} crates to ${vPlate} / ${driverName} (${handover.handoverNumber}). Waiting for driver acceptance.`,
    );
    onShiftOpened?.();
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
              <span className="text-xs text-slate-400 font-medium">
                {branchName}
              </span>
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
                  <span>
                    Seller:{" "}
                    <strong className="text-white">{activeSellerName}</strong>
                  </span>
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
            ) : counterHandover?.status === "PENDING_ACCEPTANCE" ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                <Clock className="w-3 h-3" /> WAITING FOR SELLER
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700 flex items-center gap-1">
                <Clock className="w-3 h-3" /> READY FOR STAGING
              </span>
            )}
          </div>

          <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800 space-y-2 text-xs font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Opened At:</span>
              <span className="text-white font-bold">
                {counterHandover?.dispatchedAt ||
                  counterSession.openedAt ||
                  "08:00 AM"}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Authorized By:</span>
              <span className="text-slate-200">{authorizerName}</span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Allocated Quota:</span>
              <span className="text-amber-400 font-bold">
                {counterAllocatedCrates} Crates
              </span>
            </div>

            {/* Acceptance Detail Line */}
            <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Handover Status:</span>
              {counterHandover?.status === "ACCEPTED" ? (
                <span className="text-emerald-400 font-bold">
                  ✓ Accepted at {counterHandover.acceptedAt || "08:20 AM"}
                </span>
              ) : counterHandover?.status === "DISPUTED" ? (
                <span
                  className="text-rose-400 font-bold"
                  title={counterHandover.disputeReason}
                >
                  ⚠ Discrepancy logged
                </span>
              ) : counterHandover ? (
                <span className="text-amber-300 font-bold">
                  ⏳ Dispatched, awaiting acceptance
                </span>
              ) : (
                <span className="text-slate-500">
                  No active dispatch created
                </span>
              )}
            </div>

            {/* Itemized Assigned Product Breakdown */}
            {counterHandover?.items && counterHandover.items.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Assigned Product Variants ({counterHandover.items.length}{" "}
                  SKUs):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto custom-scrollbar">
                  {counterHandover.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-950 px-2.5 py-1.5 rounded-xl border border-slate-800 text-[11px] flex items-center justify-between"
                    >
                      <div className="truncate pr-2">
                        <div className="text-white font-medium truncate">
                          {item.productName}
                        </div>
                        <div className="text-[9px] text-slate-500 font-mono">
                          {item.packagingType}
                        </div>
                      </div>
                      <span className="text-amber-400 font-bold font-mono shrink-0">
                        {item.crates} crt
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assignment & Adjustment Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() =>
                  handleNavigateToAssign("MORNING_STAGING", "BRANCH_COUNTER")
                }
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-md shadow-amber-950/30 cursor-pointer"
              >
                <Sunrise className="w-3.5 h-3.5" />
                <span>Assign Products (Picker)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleNavigateToAssign("MIDDAY_TOPUP", "BRANCH_COUNTER")
                }
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/30 text-xs font-bold transition cursor-pointer"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>+ Top-Up</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400">
              Allocated counter staging bay stock.
            </span>
            <button
              type="button"
              onClick={() =>
                handleNavigateToAssign("MORNING_STAGING", "BRANCH_COUNTER")
              }
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
            >
              Configure Assignment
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
                  Route Delivery Shift
                </h3>
                <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>
                    Driver:{" "}
                    <strong className="text-white">{activeDriverName}</strong>
                  </span>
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
            ) : routeHandover?.status === "PENDING_ACCEPTANCE" ? (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                <Clock className="w-3 h-3" /> WAITING FOR DRIVER
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700 flex items-center gap-1">
                <Clock className="w-3 h-3" /> READY FOR STAGING
              </span>
            )}
          </div>

          <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800 space-y-2 text-xs font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Opened At:</span>
              <span className="text-white font-bold">
                {routeHandover?.dispatchedAt ||
                  routeSession.openedAt ||
                  "08:15 AM"}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Assigned Vehicle:</span>
              <span className="text-white font-bold">
                {activeVehicleDisplay}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Loaded Payload:</span>
              <span className="text-indigo-400 font-bold">
                {routeAllocatedCrates} Crates
              </span>
            </div>

            {/* Acceptance Detail Line */}
            <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Handover Status:</span>
              {routeHandover?.status === "ACCEPTED" ? (
                <span className="text-emerald-400 font-bold">
                  ✓ Accepted at {routeHandover.acceptedAt || "08:25 AM"}
                </span>
              ) : routeHandover?.status === "DISPUTED" ? (
                <span
                  className="text-rose-400 font-bold"
                  title={routeHandover.disputeReason}
                >
                  ⚠ Discrepancy logged
                </span>
              ) : routeHandover ? (
                <span className="text-amber-300 font-bold">
                  ⏳ Dispatched, awaiting acceptance
                </span>
              ) : (
                <span className="text-slate-500">
                  No active dispatch created
                </span>
              )}
            </div>

            {/* Itemized Truck Payload Breakdown */}
            {routeHandover?.items && routeHandover.items.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Assigned Truck Payload Variants ({routeHandover.items.length}{" "}
                  SKUs):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto custom-scrollbar">
                  {routeHandover.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-950 px-2.5 py-1.5 rounded-xl border border-slate-800 text-[11px] flex items-center justify-between"
                    >
                      <div className="truncate pr-2">
                        <div className="text-white font-medium truncate">
                          {item.productName}
                        </div>
                        <div className="text-[9px] text-slate-500 font-mono">
                          {item.packagingType}
                        </div>
                      </div>
                      <span className="text-indigo-400 font-bold font-mono shrink-0">
                        {item.crates} crt
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assignment & Adjustment Action Buttons for Truck */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() =>
                  handleNavigateToAssign("MORNING_STAGING", "VEHICLE")
                }
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold transition shadow-md shadow-indigo-950/30 cursor-pointer"
              >
                <Sunrise className="w-3.5 h-3.5" />
                <span>Assign Products (Picker)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleNavigateToAssign("MIDDAY_TOPUP", "VEHICLE")
                }
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-400 border border-indigo-500/30 text-xs font-bold transition cursor-pointer"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>+ Top-Up</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400">
              Allocated delivery route truck payload.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleNavigateToAssign("MORNING_STAGING", "VEHICLE")
                }
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
              >
                Configure Assignment
              </button>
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

      {/* 3. Live Field Staff Replenishment Requests & Communication Card */}
      <ActiveStaffRequestsCard
        branchId={branchId}
        branchName={branchName}
        adminName={user?.fullName || user?.username || "Branch Admin"}
        isSuperAdmin={isSuperAdmin}
        onRequestUpdated={() => {
          syncHandovers();
          onShiftOpened?.();
        }}
      />
    </div>
  );
}
