"use client";

import React, { useState, useEffect } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Warehouse,
  Boxes,
  PackageCheck,
  ArrowRightLeft,
  SlidersHorizontal,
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
  const { user, branch, accessToken } = useAuth();

  const userBranchId = branch?.id || user?.branchId || "";
  const branchName = branch?.name || "Bale Robe Regional Depot";

  const [activeTab, setActiveTab] = useState<"balances" | "movements">("balances");

  // Branches list for transfer destination dropdown
  const [branches, setBranches] = useState<BranchOption[]>([]);

  // Refresh trigger
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Embedded on-page forms state
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
  const [adjustmentTargetBalance, setAdjustmentTargetBalance] =
    useState<WarehouseBalanceDto | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showSuccessToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  const closeAllForms = () => {
    setIsReceiptOpen(false);
    setIsTransferOpen(false);
    setIsAdjustmentOpen(false);
    setAdjustmentTargetBalance(null);
  };

  useEffect(() => {
    const loadBranches = async () => {
      if (!accessToken) return;
      try {
        let branchList: BranchOption[] = [];
        try {
          branchList = await fetchApi<BranchOption[]>("/branches", {}, accessToken);
        } catch {
          branchList = await fetchApi<BranchOption[]>("/inventory/branches", {}, accessToken);
        }
        setBranches((branchList || []).filter((b) => b.isActive));
      } catch {
        // Ignored
      }
    };

    loadBranches();
  }, [accessToken]);

  const handleAdjustStock = (balance: WarehouseBalanceDto) => {
    closeAllForms();
    setAdjustmentTargetBalance(balance);
    setIsAdjustmentOpen(true);
  };

  const topActions = (
    <div className="flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={() => {
          const next = !isReceiptOpen;
          closeAllForms();
          setIsReceiptOpen(next);
        }}
        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-600/20 transition transform active:scale-95"
      >
        <PackageCheck className="w-4 h-4" />
        <span>Receive Stock</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isTransferOpen;
          closeAllForms();
          setIsTransferOpen(next);
        }}
        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-lg shadow-blue-600/20 transition transform active:scale-95"
      >
        <ArrowRightLeft className="w-4 h-4" />
        <span>Transfer Out</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const next = !isAdjustmentOpen;
          closeAllForms();
          setIsAdjustmentOpen(next);
        }}
        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-lg shadow-amber-600/20 transition transform active:scale-95"
      >
        <SlidersHorizontal className="w-4 h-4" />
        <span>Adjust Stock</span>
      </button>
    </div>
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN]}>
      <AppShell
        title="Branch Warehouse Inventory"
        subtitle={`Depot ledger, physical counts, crate math & shipments • ${branchName}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {/* Success Toast */}
          {toastMessage && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-2xl text-xs flex items-center gap-3 animate-in slide-in-from-top-2 duration-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span className="font-semibold">{toastMessage}</span>
            </div>
          )}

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
                showSuccessToast(
                  `Receipt recorded: Received ${res.totalUnitsReceived.toLocaleString()} bottles into ${branchName} depot!`
                );
              }}
            />
          )}

          {/* Embedded On-Page Stock Transfer Form */}
          {isTransferOpen && userBranchId && (
            <StockTransferModal
              isOpen={isTransferOpen}
              inline={true}
              defaultSourceBranchId={userBranchId}
              branches={branches}
              canChangeSource={false}
              onClose={() => setIsTransferOpen(false)}
              onSuccess={(res) => {
                setIsTransferOpen(false);
                triggerRefresh();
                showSuccessToast(
                  `Transfer dispatched: Transferred ${res.totalUnitsTransferred.toLocaleString()} bottles successfully!`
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
                showSuccessToast(
                  `Stock adjustment recorded: Balance updated to ${res.balance.quantityOnHand.toLocaleString()} bottles.`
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
