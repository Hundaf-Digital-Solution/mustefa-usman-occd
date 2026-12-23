"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/lib/toast-context";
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
  DollarSign,
  Wine,
  CheckCircle2,
  Clock,
  Phone,
  PlusCircle,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type SaleDto, type CustomerDto } from "@occd/contracts";
import { TransactionDetailView } from "@/components/sales/TransactionDetailView";

interface BranchStats {
  totalCrates: number;
  totalTrucks: number;
  totalCustomers: number;
  totalSalesToday: number;
  salesVolumeToday: number;
  totalCashCollected: number;
  totalCustomerDebt: number;
  loading: boolean;
}

export default function BranchDashboardPage() {
  const { user, branch, accessToken } = useAuth();
  const toast = useToast();

  const activeBranchId = user?.branchId || branch?.id || "";
  const branchName =
    branch?.name ||
    (user?.branchId ? "Assigned Depot" : "Bale Robe Regional Depot");

  const [stats, setStats] = useState<BranchStats>({
    totalCrates: 0,
    totalTrucks: 0,
    totalCustomers: 0,
    totalSalesToday: 0,
    salesVolumeToday: 0,
    totalCashCollected: 0,
    totalCustomerDebt: 0,
    loading: true,
  });

  const [recentSales, setRecentSales] = useState<SaleDto[]>([]);
  const [topDebtors, setTopDebtors] = useState<CustomerDto[]>([]);
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] =
    useState<SaleDto | null>(null);

  const loadBranchData = useCallback(
    async (isManualRefresh = false) => {
      if (!accessToken) return;
      setStats((prev) => ({ ...prev, loading: true }));
      try {
        const qBranch = activeBranchId ? `?branchId=${activeBranchId}` : "";
        const qBranchLimit = activeBranchId
          ? `?branchId=${activeBranchId}&limit=100`
          : "?limit=100";

        const [balancesRes, vehiclesRes, customersRes, salesRes] =
          await Promise.allSettled([
            fetchApi<Array<{ crates?: number; displayQuantity?: string }>>(
              `/inventory/balances${qBranch}`,
              {},
              accessToken,
            ),
            fetchApi<unknown[]>(`/fleet/vehicles${qBranch}`, {}, accessToken),
            fetchApi<{ items?: CustomerDto[] } | CustomerDto[]>(
              `/customers${qBranchLimit}`,
              {},
              accessToken,
            ),
            fetchApi<{ items?: SaleDto[] } | SaleDto[]>(
              `/sales${qBranchLimit}`,
              {},
              accessToken,
            ),
          ]);

        // 1. Crates in Warehouse
        let cratesSum = 0;
        if (
          balancesRes.status === "fulfilled" &&
          Array.isArray(balancesRes.value)
        ) {
          cratesSum = balancesRes.value.reduce(
            (acc, item) => acc + (Number(item.crates) || 0),
            0,
          );
        }

        // 2. Trucks
        let trucksCount = 0;
        if (
          vehiclesRes.status === "fulfilled" &&
          Array.isArray(vehiclesRes.value)
        ) {
          trucksCount = vehiclesRes.value.length;
        }

        // 3. Customers & AR Debt
        let customersCount = 0;
        let customerDebtSum = 0;
        let customerList: CustomerDto[] = [];
        if (customersRes.status === "fulfilled") {
          const val = customersRes.value;
          customerList = Array.isArray(val)
            ? val
            : val &&
                typeof val === "object" &&
                "items" in val &&
                Array.isArray(val.items)
              ? val.items
              : [];
          customersCount = customerList.length;
          customerDebtSum = customerList.reduce(
            (acc, c) => acc + (parseFloat(c.currentCreditBalance || "0") || 0),
            0,
          );

          // Top 5 debtors
          const sortedDebtors = [...customerList]
            .filter((c) => parseFloat(c.currentCreditBalance || "0") > 0)
            .sort(
              (a, b) =>
                parseFloat(b.currentCreditBalance || "0") -
                parseFloat(a.currentCreditBalance || "0"),
            )
            .slice(0, 5);
          setTopDebtors(sortedDebtors);
        }

        // 4. Sales & Cash Collections
        let salesCount = 0;
        let revenueSum = 0;
        let cashCollectedSum = 0;
        let salesList: SaleDto[] = [];
        if (salesRes.status === "fulfilled") {
          const val = salesRes.value;
          salesList = Array.isArray(val)
            ? val
            : val &&
                typeof val === "object" &&
                "items" in val &&
                Array.isArray(val.items)
              ? val.items
              : [];
          salesCount = salesList.length;
          revenueSum = salesList.reduce(
            (acc, s) =>
              acc + (parseFloat(s.netAmount || s.totalAmount || "0") || 0),
            0,
          );
          cashCollectedSum = salesList.reduce(
            (acc, s) => acc + (parseFloat(s.paidAmount || "0") || 0),
            0,
          );
          setRecentSales(salesList.slice(0, 6));
        }

        setStats({
          totalCrates: cratesSum,
          totalTrucks: trucksCount,
          totalCustomers: customersCount,
          totalSalesToday: salesCount,
          salesVolumeToday: revenueSum,
          totalCashCollected: cashCollectedSum,
          totalCustomerDebt: customerDebtSum,
          loading: false,
        });

        if (isManualRefresh) {
          toast.success("Depot operational telemetry refreshed");
        }
      } catch {
        setStats((prev) => ({ ...prev, loading: false }));
        if (isManualRefresh) {
          toast.error("Failed to refresh depot telemetry");
        }
      }
    },
    [accessToken, activeBranchId, toast],
  );

  useEffect(() => {
    loadBranchData();
  }, [loadBranchData]);

  // Bottle & Empties Risk Calculations
  let totalEmptiesSwappedCrates = 0;
  let totalBottleCreditCrates = 0;

  recentSales.forEach((s) => {
    const match = s.notes?.match(/\[BOTTLE:\s*([^\]]+)\]/);
    if (match) {
      const info = match[1];
      const retMatch = info.match(/Returned:\s*(\d+)/);
      const credMatch = info.match(/Bottle Credit:\s*(\d+)/);
      if (retMatch) totalEmptiesSwappedCrates += parseInt(retMatch[1]) || 0;
      if (credMatch) totalBottleCreditCrates += parseInt(credMatch[1]) || 0;
    } else {
      const rgbCrates = (s.items || []).reduce((acc, it) => {
        const isRgb =
          it.packagingType === "RGB" ||
          !it.packagingType ||
          it.packagingType.toLowerCase().includes("bottle");
        return isRgb
          ? acc + Math.floor(it.quantity / (it.unitsPerCrate || 24))
          : acc;
      }, 0);
      totalEmptiesSwappedCrates += rgbCrates;
    }
  });

  const totalBottlesCirculation =
    totalEmptiesSwappedCrates + totalBottleCreditCrates;
  const bottleReturnRate =
    totalBottlesCirculation > 0
      ? Math.round((totalEmptiesSwappedCrates / totalBottlesCirculation) * 100)
      : 100;

  const cashCollectionRate =
    stats.salesVolumeToday > 0
      ? Math.round((stats.totalCashCollected / stats.salesVolumeToday) * 100)
      : 0;

  return (
    <ProtectedRoute
      allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN, SYSTEM_ROLES.SUPER_ADMIN]}
    >
      <AppShell
        title="Branch Operations Hub"
        subtitle={`Regional distribution center control • ${branchName}`}
        actions={
          <button
            type="button"
            onClick={() => loadBranchData(true)}
            title="Refresh Depot Live Data"
            className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 border border-slate-700 hover:border-slate-600 transition cursor-pointer"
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
                  Operating with regional tenant isolation. All warehouse stock
                  receipts, staff allocations, retailer credit limits, and
                  cashier handovers strictly bind to this depot.
                </p>
              </div>

              {/* Daily Operations Quick Action Badges */}
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Link
                  href="/branch/dispatch/assign?channel=COUNTER"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-md shadow-amber-500/20 transition active:scale-95"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Assign Counter</span>
                </Link>
                <Link
                  href="/branch/dispatch/assign?channel=VEHICLE"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition active:scale-95"
                >
                  <Truck className="w-4 h-4" />
                  <span>Assign Truck</span>
                </Link>
                <Link
                  href="/branch/sales/top-up"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-bold transition active:scale-95"
                >
                  <Boxes className="w-4 h-4 text-amber-400" />
                  <span>Issue Top-Up</span>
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

          {/* 1. EXECUTIVE CORE PULSE (4 High-Impact Operational Numbers matching Super Admin) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Invoiced Sales */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-lg">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold">
                  1. Total Invoiced Sales
                </span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black font-mono text-white">
                ETB{" "}
                {stats.loading
                  ? "..."
                  : stats.salesVolumeToday.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Transactions Logged:</span>
                <strong className="text-emerald-400 font-mono">
                  {stats.totalSalesToday} Invoices
                </strong>
              </div>
            </div>

            {/* Cash Collected */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-lg">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold">
                  2. Cash Collections Today
                </span>
                <DollarSign className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-black font-mono text-cyan-400">
                ETB{" "}
                {stats.loading
                  ? "..."
                  : stats.totalCashCollected.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Collection Rate:</span>
                <strong className="text-cyan-400 font-mono">
                  {cashCollectionRate}% Collected
                </strong>
              </div>
            </div>

            {/* Retailer AR Debt */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-lg">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold">
                  3. Retailer AR Debt Exposure
                </span>
                <Store className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black font-mono text-amber-400">
                ETB{" "}
                {stats.loading
                  ? "..."
                  : stats.totalCustomerDebt.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Active Retailers:</span>
                <strong className="text-amber-400 font-mono">
                  {stats.totalCustomers} Accounts
                </strong>
              </div>
            </div>

            {/* Warehouse Stock */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-lg">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold">
                  4. Warehouse Stock (Depot)
                </span>
                <Warehouse className="w-4 h-4 text-purple-400" />
              </div>
              <div className="text-2xl font-black font-mono text-purple-300">
                {stats.loading ? "..." : stats.totalCrates.toLocaleString()}{" "}
                <span className="text-xs font-sans text-slate-400 font-normal">
                  Crates
                </span>
              </div>
              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Delivery Fleet:</span>
                <strong className="text-purple-300 font-mono">
                  {stats.totalTrucks} Trucks Assigned
                </strong>
              </div>
            </div>
          </div>

          {/* 2. QUICK OPERATIONAL ACTION CARDS (6 Interactive Launchpads) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <Link
              href="/branch/dispatch/assign?channel=COUNTER"
              className="bg-slate-900/90 border border-slate-800 hover:border-amber-500/50 p-4 rounded-2xl flex flex-col justify-between transition group shadow-md"
            >
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-white group-hover:text-amber-300 transition">
                  Assign Counter
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Morning stock picker
                </div>
              </div>
            </Link>

            <Link
              href="/branch/dispatch/assign?channel=VEHICLE"
              className="bg-slate-900/90 border border-slate-800 hover:border-blue-500/50 p-4 rounded-2xl flex flex-col justify-between transition group shadow-md"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-white group-hover:text-blue-300 transition">
                  Assign Route Truck
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Driver delivery payload
                </div>
              </div>
            </Link>

            <Link
              href="/branch/sales/top-up"
              className="bg-slate-900/90 border border-slate-800 hover:border-emerald-500/50 p-4 rounded-2xl flex flex-col justify-between transition group shadow-md"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                <Boxes className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-white group-hover:text-emerald-300 transition">
                  Issue Top-Up
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Mid-day replenishment
                </div>
              </div>
            </Link>

            <Link
              href="/branch/cashier"
              className="bg-slate-900/90 border border-slate-800 hover:border-indigo-500/50 p-4 rounded-2xl flex flex-col justify-between transition group shadow-md"
            >
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-white group-hover:text-indigo-300 transition">
                  Cashier Desk
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Cash sign-off & audit
                </div>
              </div>
            </Link>

            <Link
              href="/branch/invoices"
              className="bg-slate-900/90 border border-slate-800 hover:border-cyan-500/50 p-4 rounded-2xl flex flex-col justify-between transition group shadow-md"
            >
              <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-white group-hover:text-cyan-300 transition">
                  Sales Ledger
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Invoices & receipts
                </div>
              </div>
            </Link>

            <Link
              href="/branch/inventory"
              className="bg-slate-900/90 border border-slate-800 hover:border-purple-500/50 p-4 rounded-2xl flex flex-col justify-between transition group shadow-md"
            >
              <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                <Warehouse className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-white group-hover:text-purple-300 transition">
                  Warehouse Stock
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Physical crate balances
                </div>
              </div>
            </Link>
          </div>

          {/* ON-PAGE INLINE TRANSACTION AUDIT VIEW (Zero popup modals!) */}
          {selectedSaleForReceipt && (
            <TransactionDetailView
              sale={selectedSaleForReceipt}
              onClose={() => setSelectedSaleForReceipt(null)}
            />
          )}

          {/* 4. LOSS PREVENTION: BOTTLE & CRATE RISK METER */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold">
                  <Wine className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white tracking-tight flex items-center gap-2">
                    <span>Returnable Glass Bottle & Crate Risk Meter</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                      {bottleReturnRate}% Return Health
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Depot loss prevention telemetry: Physical empty crates
                    returned vs. bottle credit owed by shops
                  </p>
                </div>
              </div>
              <Link
                href="/branch/cashier"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition shrink-0"
              >
                <span>Oversee Cashier Desk</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-slate-950/60 p-4 rounded-2xl border border-emerald-500/20 space-y-1">
                <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Empties Swapped
                  (1-to-1)
                </span>
                <div className="text-xl font-black font-mono text-white">
                  {totalEmptiesSwappedCrates.toLocaleString()} Crates
                </div>
                <div className="text-[10px] text-slate-400">
                  Safely returned into depot yard
                </div>
              </div>

              <div className="bg-slate-950/60 p-4 rounded-2xl border border-rose-500/20 space-y-1">
                <span className="text-[11px] font-bold text-rose-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Bottle Credit (Empties Owed)
                </span>
                <div className="text-xl font-black font-mono text-rose-400">
                  {totalBottleCreditCrates.toLocaleString()} Crates
                </div>
                <div className="text-[10px] text-rose-400/80">
                  Retailers must return upon next delivery
                </div>
              </div>

              <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 space-y-1">
                <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                  <Boxes className="w-3.5 h-3.5 text-cyan-400" /> Total Bottle
                  Circulation
                </span>
                <div className="text-xl font-black font-mono text-cyan-300">
                  {totalBottlesCirculation.toLocaleString()} Crates
                </div>
                <div className="text-[10px] text-slate-400">
                  Gross returnable glass active today
                </div>
              </div>
            </div>
          </div>

          {/* 5. STRATEGIC PANELS: TOP DEBTORS & RECENT DEPOT INVOICES */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Panel A: Top Indebted Retailers */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">
                      Top Indebted Retailers (Credit Risk)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Customers with highest outstanding debt at this depot
                    </p>
                  </div>
                </div>
                <Link
                  href="/branch/customers"
                  className="text-xs font-bold text-amber-400 hover:text-amber-300 transition flex items-center gap-1"
                >
                  <span>All Customers</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400 font-bold">
                      <th className="pb-2.5 pl-1">Retailer / Shop</th>
                      <th className="pb-2.5 text-right">Debt Balance</th>
                      <th className="pb-2.5 text-right">Credit Ceiling</th>
                      <th className="pb-2.5 pr-1 text-right">Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {topDebtors.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-6 text-center text-slate-500 text-xs"
                        >
                          No outstanding customer credit balances found at this
                          depot.
                        </td>
                      </tr>
                    ) : (
                      topDebtors.map((cust) => {
                        const debt = parseFloat(
                          cust.currentCreditBalance || "0",
                        );
                        const limit = parseFloat(cust.creditLimit || "25000");
                        const usage =
                          limit > 0 ? Math.round((debt / limit) * 100) : 0;
                        const isNearLimit = usage >= 80;

                        return (
                          <tr
                            key={cust.id}
                            className="hover:bg-slate-800/30 transition"
                          >
                            <td className="py-3 pl-1">
                              <div className="font-bold text-white">
                                {cust.name}
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                {cust.businessName || "Retail Shop"} •{" "}
                                <Phone className="w-2.5 h-2.5" /> {cust.phone}
                              </div>
                            </td>
                            <td className="py-3 text-right font-mono font-bold text-amber-400">
                              ETB {debt.toFixed(2)}
                            </td>
                            <td className="py-3 text-right font-mono text-slate-400">
                              ETB {limit.toFixed(2)}
                            </td>
                            <td className="py-3 pr-1 text-right">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  isNearLimit
                                    ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                    : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                }`}
                              >
                                {usage}% Used
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Panel B: Recent Invoiced Sales */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">
                      Recent Depot Invoices
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Live sales stream across counter POS and route trucks
                    </p>
                  </div>
                </div>
                <Link
                  href="/branch/invoices"
                  className="text-xs font-bold text-cyan-400 hover:text-cyan-300 transition flex items-center gap-1"
                >
                  <span>All Invoices</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400 font-bold">
                      <th className="pb-2.5 pl-1">Invoice #</th>
                      <th className="pb-2.5">Channel</th>
                      <th className="pb-2.5 text-right">Total</th>
                      <th className="pb-2.5 text-center">Status</th>
                      <th className="pb-2.5 pr-1 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {recentSales.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-6 text-center text-slate-500 text-xs"
                        >
                          No recent sales logged yet today.
                        </td>
                      </tr>
                    ) : (
                      recentSales.map((sale) => (
                        <tr
                          key={sale.id}
                          className="hover:bg-slate-800/30 transition"
                        >
                          <td className="py-3 pl-1 font-mono font-bold text-white">
                            {sale.saleNumber}
                          </td>
                          <td className="py-3">
                            {sale.channel === "VEHICLE" ? (
                              <span className="text-blue-400 font-semibold flex items-center gap-1">
                                <Truck className="w-3 h-3" /> Route Truck
                              </span>
                            ) : (
                              <span className="text-amber-400 font-semibold flex items-center gap-1">
                                <Store className="w-3 h-3" /> Counter POS
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right font-mono font-bold text-white">
                            ETB{" "}
                            {parseFloat(
                              sale.netAmount || sale.totalAmount || "0",
                            ).toFixed(2)}
                          </td>
                          <td className="py-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                sale.paymentStatus === "PAID"
                                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                  : sale.paymentStatus === "PARTIAL"
                                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                    : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                              }`}
                            >
                              {sale.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3 pr-1 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSaleForReceipt(sale);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                              title="View Receipt"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
