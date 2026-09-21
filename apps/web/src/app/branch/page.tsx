"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Warehouse,
  Truck,
  Receipt,
  MapPin,
  ArrowRight,
  Boxes,
  ShieldCheck,
  TrendingUp,
  RefreshCw,
  Store,
  Users,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { MorningShiftOpeningPanel } from "@/components/admin/MorningShiftOpeningPanel";

interface BranchStats {
  totalCrates: number;
  totalTrucks: number;
  totalCustomers: number;
  totalSalesToday: number;
  salesVolumeToday: number;
  loading: boolean;
}

export default function BranchDashboardPage() {
  const { user, branch, accessToken } = useAuth();

  const activeBranchId = user?.branchId || branch?.id || "";
  const branchName = branch?.name || (user?.branchId ? "Assigned Depot" : "Bale Robe Regional Depot");

  const [stats, setStats] = useState<BranchStats>({
    totalCrates: 0,
    totalTrucks: 0,
    totalCustomers: 0,
    totalSalesToday: 0,
    salesVolumeToday: 0,
    loading: true,
  });

  const loadBranchData = async () => {
    if (!accessToken) return;
    try {
      const qBranch = activeBranchId ? `?branchId=${activeBranchId}` : "";

      const [balancesRes, vehiclesRes, customersRes, salesRes] = await Promise.allSettled([
        fetchApi<Array<{ crates?: number; displayQuantity?: string }>>(`/inventory/balances${qBranch}`, {}, accessToken),
        fetchApi<unknown[]>(`/fleet/vehicles${qBranch}`, {}, accessToken),
        fetchApi<{ items?: unknown[] } | unknown[]>(`/customers${qBranch}`, {}, accessToken),
        fetchApi<{ items?: Array<{ totalAmount?: string; createdAt?: string }> } | unknown[]>(`/sales${qBranch}`, {}, accessToken),
      ]);

      // Calculate Crates
      let cratesSum = 0;
      if (balancesRes.status === "fulfilled" && Array.isArray(balancesRes.value)) {
        cratesSum = balancesRes.value.reduce((acc, item) => acc + (Number(item.crates) || 0), 0);
      }

      // Calculate Trucks
      let trucksCount = 0;
      if (vehiclesRes.status === "fulfilled" && Array.isArray(vehiclesRes.value)) {
        trucksCount = vehiclesRes.value.length;
      }

      // Calculate Customers
      let customersCount = 0;
      if (customersRes.status === "fulfilled") {
        const val = customersRes.value;
        if (Array.isArray(val)) customersCount = val.length;
        else if (val && typeof val === "object" && "items" in val && Array.isArray(val.items)) {
          customersCount = val.items.length;
        }
      }

      // Calculate Sales
      let salesCount = 0;
      let revenueSum = 0;
      if (salesRes.status === "fulfilled") {
        const val = salesRes.value;
        const items: Array<{ totalAmount?: string }> = Array.isArray(val)
          ? (val as Array<{ totalAmount?: string }>)
          : val && typeof val === "object" && "items" in val && Array.isArray((val as { items: unknown[] }).items)
          ? ((val as { items: Array<{ totalAmount?: string }> }).items)
          : [];
        salesCount = items.length;
        revenueSum = items.reduce((acc: number, s) => acc + (parseFloat(s.totalAmount || "0") || 0), 0);
      }

      setStats({
        totalCrates: cratesSum,
        totalTrucks: trucksCount,
        totalCustomers: customersCount,
        totalSalesToday: salesCount,
        salesVolumeToday: revenueSum,
        loading: false,
      });
    } catch {
      setStats((prev) => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    loadBranchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, activeBranchId]);

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN, SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Branch Operations Hub"
        subtitle={`Regional distribution center control • ${branchName}`}
        actions={
          <button
            type="button"
            onClick={loadBranchData}
            title="Refresh Depot Live Data"
            className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 border border-slate-700 hover:border-slate-600 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        }
      >
        <div className="w-full space-y-8">
          {/* Branch Hero Banner with high-contrast executive theme */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500/15 via-slate-900 to-slate-950 border border-amber-500/30 p-6 sm:p-8 shadow-2xl">
            <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-wider">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Depot Station: {branchName}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {branchName} Operations Hub
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Operating with regional tenant isolation. All warehouse stock receipts, staff allocations, retailer credit limits, and cashier handovers strictly bind to this depot.
                </p>
              </div>

              {/* Daily Operations Stations Trigger */}
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Link
                  href="/branch/fleet"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-blue-300 border border-slate-700 text-xs font-bold transition active:scale-95"
                >
                  <Boxes className="w-4 h-4 text-blue-400" />
                  <span>Daily Stock & Dispatch</span>
                </Link>
                <Link
                  href="/branch/sales"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-md shadow-amber-500/20 transition active:scale-95"
                >
                  <Receipt className="w-4 h-4" />
                  <span>Counter POS Hub</span>
                </Link>
                <Link
                  href="/driver"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 text-xs font-bold transition active:scale-95"
                >
                  <Truck className="w-4 h-4 text-indigo-400" />
                  <span>Driver Route Console</span>
                </Link>
                <Link
                  href="/branch/cashier"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition active:scale-95"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Cashier Desk</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Daily Operations Shift & Staff Stock Handover Panel */}
          <MorningShiftOpeningPanel
            branchName={branchName}
            branchId={activeBranchId}
            onShiftOpened={loadBranchData}
          />

          {/* Live Depot KPI Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* Warehouse Stock */}
            <Link
              href="/branch/inventory"
              className="bg-slate-900/80 border border-slate-800 hover:border-amber-500/50 rounded-2xl p-4 transition group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400 group-hover:scale-110 transition">
                  <Warehouse className="w-4 h-4" />
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-amber-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white">
                  {stats.loading ? "..." : `${stats.totalCrates.toLocaleString()} Crt`}
                </div>
                <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Depot Warehouse Stock</div>
              </div>
            </Link>

            {/* Delivery Trucks */}
            <Link
              href="/branch/fleet"
              className="bg-slate-900/80 border border-slate-800 hover:border-blue-500/50 rounded-2xl p-4 transition group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:scale-110 transition">
                  <Truck className="w-4 h-4" />
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-blue-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white">
                  {stats.loading ? "..." : `${stats.totalTrucks} Trucks`}
                </div>
                <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Assigned Delivery Fleet</div>
              </div>
            </Link>

            {/* Local Retailers */}
            <Link
              href="/branch/customers"
              className="bg-slate-900/80 border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-4 transition group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition">
                  <Store className="w-4 h-4" />
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-emerald-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white">
                  {stats.loading ? "..." : stats.totalCustomers}
                </div>
                <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Retail Accounts</div>
              </div>
            </Link>

            {/* Invoiced Sales */}
            <Link
              href="/branch/sales"
              className="bg-slate-900/80 border border-slate-800 hover:border-cyan-500/50 rounded-2xl p-4 transition group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white">
                  {stats.loading ? "..." : `ETB ${stats.salesVolumeToday.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                </div>
                <div className="text-[11px] font-semibold text-slate-400 mt-0.5">
                  {stats.totalSalesToday} Invoices Processed
                </div>
              </div>
            </Link>
          </div>

          {/* Operational Module Navigation Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Depot Inventory */}
            <Link
              href="/branch/inventory"
              className="group relative overflow-hidden bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-amber-500/50 rounded-3xl p-6 transition-all duration-300 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:scale-110 transition">
                  <Warehouse className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-amber-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Open Depot Warehouse</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-amber-300 transition">
                Warehouse Inventory & Shipments
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Manage local warehouse balances, physical crate counts, factory shipment receiving manifests, and stock count adjustments.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
                <Boxes className="w-3.5 h-3.5 text-amber-400" />
                <span>Strict crate unit math & zero negative-stock enforcement</span>
              </div>
            </Link>

            {/* Fleet & Dispatch */}
            <Link
              href="/branch/fleet"
              className="group relative overflow-hidden bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-blue-500/50 rounded-3xl p-6 transition-all duration-300 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 group-hover:scale-110 transition">
                  <Truck className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-blue-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Open Fleet Staging</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-blue-300 transition">
                Vehicle Fleet & Mobile Loading
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Register delivery trucks, assign branch route drivers, dispatch mobile inventory loading manifests, and reconcile evening stock & breakages.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                <span>Capacity checks & 2-phase truck dispatch invariants</span>
              </div>
            </Link>

            {/* Customer Accounts */}
            <Link
              href="/branch/customers"
              className="group relative overflow-hidden bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-emerald-500/50 rounded-3xl p-6 transition-all duration-300 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition">
                  <Users className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-emerald-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Open Customer Accounts</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-emerald-300 transition">
                Customer Accounts & Credit
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Register local retailers and beverage stockists, monitor outstanding debt, manage credit ceilings, and record debt settlements with official receipts.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Credit cap enforcement & live debt balance tracking</span>
              </div>
            </Link>

            {/* Counter POS Sales */}
            <Link
              href="/branch/sales"
              className="group relative overflow-hidden bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/50 rounded-3xl p-6 transition-all duration-300 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition">
                  <Receipt className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-cyan-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Open Counter POS</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-cyan-300 transition">
                Depot Counter POS & Sales
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Fast walk-in point-of-sale checkout, live crate & loose bottle calculations, cash/credit settlements, official distribution receipts, and ledger auditing.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                <span>Instant fiscal numbering & automatic stock deduction</span>
              </div>
            </Link>

            {/* Cashier Desk Oversight */}
            <Link
              href="/branch/cashier"
              className="group relative overflow-hidden bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-emerald-500/50 rounded-3xl p-6 transition-all duration-300 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-emerald-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Oversee Cashier Desk</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-emerald-300 transition">
                Cashier Desk & Reconciliation Oversight
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Oversee cashier cash and credit matching: review counter seller sales, route driver collections, verify math balance, and sign off on daily cash custody.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Real-time math verification & cashier cash acceptance logs</span>
              </div>
            </Link>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
