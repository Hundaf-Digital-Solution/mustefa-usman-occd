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
  ArrowRightLeft,
} from "lucide-react";
import {
  type WarehouseBalanceDto,
  type StockTransferDto,
} from "@occd/contracts";
import { WarehouseBalanceTable } from "@/components/inventory/WarehouseBalanceTable";
import { StockAdjustmentModal } from "@/components/inventory/StockAdjustmentModal";
import { StockReceiptModal } from "@/components/inventory/StockReceiptModal";
import { OpeningBalanceModal } from "@/components/inventory/OpeningBalanceModal";
import { InventoryMovementFeed } from "@/components/inventory/InventoryMovementFeed";
import { StockTransferListTable } from "@/components/inventory/StockTransferListTable";
import { ReceiveTransferModal } from "@/components/inventory/ReceiveTransferModal";
import { TransferDetailModal } from "@/components/inventory/TransferDetailModal";
import { CreateTransferModal } from "@/components/inventory/CreateTransferModal";
import { fetchApi } from "@/lib/api-client";
import { useBranches } from "@/lib/use-branches";
import { useToast } from "@/lib/toast-context";

export default function BranchInventoryPage() {
  const { user, branch, accessToken } = useAuth();
  const { branches } = useBranches();
  const toast = useToast();

  const userBranchId = branch?.id || user?.branchId || branches[0]?.id || "";
  const branchName = branch?.name || "Bale Robe Regional Depot";

  const [activeTab, setActiveTab] = useState<
    "balances" | "transfers" | "movements"
  >("balances");

  // Refresh trigger
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  // Transfer Modals State
  const [selectedTransfer, setSelectedTransfer] =
    useState<StockTransferDto | null>(null);
  const [isReceiveTransferOpen, setIsReceiveTransferOpen] = useState(false);
  const [isTransferDetailOpen, setIsTransferDetailOpen] = useState(false);
  const [isCreateTransferOpen, setIsCreateTransferOpen] = useState(false);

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
          closeAllForms();
          setIsCreateTransferOpen(true);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl shadow-lg shadow-amber-500/20 transition transform active:scale-95 whitespace-nowrap"
      >
        <ArrowRightLeft className="w-3.5 h-3.5" />
        <span>Branch Transfer</span>
      </button>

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
                  `Receipt recorded: Received ${res.totalUnitsReceived.toLocaleString()} bottles into ${branchName} depot!`,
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
                  `Stock adjustment recorded: Balance updated to ${res.balance.quantityOnHand.toLocaleString()} bottles.`,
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
                  `Opening stock initialized: Initialized ${res.itemsCount} beverage variants for ${branchName} depot!`,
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
              onClick={() => setActiveTab("transfers")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                activeTab === "transfers"
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              }`}
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Inter-Branch Transfers</span>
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
          {activeTab === "balances" && (
            <WarehouseBalanceTable
              branchId={userBranchId}
              onAdjustStock={handleAdjustStock}
              refreshTrigger={refreshKey}
            />
          )}

          {activeTab === "transfers" && (
            <div className="space-y-4">
              <StockTransferListTable
                branchId={userBranchId}
                refreshTrigger={refreshKey}
                onViewDetails={(t) => {
                  setSelectedTransfer(t);
                  setIsTransferDetailOpen(true);
                }}
                onReceive={(t) => {
                  setSelectedTransfer(t);
                  setIsReceiveTransferOpen(true);
                }}
                onApprove={async (t) => {
                  if (!accessToken) return;
                  try {
                    await fetchApi(
                      `/inventory/transfers/${t.id}/approve`,
                      {
                        method: "POST",
                        body: JSON.stringify({
                          notes: "Approved by branch administration",
                        }),
                      },
                      accessToken,
                    );
                    toast.success("Transfer order approved successfully");
                    triggerRefresh();
                  } catch (err: unknown) {
                    const msg =
                      err instanceof Error
                        ? err.message
                        : "Failed to approve transfer";
                    toast.error(msg);
                  }
                }}
                onDispatch={(t) => {
                  setSelectedTransfer(t);
                  setIsTransferDetailOpen(true);
                }}
                onCancel={async (t) => {
                  if (!accessToken) return;
                  const reason = window.prompt(
                    "Please enter a cancellation reason:",
                  );
                  if (!reason || !reason.trim()) return;
                  try {
                    await fetchApi(
                      `/inventory/transfers/${t.id}/cancel`,
                      {
                        method: "POST",
                        body: JSON.stringify({ reason: reason.trim() }),
                      },
                      accessToken,
                    );
                    toast.success("Transfer order cancelled");
                    triggerRefresh();
                  } catch (err: unknown) {
                    const msg =
                      err instanceof Error
                        ? err.message
                        : "Failed to cancel transfer";
                    toast.error(msg);
                  }
                }}
                onCreateNew={() => setIsCreateTransferOpen(true)}
              />
            </div>
          )}

          {activeTab === "movements" && (
            <InventoryMovementFeed
              branchId={userBranchId}
              refreshTrigger={refreshKey}
            />
          )}

          {/* Receive Transfer Modal */}
          {isReceiveTransferOpen && selectedTransfer && (
            <ReceiveTransferModal
              isOpen={isReceiveTransferOpen}
              transfer={selectedTransfer}
              onClose={() => {
                setIsReceiveTransferOpen(false);
                setSelectedTransfer(null);
              }}
              onSuccess={(result) => {
                setIsReceiveTransferOpen(false);
                setSelectedTransfer(null);
                triggerRefresh();
                toast.success(
                  `Transfer #${result.transferNumber} received! Added ${result.totalReceivedUnits?.toLocaleString() || "good"} bottles into depot stock.`,
                );
              }}
            />
          )}

          {/* Transfer Detail Modal */}
          {isTransferDetailOpen && selectedTransfer && (
            <TransferDetailModal
              isOpen={isTransferDetailOpen}
              transfer={selectedTransfer}
              onClose={() => {
                setIsTransferDetailOpen(false);
                setSelectedTransfer(null);
              }}
            />
          )}

          {/* Create Transfer Modal */}
          {isCreateTransferOpen && (
            <CreateTransferModal
              isOpen={isCreateTransferOpen}
              branches={branches}
              onClose={() => setIsCreateTransferOpen(false)}
              onSuccess={(result) => {
                setIsCreateTransferOpen(false);
                triggerRefresh();
                toast.success(
                  `Transfer order #${result.transferNumber} created successfully!`,
                );
              }}
            />
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
