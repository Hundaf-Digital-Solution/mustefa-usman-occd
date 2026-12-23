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
  Building,
  Sunrise,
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

import { useBranches } from "@/lib/use-branches";
import { useToast } from "@/lib/toast-context";

export default function AdminFleetPage() {
  const { accessToken } = useAuth();
  const { branches, loading: loadingBranches } = useBranches();
  const { showToast } = useToast();

  // Active subtab: "vehicles" | "sessions" | "manifests"
  const [activeTab, setActiveTab] = useState<
    "vehicles" | "sessions" | "manifests"
  >("vehicles");

  // Selected branch
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    branches[0]?.id || "",
  );

  useEffect(() => {
    if (branches.length > 0) {
      const exists = branches.some((b) => b.id === selectedBranchId);
      if (!exists) {
        setSelectedBranchId(branches[0].id);
      }
    }
  }, [branches, selectedBranchId]);

  // Vehicles list
  const [vehicles, setVehicles] = useState<VehicleDto[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  // Refresh trigger
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Embedded on-page panels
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

  const [isStartSessionOpen, setIsStartSessionOpen] = useState(false);

  // Close all open forms helper
  const closeAllForms = () => {
    setIsRegisterOpen(false);
    setIsAssignOpen(false);
    setIsLoadingOpen(false);
    setIsReturnOpen(false);
    setIsStockOpen(false);
    setIsStartSessionOpen(false);
    setSelectedVehicleForAssign(null);
    setSelectedVehicleForStock(null);
    setTargetVehicleForAction(null);
  };

  // Fetch vehicles for selected branch
  useEffect(() => {
    const loadVehicles = async () => {
      if (!accessToken || !selectedBranchId) return;
      setLoadingVehicles(true);
      try {
        const res = await fetchApi<{ data: VehicleDto[] } | VehicleDto[]>(
          `/fleet/vehicles?branchId=${selectedBranchId}`,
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
  }, [accessToken, selectedBranchId, refreshKey]);

  const activeBranch = branches.find((b) => b.id === selectedBranchId);

  const topActions = (
    <div className="flex items-center gap-2 shrink-0">
      {/* Branch Switcher */}
      <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-1.5 shrink-0">
        <Building className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
        <select
          value={selectedBranchId}
          onChange={(e) => setSelectedBranchId(e.target.value)}
          disabled={loadingBranches}
          className="bg-transparent text-xs text-white font-medium outline-none cursor-pointer max-w-[170px] truncate"
        >
          {branches.map((b) => (
            <option key={b.id} value={b.id} className="bg-slate-900 text-white">
              {b.name} ({b.code})
            </option>
          ))}
        </select>
      </div>

      {/* Action Buttons */}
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
        <Plus className="w-3.5 h-3.5 text-cyan-400" />
        <span>Register Vehicle</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isLoadingOpen;
          closeAllForms();
          setIsLoadingOpen(next);
        }}
        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition flex items-center gap-1 shrink-0 whitespace-nowrap shadow-sm cursor-pointer"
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
        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-1 shrink-0 whitespace-nowrap shadow-sm cursor-pointer"
      >
        <CornerDownLeft className="w-3.5 h-3.5" />
        <span>Evening Return</span>
      </button>
    </div>
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Vehicle Fleet & Mobile Inventory"
        subtitle={`Depot delivery fleet, daily stock sessions, mid-day top-ups & evening returns • ${activeBranch ? activeBranch.name : "Regional Depot"}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {/* Embedded On-Page Forms */}
          {isStartSessionOpen && selectedBranchId && (
            <StartMorningSessionModal
              isOpen={isStartSessionOpen}
              inline={true}
              onClose={() => setIsStartSessionOpen(false)}
              branchId={selectedBranchId}
              token={accessToken}
              vehicles={vehicles}
              onSuccess={(session) => {
                setIsStartSessionOpen(false);
                triggerRefresh();
                showToast(
                  `Daily shift session ${session.sessionNumber} opened successfully.`,
                );
              }}
            />
          )}

          {isRegisterOpen && selectedBranchId && (
            <RegisterVehicleModal
              isOpen={isRegisterOpen}
              inline={true}
              onClose={() => setIsRegisterOpen(false)}
              branchId={selectedBranchId}
              token={accessToken}
              onSuccess={(newVehicle) => {
                setIsRegisterOpen(false);
                triggerRefresh();
                showToast(
                  `Vehicle ${newVehicle.code} (${newVehicle.plateNumber}) registered successfully.`,
                );
              }}
            />
          )}

          {isLoadingOpen && selectedBranchId && (
            <VehicleLoadingModal
              isOpen={isLoadingOpen}
              inline={true}
              onClose={() => {
                setIsLoadingOpen(false);
                setTargetVehicleForAction(null);
              }}
              branchId={selectedBranchId}
              token={accessToken}
              vehicles={vehicles}
              preselectedVehicleId={targetVehicleForAction?.id}
              onSuccess={(doc) => {
                setIsLoadingOpen(false);
                setTargetVehicleForAction(null);
                triggerRefresh();
                showToast(
                  `Loading Manifest ${doc.documentNumber} dispatched successfully.`,
                );
              }}
            />
          )}

          {isReturnOpen && selectedBranchId && (
            <VehicleReturnModal
              isOpen={isReturnOpen}
              inline={true}
              onClose={() => {
                setIsReturnOpen(false);
                setTargetVehicleForAction(null);
              }}
              branchId={selectedBranchId}
              token={accessToken}
              vehicles={vehicles}
              preselectedVehicleId={targetVehicleForAction?.id}
              onSuccess={(doc) => {
                setIsReturnOpen(false);
                setTargetVehicleForAction(null);
                triggerRefresh();
                showToast(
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
              branchId={selectedBranchId}
              token={accessToken}
              onSuccess={() => {
                setIsAssignOpen(false);
                setSelectedVehicleForAssign(null);
                triggerRefresh();
                showToast("Driver assignment updated successfully.");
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
                  ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Fleet Vehicles ({vehicles.length})</span>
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
                  ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/30"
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
                branchId={selectedBranchId}
                token={accessToken}
                refreshKey={refreshKey}
                onActionComplete={triggerRefresh}
              />

              {/* Comprehensive Daily Sessions Table */}
              <DailyStockSessionsTable
                branchId={selectedBranchId}
                token={accessToken}
                refreshKey={refreshKey}
                onRefreshNeeded={triggerRefresh}
              />
            </div>
          ) : (
            <LoadingManifestTable
              branchId={selectedBranchId}
              token={accessToken}
              refreshKey={refreshKey}
            />
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
