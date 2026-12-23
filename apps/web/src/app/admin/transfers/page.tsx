"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { SYSTEM_ROLES } from "@occd/config";
import { Truck, Clock, CheckCircle2, AlertTriangle, Plus } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useBranches } from "@/lib/use-branches";
import { useToast } from "@/lib/toast-context";
import { fetchApi, fetchApiWithResponse } from "@/lib/api-client";
import { type StockTransferDto, STOCK_TRANSFER_STATUS } from "@occd/contracts";
import { StockTransferListTable } from "@/components/inventory/StockTransferListTable";
import { CreateTransferModal } from "@/components/inventory/CreateTransferModal";
import { DispatchTransferModal } from "@/components/inventory/DispatchTransferModal";
import { ReceiveTransferModal } from "@/components/inventory/ReceiveTransferModal";
import { TransferDetailModal } from "@/components/inventory/TransferDetailModal";

export default function AdminTransfersPage() {
  const { accessToken } = useAuth();
  const { branches } = useBranches();
  const { showToast } = useToast();

  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const triggerRefresh = () => setRefreshTrigger((k) => k + 1);

  // Selected Transfer for Actions
  const [selectedTransfer, setSelectedTransfer] =
    useState<StockTransferDto | null>(null);

  // Modal States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDispatchOpen, setIsDispatchOpen] = useState(false);
  const [isReceiveOpen, setIsReceiveOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // KPI summary state
  const [inTransitCount, setInTransitCount] = useState(0);
  const [requestedCount, setRequestedCount] = useState(0);
  const [receivedCount, setReceivedCount] = useState(0);
  const [totalBreakage, setTotalBreakage] = useState(0);

  const loadKpis = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetchApiWithResponse<StockTransferDto[]>(
        "/inventory/transfers?limit=100",
        {},
        accessToken,
      );
      const items = res.data || [];
      setInTransitCount(
        items.filter((t) => t.status === STOCK_TRANSFER_STATUS.IN_TRANSIT)
          .length,
      );
      setRequestedCount(
        items.filter((t) => t.status === STOCK_TRANSFER_STATUS.REQUESTED)
          .length,
      );
      setReceivedCount(
        items.filter((t) => t.status === STOCK_TRANSFER_STATUS.RECEIVED).length,
      );
      const breakage = items.reduce(
        (sum, t) => sum + (t.totalDamagedUnits || 0),
        0,
      );
      setTotalBreakage(breakage);
    } catch (err: unknown) {
      console.error("Failed to load transfer KPIs:", err);
    }
  }, [accessToken]);

  useEffect(() => {
    loadKpis();
  }, [loadKpis, refreshTrigger]);

  const handleApprove = async (transfer: StockTransferDto) => {
    try {
      await fetchApi<StockTransferDto>(
        `/inventory/transfers/${transfer.id}/approve`,
        {
          method: "POST",
          body: JSON.stringify({ notes: "Approved from transfers dashboard" }),
        },
        accessToken,
      );
      showToast("Transfer order approved successfully", "success");
      triggerRefresh();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to approve transfer";
      showToast(msg, "error");
    }
  };

  const handleDispatch = (transfer: StockTransferDto) => {
    setSelectedTransfer(transfer);
    setIsDispatchOpen(true);
  };

  const handleReceive = (transfer: StockTransferDto) => {
    setSelectedTransfer(transfer);
    setIsReceiveOpen(true);
  };

  const handleViewDetails = (transfer: StockTransferDto) => {
    setSelectedTransfer(transfer);
    setIsDetailOpen(true);
  };

  const handleCancel = async (transfer: StockTransferDto) => {
    const reason = window.prompt("Please enter a cancellation reason:");
    if (!reason || !reason.trim()) return;

    try {
      await fetchApi<StockTransferDto>(
        `/inventory/transfers/${transfer.id}/cancel`,
        {
          method: "POST",
          body: JSON.stringify({ reason: reason.trim() }),
        },
        accessToken,
      );
      showToast("Transfer order cancelled", "info");
      triggerRefresh();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to cancel transfer";
      showToast(msg, "error");
    }
  };

  const topActions = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => setIsCreateOpen(true)}
        className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-bold transition-all shadow-md"
      >
        <Plus className="w-4 h-4" />
        New Stock Transfer
      </button>
    </div>
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Inter-Branch Transfers & In-Transit Custody"
        subtitle="Bale Robe Central Hub ↔ Ginir Branch replenishment with in-transit isolation & breakage logging"
        actions={topActions}
      >
        <div className="space-y-6">
          {/* KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Active In-Transit */}
            <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center gap-3.5 shadow-lg relative overflow-hidden">
              <div className="p-3 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-xl">
                <Truck className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">
                  In-Transit Shipments
                </span>
                <span className="text-2xl font-bold font-mono text-indigo-400">
                  {inTransitCount}
                </span>
                <span className="text-[11px] text-zinc-500 block">
                  Isolated stock on road
                </span>
              </div>
            </div>

            {/* Pending Requests */}
            <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center gap-3.5 shadow-lg">
              <div className="p-3 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-xl">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">
                  Pending Requests
                </span>
                <span className="text-2xl font-bold font-mono text-amber-400">
                  {requestedCount}
                </span>
                <span className="text-[11px] text-zinc-500 block">
                  Awaiting approval
                </span>
              </div>
            </div>

            {/* Completed Transferred */}
            <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center gap-3.5 shadow-lg">
              <div className="p-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">
                  Completed Shipments
                </span>
                <span className="text-2xl font-bold font-mono text-emerald-400">
                  {receivedCount}
                </span>
                <span className="text-[11px] text-zinc-500 block">
                  Received at destination
                </span>
              </div>
            </div>

            {/* Total Breakage */}
            <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center gap-3.5 shadow-lg">
              <div className="p-3 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">
                  Transit Breakage
                </span>
                <span className="text-2xl font-bold font-mono text-rose-400">
                  {totalBreakage.toLocaleString()}{" "}
                  <span className="text-xs font-normal">btls</span>
                </span>
                <span className="text-[11px] text-zinc-500 block">
                  Audited route loss
                </span>
              </div>
            </div>
          </div>

          {/* Transfers Data Table */}
          <StockTransferListTable
            onViewDetails={handleViewDetails}
            onApprove={handleApprove}
            onDispatch={handleDispatch}
            onReceive={handleReceive}
            onCancel={handleCancel}
            onCreateNew={() => setIsCreateOpen(true)}
            refreshTrigger={refreshTrigger}
          />

          {/* Modals */}
          <CreateTransferModal
            isOpen={isCreateOpen}
            branches={branches}
            onClose={() => setIsCreateOpen(false)}
            onSuccess={(result) => {
              setIsCreateOpen(false);
              showToast(
                `Transfer ${result.transferNumber} created successfully`,
                "success",
              );
              triggerRefresh();
            }}
          />

          <DispatchTransferModal
            isOpen={isDispatchOpen}
            transfer={selectedTransfer}
            onClose={() => {
              setIsDispatchOpen(false);
              setSelectedTransfer(null);
            }}
            onSuccess={(result) => {
              setIsDispatchOpen(false);
              setSelectedTransfer(null);
              showToast(
                `Transfer ${result.transferNumber} dispatched! Stock isolated in-transit.`,
                "success",
              );
              triggerRefresh();
            }}
          />

          <ReceiveTransferModal
            isOpen={isReceiveOpen}
            transfer={selectedTransfer}
            onClose={() => {
              setIsReceiveOpen(false);
              setSelectedTransfer(null);
            }}
            onSuccess={(result) => {
              setIsReceiveOpen(false);
              setSelectedTransfer(null);
              showToast(
                `Transfer ${result.transferNumber} received! Destination stock updated.`,
                "success",
              );
              triggerRefresh();
            }}
          />

          <TransferDetailModal
            isOpen={isDetailOpen}
            transfer={selectedTransfer}
            onClose={() => {
              setIsDetailOpen(false);
              setSelectedTransfer(null);
            }}
          />
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
