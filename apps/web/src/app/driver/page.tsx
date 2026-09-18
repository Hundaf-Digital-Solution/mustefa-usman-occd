"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES, STOCK_SESSION_STATUS, STOCK_ALLOCATION_STATUS } from "@occd/config";
import { AppShell } from "@/components/layout/AppShell";
import { CustomerModal } from "@/components/sales/CustomerModal";
import {
  Truck,
  Navigation,
  Boxes,
  RefreshCw,
  AlertCircle,
  CreditCard,
  Building,
  Receipt,
  Zap,
  CheckSquare,
  Sunrise,
  FileCheck,
  Plus,
} from "lucide-react";
import { useToast } from "@/lib/toast-context";
import { fetchApi } from "@/lib/api-client";
import {
  type DriverDto,
  type VehicleDto,
  type VehicleBalanceDto,
  type SaleDto,
  type DailyStockSessionDto,
  type StockAllocationRequestDto,
} from "@occd/contracts";
import { DriverSaleModal } from "@/components/sales/DriverSaleModal";
import { ReceiptModal } from "@/components/sales/ReceiptModal";
import { StartMorningSessionModal } from "@/components/fleet/StartMorningSessionModal";
import { MidDayTopUpModal } from "@/components/fleet/MidDayTopUpModal";
import { CloseSessionModal } from "@/components/fleet/CloseSessionModal";
import { DailyStockSessionDetailModal } from "@/components/fleet/DailyStockSessionDetailModal";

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

  // Active Session State
  const [activeSession, setActiveSession] = useState<DailyStockSessionDto | null>(null);
  const [allocations, setAllocations] = useState<StockAllocationRequestDto[]>([]);

  // Modals state
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [receiptSale, setReceiptSale] = useState<SaleDto | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

  // Session Modals
  const [isStartSessionOpen, setIsStartSessionOpen] = useState(false);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [isCloseSessionOpen, setIsCloseSessionOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const loadDriverVehicle = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<MyVehicleResponse>("/fleet/my-vehicle", {}, accessToken);
      setData(res);

      // Load active session for vehicle/driver if assigned
      if (res.vehicle?.id || res.driver?.id) {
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

            // Load top-up allocations for this active session
            try {
              const allocsRes = await fetchApi<
                { data: StockAllocationRequestDto[] } | StockAllocationRequestDto[]
              >(`/fleet/allocations?sessionId=${sessionList[0].id}`, {}, accessToken);
              const allocList = Array.isArray(allocsRes) ? allocsRes : allocsRes.data || [];
              setAllocations(allocList);
            } catch (err) {
              console.error("Failed to load allocations:", err);
            }
          } else {
            setActiveSession(null);
            setAllocations([]);
          }
        } catch (err) {
          console.error("Failed to load active session:", err);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load assigned vehicle & stock";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadDriverVehicle();
  }, [loadDriverVehicle]);

  const vehicle = data?.vehicle;
  const balances = data?.balances || [];
  const driver = data?.driver;

  const totalCrates = balances.reduce((sum, b) => sum + (b.crates || 0), 0);
  const totalUnits = balances.reduce((sum, b) => sum + (b.quantityOnHand || 0), 0);

  const currentBranchName = vehicle?.branchName || branch?.name || "Bale Robe Regional Depot";

  // Pending top-up alerts
  const pendingAllocations = allocations.filter(
    (a) =>
      a.status === STOCK_ALLOCATION_STATUS.REQUESTED ||
      a.status === STOCK_ALLOCATION_STATUS.APPROVED
  );

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.DRIVER,
        SYSTEM_ROLES.SUPER_ADMIN,
        SYSTEM_ROLES.BRANCH_ADMIN,
      ]}
    >
      <AppShell
        title="Mobile Route Fleet Portal"
        subtitle={`Driver delivery staging & route sales • ${currentBranchName}`}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDriverVehicle}
              disabled={loading}
              title="Refresh Vehicle Data"
              className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 border border-slate-700 hover:border-slate-600 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => setIsCustomerModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition shadow cursor-pointer active:scale-95"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>+ Customer</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSaleModalOpen(true)}
              disabled={loading || !vehicle || balances.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black shadow-lg shadow-emerald-900/30 transition cursor-pointer active:scale-95"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>New Route Sale</span>
            </button>
          </div>
        }
      >
        <div className="w-full space-y-6">
          {/* Driver & Route Header */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm dark:shadow-none">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                <Navigation className="w-3.5 h-3.5" /> Active Route Session
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">{user?.fullName}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" /> License:{" "}
                  {driver?.licenseNumber || "N/A"}
                </span>
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" /> Depot:{" "}
                  <strong className="text-slate-800 dark:text-slate-200">{currentBranchName}</strong>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={loadDriverVehicle}
                disabled={loading}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>

              <button
                onClick={() => setIsSaleModalOpen(true)}
                disabled={loading || !vehicle || balances.length === 0}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white shadow-lg transition flex items-center gap-1.5 cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>New Route Sale</span>
              </button>
            </div>
          </div>

          {/* Pending Top-Up Alert Banner */}
          {pendingAllocations.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-300">
                <Zap className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  <strong>Top-Up Update:</strong> Request{" "}
                  <span className="font-mono font-bold">{pendingAllocations[0].requestNumber}</span> (
                  {pendingAllocations[0].totalCrates} crates) is currently{" "}
                  <span className="uppercase font-bold">{pendingAllocations[0].status}</span>.
                </span>
              </div>
              <button
                onClick={loadDriverVehicle}
                className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer shrink-0"
              >
                Check Status
              </button>
            </div>
          )}

          {/* Active Shift Session Banner OR Open Session Prompt */}
          {activeSession ? (
            <div className="bg-gradient-to-r from-amber-500/10 via-emerald-500/5 to-transparent border border-amber-300/40 dark:border-amber-700/40 rounded-3xl p-6 shadow-sm dark:shadow-none space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-md shadow-amber-500/20">
                    <Sunrise className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Active Daily Stock Session
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400 text-[10px] font-bold">
                        OPEN
                      </span>
                    </div>
                    <div className="text-base font-black font-mono text-slate-900 dark:text-white">
                      {activeSession.sessionNumber}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => setIsTopUpOpen(true)}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Top-Up</span>
                  </button>

                  <button
                    onClick={() => setIsCloseSessionOpen(true)}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold transition cursor-pointer"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>Close Shift</span>
                  </button>

                  <button
                    onClick={() => setIsDetailOpen(true)}
                    title="View reconciliation manifest"
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <FileCheck className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Live Session Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-amber-200/50 dark:border-slate-800 text-xs">
                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">Morning Loaded</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeSession.totalMorningLoadedCrates} <span className="text-[11px] font-normal text-slate-500">crates</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">Mid-Day Top-Ups</div>
                  <div className="text-sm font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                    +{activeSession.totalTopUpCrates} <span className="text-[11px] font-normal text-slate-500">crates</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">Route Sales</div>
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    -{activeSession.totalSoldCrates} <span className="text-[11px] font-normal text-slate-500">crates</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">On-Board Truck Stock</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {totalCrates} <span className="text-[11px] font-normal text-slate-500">crates</span>
                  </div>
                </div>
              </div>
            </div>
          ) : vehicle && driver ? (
            <div className="p-6 rounded-3xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-bold text-sm">
                  <Sunrise className="w-4 h-4" />
                  <span>No Active Shift Session Open</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Start your morning shift to record loaded crates and track route sales with 100% precision.
                </p>
              </div>
              <button
                onClick={() => setIsStartSessionOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition cursor-pointer"
              >
                <Sunrise className="w-4 h-4" />
                Start Morning Shift
              </button>
            </div>
          ) : null}

          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-2xl flex items-start gap-3 text-xs text-red-700 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Assigned Vehicle Card */}
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading assigned vehicle and mobile stock...
            </div>
          ) : !vehicle ? (
            <div className="p-8 bg-white dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/40 rounded-3xl text-center space-y-3 shadow-sm dark:shadow-none">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-slate-800 flex items-center justify-center text-amber-600 dark:text-amber-400 mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="text-base font-bold text-slate-900 dark:text-white">No Vehicle Assigned</div>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                You do not currently have a delivery truck assigned to your driver profile. Please contact your Branch Warehouse Administrator to be assigned a vehicle.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Vehicle Specs & Capacity Progress */}
              <div className="bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-3xl p-6 space-y-4 shadow-sm dark:shadow-none">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                      <Truck className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-lg font-black text-slate-900 dark:text-white">{vehicle.code}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tracking-wider">
                        Plate: {vehicle.plateNumber} {vehicle.model ? `• ${vehicle.model}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Loaded Truck Payload</div>
                    <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                      {totalCrates} / {vehicle.capacityCrates} Crates
                    </div>
                  </div>
                </div>

                <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-700/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (totalCrates / (vehicle.capacityCrates || 1)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Mobile Inventory Stock List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Boxes className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Mobile Stock on Truck ({balances.length} Products)</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Total: {totalUnits} bottles/cans
                  </span>
                </div>

                {balances.length === 0 ? (
                  <div className="p-8 bg-white dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700/40 rounded-3xl text-center space-y-2 shadow-sm dark:shadow-none">
                    <div className="text-sm font-bold text-slate-700 dark:text-slate-300">Truck is Currently Empty</div>
                    <p className="text-xs text-slate-500">
                      No stock is loaded on your vehicle. Once warehouse dispatch confirms a loading manifest, your stock will appear here in real time.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {balances.map((b) => (
                      <div
                        key={b.variantId}
                        className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 hover:border-emerald-500/50 rounded-2xl p-4 transition space-y-3 shadow-sm dark:shadow-none"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white text-sm">{b.productName}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{b.variantName}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                            {b.packagingType || "RGB"}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-700/50 flex items-center justify-between">
                          <span className="text-xs text-slate-500 dark:text-slate-400">Available:</span>
                          <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                            {b.displayQuantity}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Touch-First Mobile Route Sales Modal */}
          <DriverSaleModal
            vehicleBalances={balances}
            isOpen={isSaleModalOpen}
            onClose={() => setIsSaleModalOpen(false)}
            accessToken={accessToken}
            branchId={branch?.id || user?.branchId || undefined}
            onSuccess={(sale) => {
              toast.success(`Sale '${sale.saleNumber}' confirmed! Receipt generated.`);
              loadDriverVehicle();
              setReceiptSale(sale);
              setIsReceiptModalOpen(true);
            }}
          />

          {/* Printable Receipt Modal */}
          <ReceiptModal
            sale={receiptSale}
            isOpen={isReceiptModalOpen}
            onClose={() => setIsReceiptModalOpen(false)}
          />

          {/* Start Morning Session Modal */}
          {vehicle && driver && (
            <StartMorningSessionModal
              isOpen={isStartSessionOpen}
              onClose={() => setIsStartSessionOpen(false)}
              branchId={vehicle.branchId}
              token={accessToken}
              vehicles={[vehicle]}
              preselectedVehicleId={vehicle.id}
              preselectedDriverId={driver.id}
              onSuccess={(session) => {
                toast.success(`Morning shift opened: ${session.sessionNumber}`);
                setActiveSession(session);
                loadDriverVehicle();
              }}
            />
          )}

          {/* Mid-Day Top-Up Modal */}
          {activeSession && vehicle && (
            <MidDayTopUpModal
              isOpen={isTopUpOpen}
              onClose={() => setIsTopUpOpen(false)}
              sessionId={activeSession.id}
              sessionNumber={activeSession.sessionNumber}
              branchId={vehicle.branchId}
              token={accessToken}
              onSuccess={(alloc) => {
                toast.success(`Top-up request ${alloc.requestNumber} sent to warehouse!`);
                loadDriverVehicle();
              }}
            />
          )}

          {/* Close Shift Modal */}
          {activeSession && (
            <CloseSessionModal
              isOpen={isCloseSessionOpen}
              onClose={() => setIsCloseSessionOpen(false)}
              session={activeSession}
              token={accessToken}
              onSuccess={(closed) => {
                toast.success(`Shift session ${closed.sessionNumber} closed and reconciled!`);
                setActiveSession(null);
                loadDriverVehicle();
              }}
            />
          )}

          {/* Session Detail Modal */}
          {activeSession && isDetailOpen && (
            <DailyStockSessionDetailModal
              isOpen={isDetailOpen}
              onClose={() => setIsDetailOpen(false)}
              sessionId={activeSession.id}
              token={accessToken}
            />
          )}
          {/* Customer Registration Modal */}
          {isCustomerModalOpen && (
            <CustomerModal
              isOpen={isCustomerModalOpen}
              inline={false}
              onClose={() => setIsCustomerModalOpen(false)}
              branchId={vehicle?.branchId || branch?.id}
              accessToken={accessToken}
              onSuccess={(c) => {
                setIsCustomerModalOpen(false);
                toast.success(`Customer '${c.name}' registered for route!`);
              }}
            />
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
