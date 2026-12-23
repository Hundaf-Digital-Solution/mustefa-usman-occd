"use client";

import React, { useState, useEffect } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Warehouse,
  ArrowRightLeft,
  SlidersHorizontal,
  PackageCheck,
  Boxes,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { type WarehouseBalanceDto } from "@occd/contracts";
import { WarehouseBalanceTable } from "@/components/inventory/WarehouseBalanceTable";
import { StockAdjustmentModal } from "@/components/inventory/StockAdjustmentModal";
import { StockReceiptModal } from "@/components/inventory/StockReceiptModal";
import { StockTransferModal } from "@/components/inventory/StockTransferModal";
import { OpeningBalanceModal } from "@/components/inventory/OpeningBalanceModal";
import { InventoryMovementFeed } from "@/components/inventory/InventoryMovementFeed";

import { useBranches } from "@/lib/use-branches";
import { useToast } from "@/lib/toast-context";

export default function AdminInventoryPage() {
  const { branches, loading: loadingBranches } = useBranches();
  const { showToast } = useToast();

  // Active view tab: "balances" | "movements"
  const [activeTab, setActiveTab] = useState<"balances" | "movements">(
    "balances",
  );

  // Selected branch
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    branches[0]?.id || "",
  );

  // Interactive guide toggle
  const [showGuide, setShowGuide] = useState(true);

  useEffect(() => {
    if (branches.length > 0) {
      const exists = branches.some((b) => b.id === selectedBranchId);
      if (!exists) {
        setSelectedBranchId(branches[0].id);
      }
    }
  }, [branches, selectedBranchId]);

  // Refresh trigger for data tables
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Embedded on-page forms state
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
  const [adjustmentTargetBalance, setAdjustmentTargetBalance] =
    useState<WarehouseBalanceDto | null>(null);
  const [isOpeningBalanceOpen, setIsOpeningBalanceOpen] = useState(false);

  const activeBranch = branches.find((b) => b.id === selectedBranchId);

  const closeAllModals = () => {
    setIsReceiptOpen(false);
    setIsTransferOpen(false);
    setIsAdjustmentOpen(false);
    setIsOpeningBalanceOpen(false);
    setAdjustmentTargetBalance(null);
  };

  const handleAdjustStock = (balance: WarehouseBalanceDto) => {
    closeAllModals();
    setAdjustmentTargetBalance(balance);
    setIsAdjustmentOpen(true);
  };

  const handleOpenGeneralAdjustment = () => {
    closeAllModals();
    setIsAdjustmentOpen(true);
  };

  const topActions = (
    <div className="flex items-center gap-2 shrink-0 flex-wrap">
      {/* Sleek Compact Depot Switcher Dropdown */}
      <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-1.5 shrink-0 shadow-sm">
        <Warehouse className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span className="text-xs text-slate-400 font-medium hidden sm:inline">
          Depot:
        </span>
        <select
          value={selectedBranchId}
          onChange={(e) => setSelectedBranchId(e.target.value)}
          disabled={loadingBranches}
          className="bg-transparent text-xs text-white font-bold outline-none cursor-pointer max-w-[200px] truncate"
        >
          {branches.map((b) => (
            <option key={b.id} value={b.id} className="bg-slate-900 text-white">
              {b.name} ({b.code})
            </option>
          ))}
        </select>
      </div>

      {/* Primary Warehouse Operational Actions */}
      <button
        type="button"
        onClick={() => {
          const next = !isReceiptOpen;
          closeAllModals();
          setIsReceiptOpen(next);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-sm transition shrink-0 whitespace-nowrap cursor-pointer"
        title="Receive factory trailer shipments directly into this depot"
      >
        <PackageCheck className="w-3.5 h-3.5" />
        <span>Receive Stock</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isTransferOpen;
          closeAllModals();
          setIsTransferOpen(next);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-sm transition shrink-0 whitespace-nowrap cursor-pointer"
        title="Dispatch or receive stock transfers between regional depots"
      >
        <ArrowRightLeft className="w-3.5 h-3.5" />
        <span>Transfer</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isAdjustmentOpen;
          closeAllModals();
          if (next) handleOpenGeneralAdjustment();
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-sm transition shrink-0 whitespace-nowrap cursor-pointer"
        title="Perform physical count adjustment or log breakage"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Adjust</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isOpeningBalanceOpen;
          closeAllModals();
          setIsOpeningBalanceOpen(next);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700/60 transition shrink-0 whitespace-nowrap cursor-pointer"
        title="Initialize starting baseline inventory for newly listed beverages"
      >
        <Sparkles className="w-3.5 h-3.5 text-red-400" />
        <span>Opening Stock</span>
      </button>
    </div>
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Warehouse Inventory Operations"
        subtitle="Multi-depot stock ledger, crate calculations, transfers & intake"
        actions={topActions}
      >
        <div className="space-y-6">
          {/* On-Page Embedded Receipt Form */}
          {isReceiptOpen && selectedBranchId && (
            <StockReceiptModal
              isOpen={isReceiptOpen}
              inline={true}
              branchId={selectedBranchId}
              branches={branches}
              canChangeBranch={true}
              onClose={() => setIsReceiptOpen(false)}
              onSuccess={(res) => {
                setIsReceiptOpen(false);
                triggerRefresh();
                showToast(
                  `Stock receipt completed: +${res.totalUnitsReceived.toLocaleString()} units received into ${activeBranch?.name || "depot"}!`,
                );
              }}
            />
          )}

          {/* On-Page Embedded Transfer Form */}
          {isTransferOpen && (
            <StockTransferModal
              isOpen={isTransferOpen}
              inline={true}
              defaultSourceBranchId={selectedBranchId}
              branches={branches}
              canChangeSource={true}
              onClose={() => setIsTransferOpen(false)}
              onSuccess={(res) => {
                setIsTransferOpen(false);
                triggerRefresh();
                showToast(
                  `Inter-branch transfer executed: ${res.totalUnitsTransferred.toLocaleString()} bottles dispatched successfully!`,
                );
              }}
            />
          )}

          {/* On-Page Embedded Adjustment Form */}
          {isAdjustmentOpen && selectedBranchId && (
            <StockAdjustmentModal
              isOpen={isAdjustmentOpen}
              inline={true}
              branchId={selectedBranchId}
              initialBalance={adjustmentTargetBalance}
              onClose={() => setIsAdjustmentOpen(false)}
              onSuccess={(res) => {
                setIsAdjustmentOpen(false);
                triggerRefresh();
                showToast(
                  `Stock adjustment recorded: Balance updated to ${res.balance.quantityOnHand.toLocaleString()} bottles.`,
                );
              }}
            />
          )}

          {/* On-Page Embedded Opening Balance Form */}
          {isOpeningBalanceOpen && selectedBranchId && (
            <OpeningBalanceModal
              isOpen={isOpeningBalanceOpen}
              inline={true}
              branchId={selectedBranchId}
              branches={branches}
              canChangeBranch={true}
              onClose={() => setIsOpeningBalanceOpen(false)}
              onSuccess={(res) => {
                setIsOpeningBalanceOpen(false);
                triggerRefresh();
                showToast(
                  `Opening balance recorded: Initialized ${res.itemsCount} beverage variants for ${activeBranch?.name || "depot"}!`,
                );
              }}
            />
          )}

          {/* Warehouse Operations Educational Guide Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg relative overflow-hidden">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0">
                  <Warehouse className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-white tracking-wide">
                      Warehouse Operations Quick Guide
                    </h2>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Mustefa Usman OCCD
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    How each warehouse action works in your beverage
                    distribution workflow:
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(!showGuide)}
                className="flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700/60 transition cursor-pointer shrink-0"
              >
                {showGuide ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Hide Guide</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>How it works</span>
                  </>
                )}
              </button>
            </div>

            {showGuide && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-800/80">
                {/* 1. Receive Stock */}
                <div className="bg-slate-950/60 border border-emerald-900/30 hover:border-emerald-500/40 rounded-xl p-3.5 transition group">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                      <PackageCheck className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-emerald-400">
                      1. Receive Stock
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-200 mb-1">
                    Factory Trailer Intake
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Use when a trailer from the bottling plant arrives at Bale
                    Robe or Ginir. Adds physical crates to depot stock.
                  </p>
                </div>

                {/* 2. Transfer */}
                <div className="bg-slate-950/60 border border-blue-900/30 hover:border-blue-500/40 rounded-xl p-3.5 transition group">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-blue-400">
                      2. Transfer
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-200 mb-1">
                    Inter-Depot Movement
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Move crates between Bale Robe Regional Depot and Ginir
                    Branch. Automatically updates balances on both sides.
                  </p>
                </div>

                {/* 3. Adjust */}
                <div className="bg-slate-950/60 border border-amber-900/30 hover:border-amber-500/40 rounded-xl p-3.5 transition group">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-amber-400">
                      3. Adjust
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-200 mb-1">
                    Audits & Breakages
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Log broken bottles, shrinkage, or reconcile on-hand crates
                    after performing a weekly physical count.
                  </p>
                </div>

                {/* 4. Opening Stock */}
                <div className="bg-slate-950/60 border border-slate-700/40 hover:border-slate-600 rounded-xl p-3.5 transition group">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-lg bg-red-500/10 flex items-center justify-center text-red-400">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-red-400">
                      4. Opening Stock
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-200 mb-1">
                    Baseline Setup
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Initialize starting balance when launching a new depot or
                    onboarding a new drink SKU to the catalog.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Branch Filter & View Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800/80 rounded-2xl p-4">
            {/* Depot Selection */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                <Warehouse className="w-3.5 h-3.5 text-red-500" />
                Active Depot:
              </span>
              <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                {branches.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setSelectedBranchId(b.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                      selectedBranchId === b.id
                        ? "bg-red-600 text-white shadow-md shadow-red-900/30"
                        : "text-slate-400 hover:text-white hover:bg-slate-900"
                    }`}
                  >
                    <span>{b.name}</span>
                    <span className="text-[10px] opacity-75 font-mono">
                      ({b.code})
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* View Switcher: Balances vs Movement Feed */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
              <button
                onClick={() => setActiveTab("balances")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === "balances"
                    ? "bg-slate-800 text-white border border-slate-700/60 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Boxes className="w-3.5 h-3.5 text-blue-400" />
                <span>Warehouse Balances</span>
              </button>
              <button
                onClick={() => setActiveTab("movements")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === "movements"
                    ? "bg-slate-800 text-white border border-slate-700/60 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Warehouse className="w-3.5 h-3.5 text-emerald-400" />
                <span>Movement Audit Feed</span>
              </button>
            </div>
          </div>

          {/* Active Tab Content */}
          {activeTab === "balances" ? (
            <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl p-6">
              {selectedBranchId ? (
                <WarehouseBalanceTable
                  branchId={selectedBranchId}
                  onAdjustStock={handleAdjustStock}
                  refreshTrigger={refreshKey}
                />
              ) : (
                <div className="text-center py-12 text-slate-500 text-xs">
                  {loadingBranches
                    ? "Loading branches..."
                    : "Please select a branch to view inventory balances."}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl p-6">
              {selectedBranchId ? (
                <InventoryMovementFeed
                  branchId={selectedBranchId}
                  refreshTrigger={refreshKey}
                />
              ) : (
                <div className="text-center py-12 text-slate-500 text-xs">
                  Please select a branch to view movement history.
                </div>
              )}
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
