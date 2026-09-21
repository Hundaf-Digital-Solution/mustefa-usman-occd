"use client";

import React, { useState, useEffect, useCallback } from "react";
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
import {
  type StockHandoverItem,
  getPendingHandover,
  acceptStockHandover,
  disputeStockHandover,
} from "@/lib/stock-handover";

interface MyVehicleResponse {
  driver: DriverDto;
  vehicle: VehicleDto | null;
  balances: VehicleBalanceDto[];
}

export default function DriverDashboardPage() {
  const { user, branch, accessToken } = useAuth();
  const toast = useToast();

  const [data, setData] = useState<MyVehicleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active Session & Sales
  const [activeSession, setActiveSession] = useState<DailyStockSessionDto | null>(null);
  const [driverSales, setDriverSales] = useState<SaleDto[]>([]);

  // Active Tab on Page: "SALE" | "SHIFT_CLOSE" | "DELIVERIES"
  const [activeTab, setActiveTab] = useState<"SALE" | "SHIFT_CLOSE" | "DELIVERIES">("SALE");

  // Inline active receipt view
  const [inlineReceipt, setInlineReceipt] = useState<SaleDto | null>(null);

  // Inbound Truck Payload Handover & Acceptance State
  const [pendingHandover, setPendingHandover] = useState<StockHandoverItem | null>(null);
  const [showDisputeInput, setShowDisputeInput] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");

  const loadHandovers = useCallback(() => {
    const plate = data?.vehicle?.plateNumber || "TRK-01";
    const bId = (data?.vehicle?.branchId || user?.branchId) || undefined;
    const pending = getPendingHandover(plate, "VEHICLE", bId);
    setPendingHandover(pending);
  }, [data?.vehicle?.plateNumber, data?.vehicle?.branchId, user?.branchId]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  const handleAcceptHandover = (handoverId: string) => {
    const updated = acceptStockHandover(handoverId, user?.fullName || "Bekele Tadesse (Route Driver)");
    if (updated) {
      toast.success(`Truck Payload ${updated.handoverNumber} accepted! ${updated.totalCrates} crates confirmed for route delivery.`);
      loadHandovers();
      loadDriverVehicle();
    }
  };

  const handleDisputeHandover = (handoverId: string) => {
    if (!disputeReason.trim()) {
      toast.error("Please provide a reason for the discrepancy dispute");
      return;
    }
    const updated = disputeStockHandover(handoverId, disputeReason.trim());
    if (updated) {
      toast.success(`Discrepancy logged for ${updated.handoverNumber}. Warehouse dispatcher notified.`);
      setShowDisputeInput(false);
      setDisputeReason("");
      loadHandovers();
    }
  };

  const loadDriverVehicle = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<MyVehicleResponse>("/fleet/my-vehicle", {}, accessToken);
      setData(res);

      if (res.driver?.id) {
        try {
          const sessionsRes = await fetchApi<
            { data: DailyStockSessionDto[] } | DailyStockSessionDto[]
          >(
            `/fleet/sessions?driverId=${res.driver.id}&status=${STOCK_SESSION_STATUS.OPEN}`,
            {},
            accessToken
          );
          const sessionList = Array.isArray(sessionsRes) ? sessionsRes : sessionsRes.data || [];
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
        const q = branchParam ? `?branchId=${branchParam}&limit=50` : "?limit=50";
        const salesRes = await fetchApi<{ items?: SaleDto[] } | SaleDto[]>(
          `/sales${q}`,
          {},
          accessToken
        );
        const list = Array.isArray(salesRes) ? salesRes : salesRes.items || [];
        const routeSales = list.filter((s) => s.channel === "VEHICLE");
        setDriverSales(routeSales);
      } catch (err) {
        console.error("Failed to load driver route sales:", err);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load assigned vehicle & stock";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, user?.branchId]);

  useEffect(() => {
    loadDriverVehicle();
  }, [loadDriverVehicle]);

  const vehicle = data?.vehicle;
  const balances = data?.balances || [];
  const driver = data?.driver;

  const totalCrates = balances.reduce((sum, b) => sum + (b.crates || 0), 0);
  const totalUnits = balances.reduce((sum, b) => sum + (b.quantityOnHand || 0), 0);
  const currentBranchName = vehicle?.branchName || branch?.name || "Bale Robe Regional Depot";

  const handleSaleSuccess = (newSale: SaleDto) => {
    toast.success(`Route sale ${newSale.saleNumber} recorded! Printable receipt displayed below.`);
    setDriverSales((prev) => [newSale, ...prev]);
    setInlineReceipt(newSale);
    loadDriverVehicle();
  };

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.DRIVER,
      ]}
    >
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
                  <Navigation className="w-3.5 h-3.5" /> Active Route Truck Staging
                </div>
                {activeSession && (
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[11px] font-mono font-bold">
                    Shift Date: {activeSession.sessionDate}
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white">{user?.fullName || "Bekele Tadesse"}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 font-mono">
                <span className="flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-slate-500" /> DL: {driver?.licenseNumber || "DL-ROBE-2026-001"}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-500" /> Depot: <strong className="text-white">{currentBranchName}</strong>
                </span>
              </div>
            </div>

            {vehicle ? (
              <div className="flex items-center gap-4 bg-slate-950 p-4 rounded-2xl border border-slate-800 shrink-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-600/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-400 font-medium">{vehicle.model || "Isuzu NPR 3.5T"}</div>
                  <div className="text-sm font-black font-mono text-white">{vehicle.plateNumber}</div>
                  <div className="text-[11px] text-emerald-400 font-mono font-bold mt-0.5 flex items-center gap-1.5">
                    <span>{totalCrates} / {vehicle.capacityCrates} Crates Loaded</span>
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
            ) : (
              <div className="text-amber-400 text-xs font-bold bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-xl">
                No delivery truck assigned yet
              </div>
            )}
          </div>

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
              <span>3. Today&apos;s Completed Deliveries ({driverSales.length})</span>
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
              {/* Inbound Truck Payload Handover Card (When Admin dispatched loading to this truck) */}
              {pendingHandover && (
                <div className="bg-gradient-to-r from-blue-500/15 via-slate-900 to-slate-950 border-2 border-blue-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-4 duration-300">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-500/20 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-blue-500/20 border border-blue-500/40 text-blue-400 flex items-center justify-center font-bold shrink-0">
                        <Truck className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black text-blue-400 uppercase tracking-wider">
                            Truck Mobile Loading Awaiting Driver Acceptance
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                            {pendingHandover.handoverNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            Truck {vehicle?.plateNumber || "TRK-01"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1">
                          Dispatched by <strong className="text-white">{pendingHandover.dispatchedBy}</strong> at {pendingHandover.dispatchedAt}. Verify physical crates on truck bed before departure.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAcceptHandover(pendingHandover.id)}
                        className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-lg shadow-blue-600/30 transition cursor-pointer flex items-center gap-2 active:scale-95"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Accept Truck Payload ({pendingHandover.totalCrates} Crates)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDisputeInput(!showDisputeInput)}
                        className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                      >
                        <AlertCircle className="w-4 h-4 text-amber-400" />
                        <span>Dispute</span>
                      </button>
                    </div>
                  </div>

                  {/* Line items breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {pendingHandover.items.map((it, idx) => (
                      <div key={idx} className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-white">{it.productName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{it.packagingType || "RGB"} • {it.totalUnits} Units</div>
                        </div>
                        <div className="text-sm font-black font-mono text-blue-400">{it.crates} Crates</div>
                      </div>
                    ))}
                  </div>

                  {showDisputeInput && (
                    <div className="bg-slate-950 border border-amber-500/30 rounded-2xl p-4 space-y-3">
                      <div className="text-xs font-bold text-amber-400">Report Truck Loading Discrepancy:</div>
                      <textarea
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        placeholder="e.g. Crate count mismatch on loading dock, damaged crate noticed during loading..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                        rows={2}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDisputeInput(false)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDisputeHandover(pendingHandover.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                        >
                          Submit Discrepancy Report
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <UnifiedOnPageSaleForm
                channel="VEHICLE"
                stockSourceTitle={`Truck ${vehicle?.plateNumber || "TRK-01"} Payload`}
                availableStock={balances.map((b) => ({
                  variantId: b.variantId,
                  productName: b.productName || "Beverage Product",
                  variantName: b.variantName || "",
                  packagingType: b.packagingType || "RGB",
                  unitsPerCrate: b.unitsPerCrate || 24,
                  quantityOnHand: b.quantityOnHand || 0,
                  availableQuantity: b.quantityOnHand || 0,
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
              userId={user?.id || driver?.userId || "driver_bekele"}
              driverName={user?.fullName || "Bekele Tadesse"}
              branchId={vehicle?.branchId || branch?.id || ""}
              branchName={currentBranchName}
              vehiclePlate={vehicle?.plateNumber}
              onShiftSubmitted={() => {
                toast.success("Shift closing handover successfully submitted to Cashier Tigist!");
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
                    <h3 className="text-sm font-black text-white">Today&apos;s Route Deliveries</h3>
                    <p className="text-[11px] text-slate-400">All customer invoices recorded on TRK-01 today</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-400 font-bold">
                  {driverSales.length} Deliveries
                </span>
              </div>

              {driverSales.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No sales recorded on this route yet. Use the On-Page Quick Sale tab above to record sales.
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
                        const bottleMatch = s.notes?.match(/\[BOTTLE:\s*([^\]]+)\]/);
                        const bInfo = bottleMatch ? bottleMatch[1] : null;

                        return (
                          <tr key={s.id} className="hover:bg-slate-800/30 transition">
                            <td className="py-3 pl-2 font-mono font-bold text-white">{s.saleNumber}</td>
                            <td className="py-3 font-medium text-slate-200">{s.customerName || "Customer"}</td>
                            <td className="py-3 text-[11px]">
                              {bInfo ? (
                                <span className="text-emerald-400 font-medium">{bInfo}</span>
                              ) : (
                                <span className="text-slate-500">1-to-1 Swapped</span>
                              )}
                            </td>
                            <td className="py-3 text-right font-mono font-bold text-white">
                              ETB {parseFloat(s.netAmount || s.totalAmount || "0").toFixed(2)}
                            </td>
                            <td className="py-3 text-right font-mono text-emerald-400 font-bold">
                              ETB {parseFloat(s.paidAmount || "0").toFixed(2)}
                            </td>
                            <td className="py-3 text-right font-mono text-amber-400 font-bold">
                              ETB {parseFloat(s.outstandingAmount || "0").toFixed(2)}
                            </td>
                            <td className="py-3 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                s.paymentStatus === "PAID"
                                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                  : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                              }`}>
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
                  <h3 className="text-sm font-black text-white">Truck Stock Payload (Physical Crate Count)</h3>
                  <p className="text-[11px] text-slate-400">Inventory on delivery truck available for immediate retail sale</p>
                </div>
              </div>
              <div className="text-xs font-mono text-purple-300 font-bold">
                {totalCrates} Crates • {totalUnits} Units
              </div>
            </div>

            {balances.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Truck payload is currently empty.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {balances.map((b) => (
                  <div
                    key={b.variantId}
                    className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between">
                      <strong className="text-white text-xs font-bold">{b.productName}</strong>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                        {b.packagingType || "RGB"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{b.variantName}</div>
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
