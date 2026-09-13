"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Warehouse,
  LogOut,
  ArrowLeft,
  Boxes,
  PackageCheck,
  ArrowRightLeft,
  SlidersHorizontal,
  User,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type WarehouseBalanceDto } from "@occd/contracts";
import { WarehouseBalanceTable } from "@/components/inventory/WarehouseBalanceTable";
import { StockAdjustmentModal } from "@/components/inventory/StockAdjustmentModal";
import { StockReceiptModal } from "@/components/inventory/StockReceiptModal";
import { StockTransferModal } from "@/components/inventory/StockTransferModal";
import { InventoryMovementFeed } from "@/components/inventory/InventoryMovementFeed";

interface BranchOption {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export default function BranchInventoryPage() {
  const { user, branch, logout, accessToken } = useAuth();

  const userBranchId = branch?.id || user?.branchId || "";
  const branchName = branch?.name || "Assigned Branch";

  const [activeTab, setActiveTab] = useState<"balances" | "movements">("balances");

  // Branches list for transfer destination dropdown
  const [branches, setBranches] = useState<BranchOption[]>([]);

  // Refresh trigger
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Modals state
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [adjustmentTargetBalance, setAdjustmentTargetBalance] =
    useState<WarehouseBalanceDto | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showSuccessToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  useEffect(() => {
    const loadBranches = async () => {
      if (!accessToken) return;
      try {
        const branchList = await fetchApi<BranchOption[]>(
          "/inventory/branches",
          {},
          accessToken
        );
        setBranches((branchList || []).filter((b) => b.isActive));
      } catch {
        // Ignored
      }
    };

    loadBranches();
  }, [accessToken]);

  const handleAdjustStock = (balance: WarehouseBalanceDto) => {
    setAdjustmentTargetBalance(balance);
    setIsAdjustmentModalOpen(true);
  };

  const handleOpenGeneralAdjustment = () => {
    setAdjustmentTargetBalance(null);
    setIsAdjustmentModalOpen(true);
  };

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Top Navbar */}
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <Link
              href="/branch"
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 hover:text-white transition"
              title="Return to Branch Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="w-8 h-8 rounded-xl bg-amber-600 flex items-center justify-center text-white font-bold">
              <Warehouse className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[10px] text-amber-400 font-bold uppercase tracking-wider">
                Branch Depot Inventory Operations
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">
                {branchName}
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

          {/* Header Banner */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-slate-800/40 border border-slate-700/60 rounded-3xl p-6 sm:p-8 backdrop-blur-md">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-semibold">
                <MapPin className="w-3.5 h-3.5" /> Isolated Branch Depot: {branchName}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {branchName} Warehouse Inventory
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
                Local depot inventory management. Record factory shipments, dispatch stock transfers to
                partner regional branches, adjust physical counts, and review depot movements.
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-600/20 transition transform active:scale-95"
              >
                <PackageCheck className="w-4 h-4" />
                <span>Receive Inbound Stock</span>
              </button>

              <button
                type="button"
                onClick={() => setIsTransferModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-lg shadow-blue-600/20 transition transform active:scale-95"
              >
                <ArrowRightLeft className="w-4 h-4" />
                <span>Transfer Out</span>
              </button>

              <button
                type="button"
                onClick={handleOpenGeneralAdjustment}
                className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-lg shadow-amber-600/20 transition transform active:scale-95"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Adjust Stock</span>
              </button>
            </div>
          </div>

          {/* View Tabs */}
          <div className="flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("balances")}
                className={`pb-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
                  activeTab === "balances"
                    ? "border-amber-500 text-amber-400"
                    : "border-transparent text-slate-400 hover:text-white"
                }`}
              >
                <Boxes className="w-4 h-4" />
                <span>Depot Warehouse Balances</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("movements")}
                className={`pb-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
                  activeTab === "movements"
                    ? "border-amber-500 text-amber-400"
                    : "border-transparent text-slate-400 hover:text-white"
                }`}
              >
                <Warehouse className="w-4 h-4" />
                <span>Depot Movement History</span>
              </button>
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === "balances" ? (
            <WarehouseBalanceTable
              branchId={userBranchId}
              onAdjustStock={handleAdjustStock}
              refreshTrigger={refreshKey}
            />
          ) : (
            <InventoryMovementFeed
              branchId={userBranchId}
              refreshTrigger={refreshKey}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {isReceiptModalOpen && (
        <StockReceiptModal
          isOpen={isReceiptModalOpen}
          branchId={userBranchId}
          branches={branches}
          canChangeBranch={false}
          onClose={() => setIsReceiptModalOpen(false)}
          onSuccess={(res) => {
            setIsReceiptModalOpen(false);
            triggerRefresh();
            showSuccessToast(
              `Receipt recorded: Received ${res.totalUnitsReceived.toLocaleString()} bottles into ${branchName} depot!`
            );
          }}
        />
      )}

      {isTransferModalOpen && (
        <StockTransferModal
          isOpen={isTransferModalOpen}
          defaultSourceBranchId={userBranchId}
          branches={branches}
          canChangeSource={false}
          onClose={() => setIsTransferModalOpen(false)}
          onSuccess={(res) => {
            setIsTransferModalOpen(false);
            triggerRefresh();
            showSuccessToast(
              `Transfer dispatched: Transferred ${res.totalUnitsTransferred.toLocaleString()} bottles successfully!`
            );
          }}
        />
      )}

      {isAdjustmentModalOpen && (
        <StockAdjustmentModal
          isOpen={isAdjustmentModalOpen}
          branchId={userBranchId}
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
    </ProtectedRoute>
  );
}
