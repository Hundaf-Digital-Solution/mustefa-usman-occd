"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES, STOCK_SESSION_STATUS } from "@occd/config";
import { AppShell } from "@/components/layout/AppShell";
import {
  Truck,
  Navigation,
  Boxes,
  RefreshCw,
  AlertCircle,
  CreditCard,
  Building,
  Receipt,
  CheckSquare,
  CheckCircle2,
  Zap,
} from "lucide-react";
import { useToast } from "@/lib/toast-context";
import { fetchApi } from "@/lib/api-client";
import {
  type DriverDto,
  type VehicleDto,
  type VehicleBalanceDto,
  type SaleDto,
  type DailyStockSessionDto,
} from "@occd/contracts";
import { UnifiedOnPageSaleForm } from "@/components/sales/UnifiedOnPageSaleForm";
import { TransactionDetailView } from "@/components/sales/TransactionDetailView";
import { DriverOnPageShiftClose } from "@/components/fleet/DriverOnPageShiftClose";
import { InboundStockAssignmentNotification } from "@/components/common/InboundStockAssignmentNotification";
import { DispatchedStockAlertModal } from "@/components/common/DispatchedStockAlertModal";
import { AvailableStockBreakdownModal } from "@/components/common/AvailableStockBreakdownModal";
import { AvailableStockBalanceCard } from "@/components/common/AvailableStockBalanceCard";
import {
  type StockHandoverItem,
  getPendingHandover,
  getAcceptedHandovers,
  getStaffActiveRequest,
  acceptStockHandover,
  disputeStockHandover,
} from "@/lib/stock-handover";

interface MyVehicleResponse {
  driver: DriverDto;
  vehicle: VehicleDto | null;
  balances: VehicleBalanceDto[];
}

export default function DriverPortal() {
  const router = useRouter();
  const { user, branch, accessToken } = useAuth();
  const toast = useToast();

  const [data, setData] = useState<MyVehicleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active Session & Sales
  const [activeSession, setActiveSession] =
    useState<DailyStockSessionDto | null>(null);
  const [driverSales, setDriverSales] = useState<SaleDto[]>([]);

  // Active Tab on Page: "SALE" | "SHIFT_CLOSE" | "DELIVERIES"
  const [activeTab, setActiveTab] = useState<
    "SALE" | "SHIFT_CLOSE" | "DELIVERIES"
  >("SALE");

  // Inline active receipt view
  const [inlineReceipt, setInlineReceipt] = useState<SaleDto | null>(null);

  // Inbound Truck Payload Handover & Acceptance State
  const [pendingHandover, setPendingHandover] =
    useState<StockHandoverItem | null>(null);
  const [acceptedHandovers, setAcceptedHandovers] = useState<
    StockHandoverItem[]
  >([]);
  const [activeTopUpRequest, setActiveTopUpRequest] =
    useState<StockHandoverItem | null>(null);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [isBreakdownModalOpen, setIsBreakdownModalOpen] = useState(false);
  const hasAutoOpenedRef = React.useRef(false);

  const loadHandovers = useCallback(() => {
    const plate = data?.vehicle?.plateNumber || "";
    const bId = data?.vehicle?.branchId || user?.branchId || undefined;
    const uId = user?.id || data?.driver?.userId;
    const pending = getPendingHandover(plate, "VEHICLE", bId, uId);
    setPendingHandover(pending);

    const accepted = getAcceptedHandovers(plate, "VEHICLE", bId, uId);
    setAcceptedHandovers(accepted);

    const activeReq = getStaffActiveRequest(plate, "VEHICLE", bId, uId);
    setActiveTopUpRequest(activeReq);

    if (pending && !hasAutoOpenedRef.current) {
      setIsAlertModalOpen(true);
      hasAutoOpenedRef.current = true;
    }
  }, [
    data?.vehicle?.plateNumber,
    data?.vehicle?.branchId,
    data?.driver?.userId,
    user?.branchId,
    user?.id,
  ]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  const loadDriverVehicle = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<MyVehicleResponse>(
        "/fleet/my-vehicle",
        {},
        accessToken,
      );
      setData(res);

      if (res.driver?.id) {
        try {
          const sessionsRes = await fetchApi<
            { data: DailyStockSessionDto[] } | DailyStockSessionDto[]
          >(
            `/fleet/sessions?driverId=${res.driver.id}&status=${STOCK_SESSION_STATUS.OPEN}`,
            {},
            accessToken,
          );
          const sessionList = Array.isArray(sessionsRes)
            ? sessionsRes
            : sessionsRes.data || [];
          if (sessionList.length > 0) {
            setActiveSession(sessionList[0]);
          } else {
            setActiveSession(null);
          }
        } catch (err) {
          console.error("Failed to load active session:", err);
        }
      }

      // Load today's route sales for this driver/branch
      try {
        const branchParam = res.vehicle?.branchId || user?.branchId;
        const q = branchParam
          ? `?branchId=${branchParam}&limit=50`
          : "?limit=50";
        const salesRes = await fetchApi<{ items?: SaleDto[] } | SaleDto[]>(
          `/sales${q}`,
          {},
          accessToken,
        );
        const list = Array.isArray(salesRes) ? salesRes : salesRes.items || [];
        const routeSales = list.filter((s) => s.channel === "VEHICLE");
        setDriverSales(routeSales);
      } catch (err) {
        console.error("Failed to load driver route sales:", err);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to load assigned vehicle & stock";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, user?.branchId]);

  useEffect(() => {
    loadDriverVehicle();
  }, [loadDriverVehicle]);

  // Real-time synchronization: listen for localStorage dispatches from admin
  useEffect(() => {
    const handleSync = () => {
      loadHandovers();
      loadDriverVehicle();
    };
    window.addEventListener("storage", handleSync);
    window.addEventListener("occd_stock_handover_updated", handleSync);

    const interval = setInterval(() => {
      loadHandovers();
    }, 4000);

    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("occd_stock_handover_updated", handleSync);
      clearInterval(interval);
    };
  }, [loadHandovers, loadDriverVehicle]);

  const handleAcceptHandover = (handoverId: string) => {
    const updated = acceptStockHandover(
      handoverId,
      user?.fullName || user?.username || "Route Driver",
    );
    if (updated) {
      toast.success(
        `Truck Payload ${updated.handoverNumber} accepted! +${updated.totalCrates} crates confirmed for route delivery. Zero approval waiting.`,
      );
      setIsAlertModalOpen(false);
      loadHandovers();
      loadDriverVehicle();
    }
  };

  const handleDisputeHandover = (handoverId: string, customReason?: string) => {
    const reasonText = customReason || "Crate count mismatch";
    const updated = disputeStockHandover(handoverId, reasonText.trim());
    if (updated) {
      toast.success(
        `Discrepancy logged for ${updated.handoverNumber}. Warehouse dispatcher notified.`,
      );
      loadHandovers();
    }
  };

  const vehicle = data?.vehicle;
  const driver = data?.driver;

  const effectiveBalances = React.useMemo(() => {
    const dbBalances = data?.balances || [];
    if (acceptedHandovers.length === 0) {
      return dbBalances.map((b) => ({
        ...b,
        productName: b.productName || "",
        crates: b.crates || 0,
        looseUnits: b.looseUnits || 0,
        totalUnits: b.quantityOnHand || 0,
      }));
    }

    const map = new Map<
      string,
      (typeof dbBalances)[number] & {
        productName: string;
        totalUnits: number;
        crates: number;
        looseUnits: number;
      }
    >();
    for (const b of dbBalances) {
      map.set(b.variantId, {
        ...b,
        productName: b.productName || "",
        crates: b.crates || 0,
        looseUnits: b.looseUnits || 0,
        quantityOnHand: b.quantityOnHand || 0,
        totalUnits: b.quantityOnHand || 0,
      });
    }

    for (const handover of acceptedHandovers) {
      for (const it of handover.items) {
        const key = it.variantId || it.productName.toLowerCase();
        const existing = map.get(key);
        if (existing) {
          if ((existing.quantityOnHand || 0) === 0) {
            existing.crates += it.crates;
            existing.looseUnits += it.looseUnits || 0;
            existing.quantityOnHand += it.totalUnits;
            existing.totalUnits += it.totalUnits;
          }
        } else {
          map.set(key, {
            id: `bal_${key}`,
            vehicleId: "",
            updatedAt: new Date().toISOString(),
            variantId: it.variantId || `var_${it.productName}`,
            productName: it.productName,
            variantName: "",
            packagingType: it.packagingType || "RGB",
            unitsPerCrate: Math.round(it.totalUnits / (it.crates || 1)) || 24,
            crates: it.crates,
            looseUnits: it.looseUnits || 0,
            quantityOnHand: it.totalUnits,
            totalUnits: it.totalUnits,
            unitPrice: "35.0",
          });
        }
      }
    }

    return Array.from(map.values());
  }, [data?.balances, acceptedHandovers]);

  const totalCrates = effectiveBalances.reduce(
    (sum, b) => sum + (Number(b.crates) || 0),
    0,
  );
  const totalUnits = effectiveBalances.reduce(
    (sum, b) => sum + (Number(b.quantityOnHand || b.totalUnits) || 0),
    0,
  );
  const currentBranchName =
    vehicle?.branchName || branch?.name || "Bale Robe Regional Depot";

  const handleSaleSuccess = (newSale: SaleDto) => {
    setDriverSales((prev) => [newSale, ...prev]);
    setInlineReceipt(newSale);
    loadDriverVehicle();
  };

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.DRIVER]}>
      <AppShell
        title="Driver Route Console"
        subtitle={`Touch-first delivery operations & on-page route settlement • ${currentBranchName}`}
        actions={
          <button
            type="button"
            onClick={loadDriverVehicle}
            disabled={loading}
            title="Refresh Truck Data"
            className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 border border-slate-700 hover:border-slate-600 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        }
      >
        <div className="w-full space-y-6">
          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 p-4 rounded-2xl flex items-center gap-3 text-xs font-medium">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. DRIVER & TRUCK HEADER (Status, Plate, Capacity) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
                  <Navigation className="w-3.5 h-3.5" /> Active Route Truck
                  Staging
                </div>
                {activeSession && (
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[11px] font-mono font-bold">
                    Shift Date: {activeSession.sessionDate}
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                {user?.fullName || user?.username || "Route Driver"}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 font-mono">
                <span className="flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-slate-500" /> DL:{" "}
                  {driver?.licenseNumber || "Active"}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-500" /> Depot:{" "}
                  <strong className="text-white">{currentBranchName}</strong>
                </span>
              </div>
            </div>

            {vehicle ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
                <div className="flex items-center gap-4 bg-slate-950 p-4 rounded-2xl border border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 font-medium">
                      {vehicle.model || "Isuzu NPR 3.5T"}
                    </div>
                    <div className="text-sm font-black font-mono text-white">
                      {vehicle.plateNumber}
                    </div>
                    <div className="text-[11px] text-emerald-400 font-mono font-bold mt-0.5 flex items-center gap-1.5">
                      <span>
                        {totalCrates} / {vehicle.capacityCrates} Crates Loaded
                      </span>
                      {pendingHandover ? (
                        <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold animate-pulse">
                          Pending Acceptance
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold flex items-center gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Accepted
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => router.push("/driver/top-up")}
                  className="px-3.5 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow-lg shadow-amber-950/40 flex items-center gap-1.5 cursor-pointer active:scale-95 shrink-0"
                  title="Request extra stock replenishment during midday route rush"
                >
                  <Zap className="w-4 h-4 fill-slate-950" />
                  <span>Request Mid-Day Top-Up</span>
                </button>
              </div>
            ) : (
              <div className="text-amber-400 text-xs font-bold bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-xl">
                No delivery truck assigned yet
              </div>
            )}
          </div>

          {/* TOP-LEVEL ACTIVE STOCK ASSIGNMENT BANNER (Direct 1-click acceptance, zero approval wait) */}
          <InboundStockAssignmentNotification
            pendingHandover={pendingHandover}
            onAccept={handleAcceptHandover}
            onDispute={handleDisputeHandover}
            roleLabel="Delivery Driver"
          />

          {/* Top-up request pending admin assignment */}
          {activeTopUpRequest && !pendingHandover && (
            <div className="w-full bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4 fill-amber-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <span>
                      Mid-Day Top-Up Requested (+
                      {activeTopUpRequest.totalCrates} Crates)
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-mono animate-pulse">
                      Awaiting Depot Dispatch
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Request {activeTopUpRequest.handoverNumber} submitted at{" "}
                    {activeTopUpRequest.requestedAt || "today"}. Depot Admin has
                    been notified to assign inventory.
                  </div>
                </div>
              </div>

              <div className="text-xs text-amber-400 font-mono self-end sm:self-center shrink-0">
                {activeTopUpRequest.items
                  .map((it) => `${it.crates}x ${it.productName.split(" ")[0]}`)
                  .join(", ")}
              </div>
            </div>
          )}

          {/* 1. ON-PAGE DISPATCHED STOCK ALERT CARD */}
          {isAlertModalOpen && pendingHandover && (
            <DispatchedStockAlertModal
              isOpen={isAlertModalOpen}
              onClose={() => setIsAlertModalOpen(false)}
              pendingHandover={pendingHandover}
              onAccept={handleAcceptHandover}
              onDispute={handleDisputeHandover}
              roleLabel="Delivery Driver"
            />
          )}

          {/* LIVE TRUCK STOCK BALANCE CARD & ACTION TRIGGER */}
          <AvailableStockBalanceCard
            channel="VEHICLE"
            title={`Truck ${vehicle?.plateNumber || "Payload"} Available Stock Balance`}
            subtitle={`Assigned to ${user?.fullName || user?.username || "Driver"} • Live route sellable inventory`}
            totalCrates={totalCrates}
            totalUnits={totalUnits}
            capacityCrates={vehicle?.capacityCrates || 400}
            variantCount={effectiveBalances.length}
            hasPendingHandover={Boolean(pendingHandover)}
            onViewBreakdown={() => setIsBreakdownModalOpen((prev) => !prev)}
            onReviewPendingDispatch={() => setIsAlertModalOpen((prev) => !prev)}
          />

          {/* 2. ON-PAGE AVAILABLE STOCK BREAKDOWN CARD */}
          {isBreakdownModalOpen && (
            <AvailableStockBreakdownModal
              isOpen={isBreakdownModalOpen}
              onClose={() => setIsBreakdownModalOpen(false)}
              title={`Truck ${vehicle?.plateNumber || "Route"} Inventory Breakdown`}
              subtitle={`Model: ${vehicle?.model || "Isuzu NPR"} • Capacity: ${vehicle?.capacityCrates || 400} Crates`}
              channel="VEHICLE"
              capacityCrates={vehicle?.capacityCrates || 400}
              items={effectiveBalances}
            />
          )}

          {/* 2. ON-PAGE INTERACTIVE NAVIGATION BAR (Zero Modals!) */}
          <div className="flex items-center gap-2 bg-slate-900/90 p-1.5 rounded-2xl border border-slate-800 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab("SALE");
                setInlineReceipt(null);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === "SALE"
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>1. Record Customer Route Sale</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("SHIFT_CLOSE");
                setInlineReceipt(null);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === "SHIFT_CLOSE"
                  ? "bg-amber-600 text-white shadow-lg shadow-amber-950/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              <span>2. End-of-Shift Submission (Handover to Cashier)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("DELIVERIES");
                setInlineReceipt(null);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === "DELIVERIES"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-950/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <Boxes className="w-4 h-4" />
              <span>
                3. Today&apos;s Completed Deliveries ({driverSales.length})
              </span>
            </button>
          </div>

          {/* 3. INLINE RECEIPT PREVIEW (Rendered right on page when sale completed or viewed) */}
          {inlineReceipt && (
            <TransactionDetailView
              sale={inlineReceipt}
              onClose={() => setInlineReceipt(null)}
            />
          )}

          {/* TAB 1: ON-PAGE ROUTE SALE FORM (Unified Reusable Form) */}
          {activeTab === "SALE" && (
            <div className="space-y-6">
              <UnifiedOnPageSaleForm
                channel="VEHICLE"
                stockSourceTitle={`Truck ${vehicle?.plateNumber || "Fleet"} Payload`}
                availableStock={effectiveBalances.map((b) => ({
                  variantId: b.variantId,
                  productName: b.productName || "Beverage Product",
                  variantName: b.variantName || "",
                  packagingType: b.packagingType || "RGB",
                  unitsPerCrate: b.unitsPerCrate || 24,
                  quantityOnHand: b.quantityOnHand || b.totalUnits || 0,
                  availableQuantity: b.quantityOnHand || b.totalUnits || 0,
                  unitPrice: b.unitPrice,
                }))}
                branchId={vehicle?.branchId || branch?.id}
                accessToken={accessToken}
                onSuccess={handleSaleSuccess}
              />
            </div>
          )}

          {/* TAB 2: ON-PAGE END-OF-SHIFT SUBMISSION (HANDOVER TO CASHIER) */}
          {activeTab === "SHIFT_CLOSE" && (
            <DriverOnPageShiftClose
              sales={driverSales}
              userId={user?.id || driver?.userId || ""}
              driverName={user?.fullName || user?.username || "Route Driver"}
              branchId={vehicle?.branchId || branch?.id || ""}
              branchName={currentBranchName}
              vehiclePlate={vehicle?.plateNumber}
              onShiftSubmitted={() => {
                toast.success(
                  "Shift closing handover successfully submitted to branch cashier!",
                );
              }}
            />
          )}

          {/* TAB 3: COMPLETED ROUTE DELIVERIES & INVOICES */}
          {activeTab === "DELIVERIES" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <Receipt className="w-4 h-4 text-indigo-400" />
                  <div>
                    <h3 className="text-sm font-black text-white">
                      Today&apos;s Route Deliveries
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      All customer invoices recorded on{" "}
                      {vehicle?.plateNumber || "route truck"} today
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-400 font-bold">
                  {driverSales.length} Deliveries
                </span>
              </div>

              {driverSales.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No sales recorded on this route yet. Use the On-Page Quick
                  Sale tab above to record sales.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400 font-bold">
                        <th className="pb-3 pl-2">Invoice #</th>
                        <th className="pb-3">Customer</th>
                        <th className="pb-3">Bottle Swap</th>
                        <th className="pb-3 text-right">Total</th>
                        <th className="pb-3 text-right">Paid</th>
                        <th className="pb-3 text-right">Credit</th>
                        <th className="pb-3 text-center">Status</th>
                        <th className="pb-3 pr-2 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {driverSales.map((s) => {
                        const bottleMatch = s.notes?.match(
                          /\[BOTTLE:\s*([^\]]+)\]/,
                        );
                        const bInfo = bottleMatch ? bottleMatch[1] : null;

                        return (
                          <tr
                            key={s.id}
                            className="hover:bg-slate-800/30 transition"
                          >
                            <td className="py-3 pl-2 font-mono font-bold text-white">
                              {s.saleNumber}
                            </td>
                            <td className="py-3 font-medium text-slate-200">
                              {s.customerName || "Customer"}
                            </td>
                            <td className="py-3 text-[11px]">
                              {bInfo ? (
                                <span className="text-emerald-400 font-medium">
                                  {bInfo}
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  1-to-1 Swapped
                                </span>
                              )}
                            </td>
                            <td className="py-3 text-right font-mono font-bold text-white">
                              ETB{" "}
                              {parseFloat(
                                s.netAmount || s.totalAmount || "0",
                              ).toFixed(2)}
                            </td>
                            <td className="py-3 text-right font-mono text-emerald-400 font-bold">
                              ETB {parseFloat(s.paidAmount || "0").toFixed(2)}
                            </td>
                            <td className="py-3 text-right font-mono text-amber-400 font-bold">
                              ETB{" "}
                              {parseFloat(s.outstandingAmount || "0").toFixed(
                                2,
                              )}
                            </td>
                            <td className="py-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  s.paymentStatus === "PAID"
                                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                    : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                }`}
                              >
                                {s.paymentStatus}
                              </span>
                            </td>
                            <td className="py-3 pr-2 text-right">
                              <button
                                type="button"
                                onClick={() => setInlineReceipt(s)}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold transition cursor-pointer"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 4. TRUCK PAYLOAD OVERVIEW (Cards on page) */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold">
                  <Boxes className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">
                    Truck Stock Payload (Physical Crate Count)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Inventory on delivery truck available for immediate retail
                    sale
                  </p>
                </div>
              </div>
              <div className="text-xs font-mono text-purple-300 font-bold">
                {totalCrates} Crates • {totalUnits} Units
              </div>
            </div>

            {effectiveBalances.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Truck payload is currently empty.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {effectiveBalances.map((b) => (
                  <div
                    key={b.variantId}
                    className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between">
                      <strong className="text-white text-xs font-bold">
                        {b.productName}
                      </strong>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                        {b.packagingType || "RGB"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {b.variantName}
                    </div>
                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                      <span className="text-slate-500">On Truck:</span>
                      <strong className="text-emerald-400 font-mono font-bold">
                        {b.displayQuantity || `${b.crates || 0} crt`}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
