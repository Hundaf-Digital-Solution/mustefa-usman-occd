"use client";

import React, { useState } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Warehouse,
  Boxes,
  PackageCheck,
  SlidersHorizontal,
} from "lucide-react";
import { type WarehouseBalanceDto } from "@occd/contracts";
import { WarehouseBalanceTable } from "@/components/inventory/WarehouseBalanceTable";
import { StockAdjustmentModal } from "@/components/inventory/StockAdjustmentModal";
import { StockReceiptModal } from "@/components/inventory/StockReceiptModal";
import { OpeningBalanceModal } from "@/components/inventory/OpeningBalanceModal";
import { InventoryMovementFeed } from "@/components/inventory/InventoryMovementFeed";
import { useBranches } from "@/lib/use-branches";
import { useToast } from "@/lib/toast-context";

export default function BranchInventoryPage() {
  const { user, branch } = useAuth();
  const { branches } = useBranches();
  const toast = useToast();

  const userBranchId = branch?.id || user?.branchId || branches[0]?.id || "";
  const branchName = branch?.name || "Bale Robe Regional Depot";

  const [activeTab, setActiveTab] = useState<"balances" | "movements">("balances");

  // Refresh trigger
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Embedded on-page forms state
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
  const [isOpeningBalanceOpen, setIsOpeningBalanceOpen] = useState(false);
  const [adjustmentTargetBalance, setAdjustmentTargetBalance] =
    useState<WarehouseBalanceDto | null>(null);

  const closeAllForms = () => {
    setIsReceiptOpen(false);
    setIsAdjustmentOpen(false);
    setIsOpeningBalanceOpen(false);
    setAdjustmentTargetBalance(null);
  };

  const handleAdjustStock = (balance: WarehouseBalanceDto) => {
    closeAllForms();
    setAdjustmentTargetBalance(balance);
    setIsAdjustmentOpen(true);
  };

  const topActions = (
    <div className="flex items-center gap-2 shrink-0 flex-nowrap">
      <button
        type="button"
        onClick={() => {
          const next = !isReceiptOpen;
          closeAllForms();
          setIsReceiptOpen(next);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-600/20 transition transform active:scale-95 whitespace-nowrap"
      >
        <PackageCheck className="w-3.5 h-3.5" />
        <span>Receive Stock</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isAdjustmentOpen;
          closeAllForms();
          setIsAdjustmentOpen(next);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-lg shadow-amber-600/20 transition transform active:scale-95 whitespace-nowrap"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Adjust Stock</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isOpeningBalanceOpen;
          closeAllForms();
          setIsOpeningBalanceOpen(next);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-300 rounded-xl border border-slate-200 dark:border-slate-700/60 transition whitespace-nowrap"
      >
        <Boxes className="w-3.5 h-3.5 text-red-500" />
        <span>Opening Stock</span>
      </button>
    </div>
  );

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.SUPER_ADMIN,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.SALES,
        SYSTEM_ROLES.FINANCE,
      ]}
    >
      <AppShell
        title="Branch Warehouse Inventory"
        subtitle={`Depot ledger, physical counts, crate math & shipments • ${branchName}`}
        actions={topActions}
      >
        <div className="space-y-6">


          {/* Embedded On-Page Stock Receipt Form */}
          {isReceiptOpen && userBranchId && (
            <StockReceiptModal
              isOpen={isReceiptOpen}
              inline={true}
              branchId={userBranchId}
              branches={branches}
              canChangeBranch={false}
              onClose={() => setIsReceiptOpen(false)}
              onSuccess={(res) => {
                setIsReceiptOpen(false);
                triggerRefresh();
                toast.success(
                  `Receipt recorded: Received ${res.totalUnitsReceived.toLocaleString()} bottles into ${branchName} depot!`
                );
              }}
            />
          )}


          {/* Embedded On-Page Stock Adjustment Form */}
          {isAdjustmentOpen && userBranchId && (
            <StockAdjustmentModal
              isOpen={isAdjustmentOpen}
              inline={true}
              branchId={userBranchId}
              initialBalance={adjustmentTargetBalance}
              onClose={() => {
                setIsAdjustmentOpen(false);
                setAdjustmentTargetBalance(null);
              }}
              onSuccess={(res) => {
                setIsAdjustmentOpen(false);
                setAdjustmentTargetBalance(null);
                triggerRefresh();
                toast.success(
                  `Stock adjustment recorded: Balance updated to ${res.balance.quantityOnHand.toLocaleString()} bottles.`
                );
              }}
            />
          )}

          {/* Embedded On-Page Opening Balance Form */}
          {isOpeningBalanceOpen && userBranchId && (
            <OpeningBalanceModal
              isOpen={isOpeningBalanceOpen}
              inline={true}
              branchId={userBranchId}
              branches={branches}
              canChangeBranch={false}
              onClose={() => setIsOpeningBalanceOpen(false)}
              onSuccess={(res) => {
                setIsOpeningBalanceOpen(false);
                triggerRefresh();
                toast.success(
                  `Opening stock initialized: Initialized ${res.itemsCount} beverage variants for ${branchName} depot!`
                );
              }}
            />
          )}

          {/* View Tabs */}
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab("balances")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                activeTab === "balances"
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <Boxes className="w-4 h-4" />
              <span>Depot Warehouse Balances</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("movements")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                activeTab === "movements"
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <Warehouse className="w-4 h-4" />
              <span>Depot Movement History</span>
            </button>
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
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
