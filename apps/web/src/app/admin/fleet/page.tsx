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
  CheckCircle2,
  FileText,
  Building,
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

interface BranchOption {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export default function AdminFleetPage() {
  const { accessToken } = useAuth();

  // Active subtab: "vehicles" | "manifests"
  const [activeTab, setActiveTab] = useState<"vehicles" | "manifests">("vehicles");

  // Branches
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [loadingBranches, setLoadingBranches] = useState(true);

  // Vehicles list
  const [vehicles, setVehicles] = useState<VehicleDto[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  // Refresh trigger
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Embedded on-page panels
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedVehicleForAssign, setSelectedVehicleForAssign] = useState<VehicleDto | null>(null);

  const [isLoadingOpen, setIsLoadingOpen] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [targetVehicleForAction, setTargetVehicleForAction] = useState<VehicleDto | null>(null);

  const [isStockOpen, setIsStockOpen] = useState(false);
  const [selectedVehicleForStock, setSelectedVehicleForStock] = useState<VehicleDto | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Close all open forms helper
  const closeAllForms = () => {
    setIsRegisterOpen(false);
    setIsAssignOpen(false);
    setIsLoadingOpen(false);
    setIsReturnOpen(false);
    setIsStockOpen(false);
    setSelectedVehicleForAssign(null);
    setSelectedVehicleForStock(null);
    setTargetVehicleForAction(null);
  };

  // Fetch branches
  useEffect(() => {
    const loadBranches = async () => {
      if (!accessToken) return;
      setLoadingBranches(true);
      try {
        let branchList: BranchOption[] = [];
        try {
          branchList = await fetchApi<BranchOption[]>("/branches", {}, accessToken);
        } catch {
          branchList = await fetchApi<BranchOption[]>("/inventory/branches", {}, accessToken);
        }
        const activeOnly = (branchList || []).filter((b) => b.isActive);
        setBranches(activeOnly);
        if (activeOnly.length > 0 && !selectedBranchId) {
          setSelectedBranchId(activeOnly[0].id);
        }
      } catch {
        const fallback = [
          { id: "c97926b1-975a-4093-99df-51d5b335e300", name: "Bale Robe Branch", code: "BALE_ROBE", isActive: true },
          { id: "5761469b-0be4-497e-ab02-5ecf83a61c32", name: "Ginir Branch", code: "GINIR", isActive: true },
        ];
        setBranches(fallback);
        if (!selectedBranchId) setSelectedBranchId(fallback[0].id);
      } finally {
        setLoadingBranches(false);
      }
    };

    loadBranches();
  }, [accessToken, selectedBranchId]);

  // Fetch vehicles for selected branch
  useEffect(() => {
    const loadVehicles = async () => {
      if (!accessToken || !selectedBranchId) return;
      setLoadingVehicles(true);
      try {
        const res = await fetchApi<{ data: VehicleDto[] } | VehicleDto[]>(
          `/fleet/vehicles?branchId=${selectedBranchId}`,
          {},
          accessToken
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
    <div className="flex flex-wrap items-center gap-3">
      {/* Branch Switcher */}
      <div className="flex items-center gap-2 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5">
        <Building className="w-3.5 h-3.5 text-cyan-400" />
        <select
          value={selectedBranchId}
          onChange={(e) => setSelectedBranchId(e.target.value)}
          disabled={loadingBranches}
          className="bg-transparent text-xs text-white font-medium outline-none cursor-pointer"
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
          const next = !isRegisterOpen;
          closeAllForms();
          setIsRegisterOpen(next);
        }}
        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 transition flex items-center gap-1.5"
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
        className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition flex items-center gap-1.5 shadow-lg shadow-cyan-500/20"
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
        className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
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
        subtitle={`Depot delivery fleet, loading manifests, driver assignments & evening returns • ${activeBranch ? activeBranch.name : "Regional Depot"}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {/* Toast Notification */}
          {toastMessage && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-2xl text-xs flex items-center gap-3 animate-in slide-in-from-top-2 duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span className="font-semibold">{toastMessage}</span>
            </div>
          )}

          {/* Embedded On-Page Forms */}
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
                showToast(`Vehicle ${newVehicle.code} (${newVehicle.plateNumber}) registered successfully.`);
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
                showToast(`Loading Manifest ${doc.documentNumber} dispatched successfully.`);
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
                showToast(`Return Reconciliation ${doc.documentNumber} recorded successfully.`);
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
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                activeTab === "vehicles"
                  ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Fleet Vehicles ({vehicles.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("manifests")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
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
