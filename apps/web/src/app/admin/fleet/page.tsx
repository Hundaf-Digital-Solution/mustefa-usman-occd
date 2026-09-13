"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Truck,
  Building,
  User,
  LogOut,
  ArrowLeft,
  Plus,
  PackagePlus,
  CornerDownLeft,
  CheckCircle2,
  FileText,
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
  const { user, logout, accessToken } = useAuth();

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

  // Modals state
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedVehicleForAssign, setSelectedVehicleForAssign] = useState<VehicleDto | null>(null);

  const [isLoadingModalOpen, setIsLoadingModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [targetVehicleForAction, setTargetVehicleForAction] = useState<VehicleDto | null>(null);

  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [selectedVehicleForStock, setSelectedVehicleForStock] = useState<VehicleDto | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Fetch branches
  useEffect(() => {
    const loadBranches = async () => {
      if (!accessToken) return;
      setLoadingBranches(true);
      try {
        const branchList = await fetchApi<BranchOption[]>(
          "/inventory/branches",
          {},
          accessToken
        );
        const activeOnly = (branchList || []).filter((b) => b.isActive);
        setBranches(activeOnly);
        if (activeOnly.length > 0 && !selectedBranchId) {
          setSelectedBranchId(activeOnly[0].id);
        }
      } catch {
        // Ignored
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

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Header */}
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Back to Admin Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="w-9 h-9 rounded-xl bg-cyan-600 flex items-center justify-center text-white font-bold">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[11px] text-cyan-400 font-bold uppercase tracking-wider">
                Vehicle Fleet & Mobile Inventory Loading
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-bold">
                {user?.role}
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

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-5">
            <div className="bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold border border-emerald-400/40">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 p-6 sm:p-10 max-w-7xl mx-auto w-full space-y-6">
          {/* Top Bar: Depot Selector & Action Buttons */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-800/40 border border-slate-700/60 rounded-3xl p-6">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-400">
                <Building className="w-3.5 h-3.5" />
                <span>Regional Depot Fleet Hub</span>
              </div>
              <h1 className="text-xl font-black text-white">
                {activeBranch ? `${activeBranch.name} (${activeBranch.code})` : "Select Depot Branch"}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Branch Switcher */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-semibold">Depot:</span>
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  disabled={loadingBranches}
                  className="bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded-xl px-3.5 py-2 text-xs text-white font-medium outline-none transition"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Action Buttons */}
              <button
                onClick={() => setIsRegisterModalOpen(true)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 transition flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-cyan-400" />
                <span>Register Vehicle</span>
              </button>

              <button
                onClick={() => {
                  setTargetVehicleForAction(null);
                  setIsLoadingModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition flex items-center gap-1.5 shadow-lg shadow-cyan-500/20"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>Dispatch Load</span>
              </button>

              <button
                onClick={() => {
                  setTargetVehicleForAction(null);
                  setIsReturnModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
                <span>Evening Return</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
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
                setSelectedVehicleForAssign(vehicle);
                setIsAssignModalOpen(true);
              }}
              onViewStock={(vehicle) => {
                setSelectedVehicleForStock(vehicle);
                setIsStockModalOpen(true);
              }}
              onLoadVehicle={(vehicle) => {
                setTargetVehicleForAction(vehicle);
                setIsLoadingModalOpen(true);
              }}
              onReturnVehicle={(vehicle) => {
                setTargetVehicleForAction(vehicle);
                setIsReturnModalOpen(true);
              }}
            />
          ) : (
            <LoadingManifestTable
              branchId={selectedBranchId}
              token={accessToken}
              refreshKey={refreshKey}
            />
          )}
        </main>

        {/* Modals */}
        <RegisterVehicleModal
          isOpen={isRegisterModalOpen}
          onClose={() => setIsRegisterModalOpen(false)}
          branchId={selectedBranchId}
          token={accessToken}
          onSuccess={(newVehicle) => {
            triggerRefresh();
            showToast(`Vehicle ${newVehicle.code} (${newVehicle.plateNumber}) registered successfully.`);
          }}
        />

        <AssignDriverModal
          isOpen={isAssignModalOpen}
          onClose={() => {
            setIsAssignModalOpen(false);
            setSelectedVehicleForAssign(null);
          }}
          vehicle={selectedVehicleForAssign}
          branchId={selectedBranchId}
          token={accessToken}
          onSuccess={() => {
            triggerRefresh();
            showToast("Driver assignment updated successfully.");
          }}
        />

        <VehicleLoadingModal
          isOpen={isLoadingModalOpen}
          onClose={() => {
            setIsLoadingModalOpen(false);
            setTargetVehicleForAction(null);
          }}
          branchId={selectedBranchId}
          token={accessToken}
          vehicles={vehicles}
          preselectedVehicleId={targetVehicleForAction?.id}
          onSuccess={(doc) => {
            triggerRefresh();
            showToast(`Loading Manifest ${doc.documentNumber} dispatched successfully.`);
          }}
        />

        <VehicleReturnModal
          isOpen={isReturnModalOpen}
          onClose={() => {
            setIsReturnModalOpen(false);
            setTargetVehicleForAction(null);
          }}
          branchId={selectedBranchId}
          token={accessToken}
          vehicles={vehicles}
          preselectedVehicleId={targetVehicleForAction?.id}
          onSuccess={(doc) => {
            triggerRefresh();
            showToast(`Return Reconciliation ${doc.documentNumber} recorded successfully.`);
          }}
        />

        <VehicleStockModal
          isOpen={isStockModalOpen}
          onClose={() => {
            setIsStockModalOpen(false);
            setSelectedVehicleForStock(null);
          }}
          vehicle={selectedVehicleForStock}
          token={accessToken}
          onLoadClick={() => {
            setTargetVehicleForAction(selectedVehicleForStock);
            setIsLoadingModalOpen(true);
          }}
          onReturnClick={() => {
            setTargetVehicleForAction(selectedVehicleForStock);
            setIsReturnModalOpen(true);
          }}
        />
      </div>
    </ProtectedRoute>
  );
}
