"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Receipt,
  Building,
  User,
  LogOut,
  ArrowLeft,
  Plus,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type SaleDto } from "@occd/contracts";
import { SalesTable } from "@/components/sales/SalesTable";
import { CounterSaleModal } from "@/components/sales/CounterSaleModal";
import { ReceiptModal } from "@/components/sales/ReceiptModal";

export default function BranchSalesPage() {
  const { user, branch, logout, accessToken } = useAuth();
  const branchId = user?.branchId || branch?.id || "";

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
    if (!accessToken || !branchId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<{ data: SaleDto[] } | SaleDto[]>(
        `/sales?branchId=${branchId}&limit=100`,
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
  }, [accessToken, branchId]);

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

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Header */}
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <Link
              href="/branch"
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Back to Branch Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="w-9 h-9 rounded-xl bg-amber-600 flex items-center justify-center text-white font-bold">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[11px] text-amber-400 font-bold uppercase tracking-wider">
                Sales Ledger & Depot Point of Sale
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">
                {branch?.name || "Assigned Branch"}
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

        {/* Main Content */}
        <main className="flex-1 p-6 sm:p-10 max-w-7xl mx-auto w-full space-y-6">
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

          {/* Action Header & KPIs */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-800/50 border border-slate-700/60 rounded-3xl p-6">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-semibold">
                <Building className="w-3.5 h-3.5" /> {branch?.name || "Branch Depot"} Sales Terminal
              </div>
              <h1 className="text-xl font-black">Counter & Mobile Sales Ledger</h1>
            </div>

            <button
              onClick={() => setIsCounterModalOpen(true)}
              className="px-5 py-3 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs transition shadow-lg flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>New Counter POS Sale</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Total Gross Sales Volume</div>
              <div className="text-2xl font-black text-white font-mono">
                ETB {totalSalesAmount.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500">{sales.length} transactions executed</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Cash / Digital Collections</div>
              <div className="text-2xl font-black text-emerald-400 font-mono">
                ETB {totalCollected.toFixed(2)}
              </div>
              <div className="text-[11px] text-emerald-400/80 font-medium">
                Immediate cash & mobile bank settlements
              </div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Credit Extended (Outstanding)</div>
              <div className="text-2xl font-black text-amber-400 font-mono">
                ETB {totalUnpaid.toFixed(2)}
              </div>
              <div className="text-[11px] text-amber-400/80 font-medium">
                Customer debt billed to accounts
              </div>
            </div>
          </div>

          {/* Sales History Table */}
          <SalesTable
            sales={sales}
            loading={loading}
            onViewReceipt={handleViewReceipt}
          />

          {/* Counter POS Modal */}
          <CounterSaleModal
            branchId={branchId}
            isOpen={isCounterModalOpen}
            onClose={() => setIsCounterModalOpen(false)}
            accessToken={accessToken}
            onSuccess={(sale) => {
              showToast(`Sale '${sale.saleNumber}' completed successfully.`);
              loadSales();
              // Immediately show printable receipt
              setSelectedSaleForReceipt(sale);
              setIsReceiptModalOpen(true);
            }}
          />

          {/* Printable Receipt Modal */}
          <ReceiptModal
            sale={selectedSaleForReceipt}
            isOpen={isReceiptModalOpen}
            onClose={() => setIsReceiptModalOpen(false)}
          />
        </main>
      </div>
    </ProtectedRoute>
  );
}
