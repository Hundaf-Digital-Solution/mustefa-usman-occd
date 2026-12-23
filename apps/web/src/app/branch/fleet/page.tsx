"use client";

import React, { useState, useEffect } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Truck,
  Plus,
  PackagePlus,
  CornerDownLeft,
  FileText,
  Sunrise,
  RefreshCw,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type VehicleDto } from "@occd/contracts";
import { VehicleTable } from "@/components/fleet/VehicleTable";
import { RegisterVehicleModal } from "@/components/fleet/RegisterVehicleModal";
import { AssignDriverModal } from "@/components/fleet/AssignDriverModal";
import { VehicleLoadingModal } from "@/components/fleet/VehicleLoadingModal";
import { VehicleReturnModal } from "@/components/fleet/VehicleReturnModal";
import { VehicleStockModal } from "@/components/fleet/VehicleStockModal";
import { LoadingManifestTable } from "@/components/fleet/LoadingManifestTable";
import { StartMorningSessionModal } from "@/components/fleet/StartMorningSessionModal";
import { PendingTopUpsQueue } from "@/components/fleet/PendingTopUpsQueue";
import { DailyStockSessionsTable } from "@/components/fleet/DailyStockSessionsTable";
import { useToast } from "@/lib/toast-context";

export default function BranchFleetPage() {
  const { user, branch, accessToken } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<
    "vehicles" | "sessions" | "manifests"
  >("vehicles");
  const branchId = user?.branchId || branch?.id || "";
  const branchName = branch?.name || "Bale Robe Regional Depot";

  // Vehicles list
  const [vehicles, setVehicles] = useState<VehicleDto[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  // Refresh trigger
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Embedded on-page panels
  const [isStartSessionOpen, setIsStartSessionOpen] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedVehicleForAssign, setSelectedVehicleForAssign] =
    useState<VehicleDto | null>(null);

  const [isLoadingOpen, setIsLoadingOpen] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [targetVehicleForAction, setTargetVehicleForAction] =
    useState<VehicleDto | null>(null);

  const [isStockOpen, setIsStockOpen] = useState(false);
  const [selectedVehicleForStock, setSelectedVehicleForStock] =
    useState<VehicleDto | null>(null);

  const closeAllForms = () => {
    setIsStartSessionOpen(false);
    setIsRegisterOpen(false);
    setIsAssignOpen(false);
    setIsLoadingOpen(false);
    setIsReturnOpen(false);
    setIsStockOpen(false);
    setSelectedVehicleForAssign(null);
    setSelectedVehicleForStock(null);
    setTargetVehicleForAction(null);
  };

  // Fetch vehicles for branch
  useEffect(() => {
    const loadVehicles = async () => {
      if (!accessToken || !branchId) return;
      setLoadingVehicles(true);
      try {
        const res = await fetchApi<{ data: VehicleDto[] } | VehicleDto[]>(
          `/fleet/vehicles?branchId=${branchId}`,
          {},
          accessToken,
        );
        const list = Array.isArray(res) ? res : res.data || [];
        setVehicles(list);
      } catch (err: unknown) {
        console.error("Failed to load vehicles:", err);
      } finally {
        setLoadingVehicles(false);
      }
    };

    loadVehicles();
  }, [accessToken, branchId, refreshKey]);

  const topActions = (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={() => triggerRefresh()}
        title="Refresh Fleet Data"
        className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700 transition cursor-pointer"
      >
        <RefreshCw
          className={`w-3.5 h-3.5 ${loadingVehicles ? "animate-spin text-cyan-400" : ""}`}
        />
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isStartSessionOpen;
          closeAllForms();
          setIsStartSessionOpen(next);
        }}
        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white transition flex items-center gap-1 shrink-0 whitespace-nowrap shadow-sm cursor-pointer"
      >
        <Sunrise className="w-3.5 h-3.5" />
        <span>Open Morning Shift</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isRegisterOpen;
          closeAllForms();
          setIsRegisterOpen(next);
        }}
        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 transition flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5 text-blue-400" />
        <span>Register Vehicle</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isLoadingOpen;
          closeAllForms();
          setIsLoadingOpen(next);
        }}
        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition flex items-center gap-1 shrink-0 whitespace-nowrap shadow-sm"
      >
        <PackagePlus className="w-3.5 h-3.5" />
        <span>Dispatch Load</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isReturnOpen;
          closeAllForms();
          setIsReturnOpen(next);
        }}
        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-1 shrink-0 whitespace-nowrap shadow-sm"
      >
        <CornerDownLeft className="w-3.5 h-3.5" />
        <span>Evening Return</span>
      </button>
    </div>
  );

  return (
    <ProtectedRoute
      allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN, SYSTEM_ROLES.BRANCH_ADMIN]}
    >
      <AppShell
        title="Branch Vehicle Fleet & Loading"
        subtitle={`Depot delivery fleet, loading manifests, driver assignments & evening returns • ${branchName}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {/* Embedded On-Page Forms */}
          {isStartSessionOpen && branchId && (
            <StartMorningSessionModal
              isOpen={isStartSessionOpen}
              inline={true}
              onClose={() => setIsStartSessionOpen(false)}
              branchId={branchId}
              token={accessToken}
              vehicles={vehicles}
              onSuccess={(sess) => {
                setIsStartSessionOpen(false);
                setActiveTab("sessions");
                triggerRefresh();
                toast.success(
                  `Morning session ${sess.sessionNumber} opened successfully.`,
                );
              }}
            />
          )}

          {isRegisterOpen && branchId && (
            <RegisterVehicleModal
              isOpen={isRegisterOpen}
              inline={true}
              onClose={() => setIsRegisterOpen(false)}
              branchId={branchId}
              token={accessToken}
              onSuccess={(newVehicle) => {
                setIsRegisterOpen(false);
                triggerRefresh();
                toast.success(
                  `Vehicle ${newVehicle.code} (${newVehicle.plateNumber}) registered successfully.`,
                );
              }}
            />
          )}

          {isLoadingOpen && branchId && (
            <VehicleLoadingModal
              isOpen={isLoadingOpen}
              inline={true}
              onClose={() => {
                setIsLoadingOpen(false);
                setTargetVehicleForAction(null);
              }}
              branchId={branchId}
              token={accessToken}
              vehicles={vehicles}
              preselectedVehicleId={targetVehicleForAction?.id}
              onSuccess={(doc) => {
                setIsLoadingOpen(false);
                setTargetVehicleForAction(null);
                triggerRefresh();
                toast.success(
                  `Loading Manifest ${doc.documentNumber} dispatched successfully.`,
                );
              }}
            />
          )}

          {isReturnOpen && branchId && (
            <VehicleReturnModal
              isOpen={isReturnOpen}
              inline={true}
              onClose={() => {
                setIsReturnOpen(false);
                setTargetVehicleForAction(null);
              }}
              branchId={branchId}
              token={accessToken}
              vehicles={vehicles}
              preselectedVehicleId={targetVehicleForAction?.id}
              onSuccess={(doc) => {
                setIsReturnOpen(false);
                setTargetVehicleForAction(null);
                triggerRefresh();
                toast.success(
                  `Return Reconciliation ${doc.documentNumber} recorded successfully.`,
                );
              }}
            />
          )}

          {isAssignOpen && selectedVehicleForAssign && (
            <AssignDriverModal
              isOpen={isAssignOpen}
              inline={true}
              onClose={() => {
                setIsAssignOpen(false);
                setSelectedVehicleForAssign(null);
              }}
              vehicle={selectedVehicleForAssign}
              branchId={branchId || selectedVehicleForAssign.branchId}
              token={accessToken}
              onSuccess={() => {
                setIsAssignOpen(false);
                setSelectedVehicleForAssign(null);
                triggerRefresh();
                toast.success("Driver assignment updated successfully.");
              }}
            />
          )}

          {isStockOpen && selectedVehicleForStock && (
            <VehicleStockModal
              isOpen={isStockOpen}
              inline={true}
              onClose={() => {
                setIsStockOpen(false);
                setSelectedVehicleForStock(null);
              }}
              vehicle={selectedVehicleForStock}
              token={accessToken}
              onLoadClick={() => {
                const veh = selectedVehicleForStock;
                closeAllForms();
                setTargetVehicleForAction(veh);
                setIsLoadingOpen(true);
              }}
              onReturnClick={() => {
                const veh = selectedVehicleForStock;
                closeAllForms();
                setTargetVehicleForAction(veh);
                setIsReturnOpen(true);
              }}
            />
          )}

          {/* Navigation Subtabs */}
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
            <button
              onClick={() => setActiveTab("vehicles")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeTab === "vehicles"
                  ? "bg-blue-500/10 text-blue-400 border border-blue-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Depot Fleet ({vehicles.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("sessions")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeTab === "sessions"
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <Sunrise className="w-4 h-4" />
              <span>Daily Sessions & Top-Ups</span>
            </button>

            <button
              onClick={() => setActiveTab("manifests")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeTab === "manifests"
                  ? "bg-blue-500/10 text-blue-400 border border-blue-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Dispatch & Return Manifests</span>
            </button>
          </div>

          {/* Tab Views */}
          {activeTab === "vehicles" ? (
            <VehicleTable
              vehicles={vehicles}
              loading={loadingVehicles}
              onAssignDriver={(vehicle) => {
                closeAllForms();
                setSelectedVehicleForAssign(vehicle);
                setIsAssignOpen(true);
              }}
              onViewStock={(vehicle) => {
                closeAllForms();
                setSelectedVehicleForStock(vehicle);
                setIsStockOpen(true);
              }}
              onLoadVehicle={(vehicle) => {
                closeAllForms();
                setTargetVehicleForAction(vehicle);
                setIsLoadingOpen(true);
              }}
              onReturnVehicle={(vehicle) => {
                closeAllForms();
                setTargetVehicleForAction(vehicle);
                setIsReturnOpen(true);
              }}
            />
          ) : activeTab === "sessions" ? (
            <div className="space-y-6">
              {/* High-visibility Pending Top-Up Queue for Depot Managers */}
              <PendingTopUpsQueue
                branchId={branchId}
                token={accessToken}
                refreshKey={refreshKey}
                onActionComplete={triggerRefresh}
              />

              {/* Comprehensive Daily Sessions Table */}
              <DailyStockSessionsTable
                branchId={branchId}
                token={accessToken}
                refreshKey={refreshKey}
                onRefreshNeeded={triggerRefresh}
              />
            </div>
          ) : (
            <LoadingManifestTable
              branchId={branchId}
              token={accessToken}
              refreshKey={refreshKey}
            />
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
