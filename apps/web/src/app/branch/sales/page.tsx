"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Plus,
  CheckCircle2,
  AlertCircle,
  Building,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type SaleDto } from "@occd/contracts";
import { SalesTable } from "@/components/sales/SalesTable";
import { CounterSaleModal } from "@/components/sales/CounterSaleModal";
import { ReceiptModal } from "@/components/sales/ReceiptModal";

export default function BranchSalesPage() {
  const { user, branch, accessToken } = useAuth();
  const isSuperAdmin = user?.role === SYSTEM_ROLES.SUPER_ADMIN;

  const [branches, setBranches] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");

  // Load branches if Super Admin
  useEffect(() => {
    if (!isSuperAdmin || !accessToken) return;
    async function loadBranches() {
      try {
        let branchList: Array<{ id: string; name: string; code: string; isActive?: boolean }> = [];
        try {
          branchList = await fetchApi("/branches", {}, accessToken);
        } catch {
          branchList = await fetchApi("/inventory/branches", {}, accessToken);
        }
        const active = (branchList || []).filter((b) => b.isActive !== false);
        setBranches(active);
        if (active.length > 0 && !selectedBranchId) {
          setSelectedBranchId(active[0].id);
        }
      } catch {
        const fallback = [
          { id: "c97926b1-975a-4093-99df-51d5b335e300", name: "Bale Robe Branch", code: "BALE_ROBE" },
          { id: "5761469b-0be4-497e-ab02-5ecf83a61c32", name: "Ginir Branch", code: "GINIR" },
        ];
        setBranches(fallback);
        if (!selectedBranchId) setSelectedBranchId(fallback[0].id);
      }
    }
    loadBranches();
  }, [isSuperAdmin, accessToken, selectedBranchId]);

  const activeBranchId = isSuperAdmin ? selectedBranchId : (user?.branchId || branch?.id || "");
  const activeBranch = branches.find((b) => b.id === activeBranchId);
  const branchName = activeBranch?.name || branch?.name || "Bale Robe Regional Depot";

  const [sales, setSales] = useState<SaleDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [isCounterModalOpen, setIsCounterModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] = useState<SaleDto | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  const loadSales = useCallback(async () => {
    if (!accessToken || !activeBranchId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<{ data: SaleDto[] } | SaleDto[]>(
        `/sales?branchId=${activeBranchId}&limit=100`,
        {},
        accessToken
      );
      const list = Array.isArray(res) ? res : "data" in res && Array.isArray(res.data) ? res.data : [];
      setSales(list);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load sales history.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, activeBranchId]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  const handleViewReceipt = (sale: SaleDto) => {
    setSelectedSaleForReceipt(sale);
    setIsReceiptModalOpen(true);
  };

  const totalSalesAmount = sales.reduce(
    (sum, s) => sum + parseFloat(s.totalAmount || "0"),
    0
  );
  const totalCollected = sales.reduce(
    (sum, s) => sum + parseFloat(s.paidAmount || "0"),
    0
  );
  const totalUnpaid = sales.reduce(
    (sum, s) => sum + parseFloat(s.outstandingAmount || "0"),
    0
  );

  const topActions = (
    <div className="flex items-center gap-3">
      {isSuperAdmin && branches.length > 0 && (
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5">
          <Building className="w-3.5 h-3.5 text-amber-400" />
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="bg-transparent text-xs text-white font-medium outline-none cursor-pointer"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id} className="bg-slate-900 text-white">
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsCounterModalOpen(!isCounterModalOpen)}
        className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl shadow-lg shadow-amber-500/20 transition transform active:scale-95"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>New Counter Sale</span>
      </button>
    </div>
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN, SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Depot Counter POS & Sales"
        subtitle={`Fast walk-in point-of-sale checkout, cash/credit settlement & receipts • ${branchName}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {toastMessage && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-3 text-xs text-emerald-400 shadow-lg animate-in fade-in slide-in-from-top-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-xs text-red-400 shadow-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Embedded On-Page Counter Sale POS Form */}
          {isCounterModalOpen && activeBranchId && (
            <CounterSaleModal
              branchId={activeBranchId}
              isOpen={isCounterModalOpen}
              inline={true}
              onClose={() => setIsCounterModalOpen(false)}
              accessToken={accessToken}
              onSuccess={(sale) => {
                setIsCounterModalOpen(false);
                showToast(`Sale '${sale.saleNumber}' recorded successfully.`);
                loadSales();
                setSelectedSaleForReceipt(sale);
                setIsReceiptModalOpen(true);
              }}
            />
          )}

          {/* KPI Header */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Total Depot Revenue</div>
              <div className="text-2xl font-black text-white font-mono">
                ETB {totalSalesAmount.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500">{sales.length} completed transactions</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Cash Collected at Counter</div>
              <div className="text-2xl font-black text-emerald-400 font-mono">
                ETB {totalCollected.toFixed(2)}
              </div>
              <div className="text-[11px] text-emerald-400/80 font-medium">Settled immediately</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Credit / Accounts Receivable</div>
              <div className="text-2xl font-black text-amber-400 font-mono">
                ETB {totalUnpaid.toFixed(2)}
              </div>
              <div className="text-[11px] text-amber-400/80 font-medium">Outstanding retailer credit</div>
            </div>
          </div>

          {/* Sales History Table */}
          <SalesTable
            sales={sales}
            loading={loading}
            onViewReceipt={handleViewReceipt}
          />

          {/* Receipt Print View */}
          <ReceiptModal
            isOpen={isReceiptModalOpen}
            onClose={() => {
              setIsReceiptModalOpen(false);
              setSelectedSaleForReceipt(null);
            }}
            sale={selectedSaleForReceipt}
          />
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
