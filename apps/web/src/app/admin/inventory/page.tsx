"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  ShieldCheck,
  LogOut,
  ArrowLeft,
  Warehouse,
  Boxes,
  PackageCheck,
  ArrowRightLeft,
  SlidersHorizontal,
  Sparkles,
  User,
  Building,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type WarehouseBalanceDto } from "@occd/contracts";
import { WarehouseBalanceTable } from "@/components/inventory/WarehouseBalanceTable";
import { StockAdjustmentModal } from "@/components/inventory/StockAdjustmentModal";
import { StockReceiptModal } from "@/components/inventory/StockReceiptModal";
import { StockTransferModal } from "@/components/inventory/StockTransferModal";
import { OpeningBalanceModal } from "@/components/inventory/OpeningBalanceModal";
import { InventoryMovementFeed } from "@/components/inventory/InventoryMovementFeed";

interface BranchOption {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export default function AdminInventoryPage() {
  const { user, logout, accessToken } = useAuth();

  // Active view tab: "balances" | "movements"
  const [activeTab, setActiveTab] = useState<"balances" | "movements">("balances");

  // Branches list & active selected branch
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [loadingBranches, setLoadingBranches] = useState(true);

  // Refresh trigger for data tables
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Modals state
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [adjustmentTargetBalance, setAdjustmentTargetBalance] =
    useState<WarehouseBalanceDto | null>(null);
  const [isOpeningBalanceModalOpen, setIsOpeningBalanceModalOpen] = useState(false);

  // Success notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showSuccessToast = (msg: string) => {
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

  const activeBranch = branches.find((b) => b.id === selectedBranchId);

  const handleAdjustStock = (balance: WarehouseBalanceDto) => {
    setAdjustmentTargetBalance(balance);
    setIsAdjustmentModalOpen(true);
  };

  const handleOpenGeneralAdjustment = () => {
    setAdjustmentTargetBalance(null);
    setIsAdjustmentModalOpen(true);
  };

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Top Navbar */}
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 hover:text-white transition"
              title="Return to Admin Operations"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center text-white font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[10px] text-red-400 font-bold uppercase tracking-wider">
                Regional Warehouse Inventory Control
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-400 font-bold">
                SUPER_ADMIN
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

        {/* Content Body */}
        <main className="flex-1 p-6 sm:p-10 max-w-7xl mx-auto w-full space-y-6">
          {/* Success Toast */}
          {toastMessage && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-2xl text-xs flex items-center gap-3 animate-in slide-in-from-top-2 duration-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span className="font-semibold">{toastMessage}</span>
            </div>
          )}

          {/* Header Banner & Primary Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-slate-800/40 border border-slate-700/60 rounded-3xl p-6 sm:p-8 backdrop-blur-md">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 text-red-400 text-xs font-semibold">
                <Warehouse className="w-3.5 h-3.5" /> Centralized Warehouse Management
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                Depot Inventory Operations
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
                Authoritative multi-depot stock ledger for regional branch warehouses (Bale Robe and Ginir).
                Physical crate breakdown projections, factory receipt manifests, inter-branch transfers,
                and immutable audit logs.
              </p>
            </div>

            {/* Operational Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-600/20 transition transform active:scale-95"
              >
                <PackageCheck className="w-4 h-4" />
                <span>Receive Shipment</span>
              </button>

              <button
                type="button"
                onClick={() => setIsTransferModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-lg shadow-blue-600/20 transition transform active:scale-95"
              >
                <ArrowRightLeft className="w-4 h-4" />
                <span>Transfer Stock</span>
              </button>

              <button
                type="button"
                onClick={handleOpenGeneralAdjustment}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-lg shadow-amber-600/20 transition transform active:scale-95"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Adjust Stock</span>
              </button>

              <button
                type="button"
                onClick={() => setIsOpeningBalanceModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition"
              >
                <Sparkles className="w-3.5 h-3.5 text-red-400" />
                <span>Opening Stock</span>
              </button>
            </div>
          </div>

          {/* Branch Depot Selector Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-950/60 border border-slate-800 rounded-2xl p-3">
            <div className="flex items-center gap-2">
              <Building className="w-4 h-4 text-red-400 ml-2" />
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Select Depot Warehouse:
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {loadingBranches ? (
                <div className="flex items-center gap-2 text-xs text-slate-400 px-3 py-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-red-400" />
                  <span>Loading distribution branches...</span>
                </div>
              ) : (
                branches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBranchId(b.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                      selectedBranchId === b.id
                        ? "bg-red-600 text-white shadow-md shadow-red-600/20"
                        : "bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800"
                    }`}
                  >
                    <span>{b.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                        selectedBranchId === b.id ? "bg-black/20 text-white" : "bg-slate-800 text-slate-500"
                      }`}
                    >
                      {b.code}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Navigation View Tabs */}
          <div className="flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("balances")}
                className={`pb-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
                  activeTab === "balances"
                    ? "border-red-500 text-red-400"
                    : "border-transparent text-slate-400 hover:text-white"
                }`}
              >
                <Boxes className="w-4 h-4" />
                <span>Warehouse Balances ({activeBranch?.name || "Depot"})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("movements")}
                className={`pb-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
                  activeTab === "movements"
                    ? "border-red-500 text-red-400"
                    : "border-transparent text-slate-400 hover:text-white"
                }`}
              >
                <Warehouse className="w-4 h-4" />
                <span>Movement Ledger & Audit Trail</span>
              </button>
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === "balances" ? (
            <WarehouseBalanceTable
              branchId={selectedBranchId}
              onAdjustStock={handleAdjustStock}
              onInitializeOpeningBalance={() => setIsOpeningBalanceModalOpen(true)}
              refreshTrigger={refreshKey}
            />
          ) : (
            <InventoryMovementFeed
              branchId={selectedBranchId}
              refreshTrigger={refreshKey}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {isReceiptModalOpen && (
        <StockReceiptModal
          isOpen={isReceiptModalOpen}
          branchId={selectedBranchId}
          branches={branches}
          canChangeBranch={true}
          onClose={() => setIsReceiptModalOpen(false)}
          onSuccess={(res) => {
            setIsReceiptModalOpen(false);
            triggerRefresh();
            showSuccessToast(
              `Receipt successful: Received ${res.totalUnitsReceived.toLocaleString()} bottles across ${res.itemsCount} line items!`
            );
          }}
        />
      )}

      {isTransferModalOpen && (
        <StockTransferModal
          isOpen={isTransferModalOpen}
          defaultSourceBranchId={selectedBranchId}
          branches={branches}
          canChangeSource={true}
          onClose={() => setIsTransferModalOpen(false)}
          onSuccess={(res) => {
            setIsTransferModalOpen(false);
            triggerRefresh();
            showSuccessToast(
              `Inter-branch transfer executed: ${res.totalUnitsTransferred.toLocaleString()} bottles dispatched successfully!`
            );
          }}
        />
      )}

      {isAdjustmentModalOpen && (
        <StockAdjustmentModal
          isOpen={isAdjustmentModalOpen}
          branchId={selectedBranchId}
          initialBalance={adjustmentTargetBalance}
          onClose={() => setIsAdjustmentModalOpen(false)}
          onSuccess={(res) => {
            setIsAdjustmentModalOpen(false);
            triggerRefresh();
            showSuccessToast(
              `Stock adjustment recorded: Balance updated to ${res.balance.quantityOnHand.toLocaleString()} bottles.`
            );
          }}
        />
      )}

      {isOpeningBalanceModalOpen && (
        <OpeningBalanceModal
          isOpen={isOpeningBalanceModalOpen}
          branchId={selectedBranchId}
          branches={branches}
          canChangeBranch={true}
          onClose={() => setIsOpeningBalanceModalOpen(false)}
          onSuccess={(res) => {
            setIsOpeningBalanceModalOpen(false);
            triggerRefresh();
            showSuccessToast(
              `Opening balance recorded: Initialized ${res.itemsCount} beverage variants for ${activeBranch?.name || "depot"}!`
            );
          }}
        />
      )}
    </ProtectedRoute>
  );
}
