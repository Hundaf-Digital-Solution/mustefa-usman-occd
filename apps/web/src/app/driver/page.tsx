"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Truck,
  LogOut,
  Navigation,
  User,
  Boxes,
  RefreshCw,
  AlertCircle,
  CreditCard,
  Building,
  CheckCircle2,
  Receipt,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type DriverDto,
  type VehicleDto,
  type VehicleBalanceDto,
  type SaleDto,
} from "@occd/contracts";
import { DriverSaleModal } from "@/components/sales/DriverSaleModal";
import { ReceiptModal } from "@/components/sales/ReceiptModal";

interface MyVehicleResponse {
  driver: DriverDto;
  vehicle: VehicleDto | null;
  balances: VehicleBalanceDto[];
}

export default function DriverDashboardPage() {
  const { user, branch, logout, accessToken } = useAuth();

  const [data, setData] = useState<MyVehicleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sales modals state
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [receiptSale, setReceiptSale] = useState<SaleDto | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  const loadDriverVehicle = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<MyVehicleResponse>("/fleet/my-vehicle", {}, accessToken);
      setData(res);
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

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.DRIVER]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Header */}
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white font-bold">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[11px] text-emerald-400 font-bold uppercase tracking-wider">
                Mobile Fleet Sales Touch Portal
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">
                Driver ({branch?.name || "Depot"})
              </span>
            </div>

            <button
              onClick={() => logout()}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-red-600 hover:text-white text-slate-300 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-5xl mx-auto w-full space-y-6">
          {/* Driver & Route Header */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-semibold">
                <Navigation className="w-3.5 h-3.5" /> Active Route Session
              </div>
              <h1 className="text-xl sm:text-2xl font-black">{user?.fullName}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-slate-500" /> License:{" "}
                  {driver?.licenseNumber || "N/A"}
                </span>
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-500" /> Depot:{" "}
                  {branch?.name || "Regional Warehouse"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={loadDriverVehicle}
                disabled={loading}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>

              <button
                onClick={() => setIsSaleModalOpen(true)}
                disabled={loading || !vehicle || balances.length === 0}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white shadow-lg transition flex items-center gap-1.5"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>New Route Sale</span>
              </button>
            </div>
          </div>

          {toastMessage && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-3 text-xs text-emerald-400 shadow-lg animate-in fade-in slide-in-from-top-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-3 text-xs text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Assigned Vehicle Card */}
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400">
              Loading assigned vehicle and mobile stock...
            </div>
          ) : !vehicle ? (
            <div className="p-8 bg-slate-800/30 border border-slate-700/40 rounded-3xl text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-amber-400 mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="text-base font-bold text-white">No Vehicle Assigned</div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                You do not currently have a delivery truck assigned to your driver profile. Please contact your Branch Warehouse Administrator to be assigned a vehicle.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Vehicle Specs & Capacity Progress */}
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
                      <Truck className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-lg font-black text-white">{vehicle.code}</div>
                      <div className="text-xs text-slate-400 font-mono tracking-wider">
                        Plate: {vehicle.plateNumber} {vehicle.model ? `• ${vehicle.model}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-400 font-medium">Loaded Truck Payload</div>
                    <div className="text-xl font-black text-emerald-400">
                      {totalCrates} / {vehicle.capacityCrates} Crates
                    </div>
                  </div>
                </div>

                <div className="w-full h-2.5 bg-slate-700/50 rounded-full overflow-hidden">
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
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Boxes className="w-4 h-4 text-emerald-400" />
                    <span>Mobile Stock on Truck ({balances.length} Products)</span>
                  </div>
                  <span className="text-xs text-slate-400 font-medium">
                    Total: {totalUnits} bottles/cans
                  </span>
                </div>

                {balances.length === 0 ? (
                  <div className="p-8 bg-slate-800/30 border border-slate-700/40 rounded-3xl text-center space-y-2">
                    <div className="text-sm font-bold text-slate-300">Truck is Currently Empty</div>
                    <p className="text-xs text-slate-500">
                      No stock is loaded on your vehicle. Once warehouse dispatch confirms a loading manifest, your stock will appear here in real time.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {balances.map((b) => (
                      <div
                        key={b.variantId}
                        className="bg-slate-800/50 border border-slate-700/60 hover:border-emerald-500/50 rounded-2xl p-4 transition space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="font-bold text-white text-sm">{b.productName}</div>
                            <div className="text-xs text-slate-400">{b.variantName}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold">
                            {b.packagingType || "RGB"}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-slate-700/50 flex items-center justify-between">
                          <span className="text-xs text-slate-400">Available:</span>
                          <span className="text-sm font-black text-emerald-400">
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
              showToast(`Sale '${sale.saleNumber}' confirmed! Receipt generated.`);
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
        </main>
      </div>
    </ProtectedRoute>
  );
}
