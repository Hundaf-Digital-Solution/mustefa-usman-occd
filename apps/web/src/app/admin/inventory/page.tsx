"use client";

import React, { useState, useEffect } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Warehouse,
  PackageCheck,
  ArrowRightLeft,
  SlidersHorizontal,
  Sparkles,
  CheckCircle2,
  Boxes,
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
  const { accessToken } = useAuth();

  // Active view tab: "balances" | "movements"
  const [activeTab, setActiveTab] = useState<"balances" | "movements">("balances");

  // Branches list & active selected branch
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [loadingBranches, setLoadingBranches] = useState(true);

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

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showSuccessToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  useEffect(() => {
    const loadBranches = async () => {
      if (!accessToken) return;
      setLoadingBranches(true);
      try {
        const data = await fetchApi<BranchOption[]>("/branches", {}, accessToken);
        setBranches(data || []);
        if (data && data.length > 0 && !selectedBranchId) {
          setSelectedBranchId(data[0]!.id);
        }
      } catch {
        // Fallback default branches
        const fallback = [
          { id: "c97926b1-975a-4093-99df-51d5b335e300", name: "Bale Robe Branch", code: "BALE_ROBE", isActive: true },
          { id: "5761469b-0be4-497e-ab02-5ecf83a61c32", name: "Ginir Branch", code: "GINIR", isActive: true },
        ];
        setBranches(fallback);
        if (!selectedBranchId) setSelectedBranchId(fallback[0]!.id);
      } finally {
        setLoadingBranches(false);
      }
    };

    loadBranches();
  }, [accessToken, selectedBranchId]);

  const activeBranch = branches.find((b) => b.id === selectedBranchId);

  const handleAdjustStock = (balance: WarehouseBalanceDto) => {
    setIsReceiptOpen(false);
    setIsTransferOpen(false);
    setIsOpeningBalanceOpen(false);
    setAdjustmentTargetBalance(balance);
    setIsAdjustmentOpen(true);
  };

  const handleOpenGeneralAdjustment = () => {
    setIsReceiptOpen(false);
    setIsTransferOpen(false);
    setIsOpeningBalanceOpen(false);
    setAdjustmentTargetBalance(null);
    setIsAdjustmentOpen(true);
  };

  const topActions = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setIsTransferOpen(false);
          setIsAdjustmentOpen(false);
          setIsOpeningBalanceOpen(false);
          setIsReceiptOpen(!isReceiptOpen);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-900/30 transition transform active:scale-95"
      >
        <PackageCheck className="w-3.5 h-3.5" />
        <span>Receive Stock</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setIsReceiptOpen(false);
          setIsAdjustmentOpen(false);
          setIsOpeningBalanceOpen(false);
          setIsTransferOpen(!isTransferOpen);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-lg shadow-blue-900/30 transition transform active:scale-95"
      >
        <ArrowRightLeft className="w-3.5 h-3.5" />
        <span>Transfer</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setIsReceiptOpen(false);
          setIsTransferOpen(false);
          setIsOpeningBalanceOpen(false);
          handleOpenGeneralAdjustment();
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-lg shadow-amber-900/30 transition transform active:scale-95"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Adjust</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setIsReceiptOpen(false);
          setIsTransferOpen(false);
          setIsAdjustmentOpen(false);
          setIsOpeningBalanceOpen(!isOpeningBalanceOpen);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700/60 transition"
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
          {/* Toast Notification */}
          {toastMessage && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-2xl text-xs flex items-center gap-3 animate-in slide-in-from-top-2 duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span className="font-semibold">{toastMessage}</span>
            </div>
          )}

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
                showSuccessToast(
                  `Stock receipt completed: +${res.totalUnitsReceived.toLocaleString()} units received into ${activeBranch?.name || "depot"}!`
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
                showSuccessToast(
                  `Inter-branch transfer executed: ${res.totalUnitsTransferred.toLocaleString()} bottles dispatched successfully!`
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
                showSuccessToast(
                  `Stock adjustment recorded: Balance updated to ${res.balance.quantityOnHand.toLocaleString()} bottles.`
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
                showSuccessToast(
                  `Opening balance recorded: Initialized ${res.itemsCount} beverage variants for ${activeBranch?.name || "depot"}!`
                );
              }}
            />
          )}

          {/* Branch Filter & View Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800/80 rounded-2xl p-4">
            {/* Depot Selection Bar */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-400">Depot:</span>
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                {branches.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setSelectedBranchId(b.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      selectedBranchId === b.id
                        ? "bg-red-600 text-white shadow-md shadow-red-900/30"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            </div>

            {/* View Switcher: Balances vs Movement Feed */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setActiveTab("balances")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === "balances"
                    ? "bg-slate-800 text-white border border-slate-700/60"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>Warehouse Balances</span>
              </button>
              <button
                onClick={() => setActiveTab("movements")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === "movements"
                    ? "bg-slate-800 text-white border border-slate-700/60"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Warehouse className="w-3.5 h-3.5" />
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
                  {loadingBranches ? "Loading branches..." : "Please select a branch to view inventory balances."}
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
