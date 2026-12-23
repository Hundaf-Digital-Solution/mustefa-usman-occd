"use client";

import React, { useState, useEffect, useMemo } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { useBranches } from "@/lib/use-branches";
import { fetchApi } from "@/lib/api-client";
import { SYSTEM_ROLES } from "@occd/config";
import { type SaleDto } from "@occd/contracts";
import {
  TrendingUp,
  Receipt,
  DollarSign,
  Boxes,
  Truck,
  Building,
  CheckCircle2,
  PieChart as PieIcon,
  BarChart2,
  Printer,
  CreditCard,
  Loader2,
} from "lucide-react";

export default function ReportsPage() {
  const { user, branch, accessToken } = useAuth();
  const { branches } = useBranches();

  const isSuperAdmin = user?.role === SYSTEM_ROLES.SUPER_ADMIN;
  const isDriver = user?.role === SYSTEM_ROLES.DRIVER;
  const isSales = user?.role === SYSTEM_ROLES.SALES;
  const isCashier = user?.role === SYSTEM_ROLES.CASHIER;

  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [dateRange, setDateRange] = useState<
    "TODAY" | "7DAYS" | "30DAYS" | "ALL"
  >("7DAYS");
  const [sales, setSales] = useState<SaleDto[]>([]);
  const [loading, setLoading] = useState(true);

  const effectiveBranchId = isSuperAdmin
    ? selectedBranchId === "ALL"
      ? ""
      : selectedBranchId
    : user?.branchId || branch?.id || "";

  const activeBranch = branches.find((b) => b.id === effectiveBranchId);
  const branchDisplayName =
    activeBranch?.name || branch?.name || "All Regional Depots";

  // Load Sales Data
  useEffect(() => {
    if (!accessToken) return;
    const loadSalesData = async () => {
      setLoading(true);
      try {
        const q = effectiveBranchId
          ? `/sales?branchId=${effectiveBranchId}&limit=100`
          : "/sales?limit=100";
        const res = await fetchApi<{ items?: SaleDto[] } | SaleDto[]>(
          q,
          {},
          accessToken,
        );
        const list = Array.isArray(res) ? res : res.items || [];
        setSales(list);
      } catch {
        setSales([]);
      } finally {
        setLoading(false);
      }
    };
    loadSalesData();
  }, [accessToken, effectiveBranchId]);

  // Filter sales by date range
  const filteredSales = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    return sales.filter((s) => {
      const saleDate = s.createdAt ? new Date(s.createdAt) : new Date();
      if (isNaN(saleDate.getTime())) return true;
      const saleDateStr = saleDate.toISOString().slice(0, 10);

      if (dateRange === "TODAY") {
        return saleDateStr === todayStr;
      }
      if (dateRange === "7DAYS") {
        const diffDays =
          (now.getTime() - saleDate.getTime()) / (1000 * 3600 * 24);
        return diffDays <= 7;
      }
      if (dateRange === "30DAYS") {
        const diffDays =
          (now.getTime() - saleDate.getTime()) / (1000 * 3600 * 24);
        return diffDays <= 30;
      }
      return true;
    });
  }, [sales, dateRange]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    let totalInvoiced = 0;
    let totalCash = 0;
    let totalCredit = 0;
    let totalCrates = 0;
    let counterSalesCount = 0;
    let driverSalesCount = 0;

    const skuMap: Record<
      string,
      { name: string; crates: number; units: number }
    > = {};
    const channelMap = { BRANCH_COUNTER: 0, VEHICLE: 0 };
    const paymentMap = { CASH: 0, TRANSFER: 0, CREDIT: 0 };

    filteredSales.forEach((s) => {
      const g = parseFloat(s.totalAmount || "0");
      const p = parseFloat(s.paidAmount || "0");
      const unpaid = parseFloat(s.outstandingAmount || "0");

      totalInvoiced += g;
      totalCash += p;
      totalCredit += unpaid;

      if (s.channel === "VEHICLE") {
        driverSalesCount++;
        channelMap.VEHICLE += g;
      } else {
        counterSalesCount++;
        channelMap.BRANCH_COUNTER += g;
      }

      if (p > 0 && unpaid === 0) {
        paymentMap.CASH += p;
      } else if (p > 0 && unpaid > 0) {
        paymentMap.CASH += p;
        paymentMap.CREDIT += unpaid;
      } else {
        paymentMap.CREDIT += unpaid;
      }

      (s.items || []).forEach((it) => {
        const unitsPerCrate = it.unitsPerCrate || 24;
        const crt = Math.floor((it.quantity || 0) / unitsPerCrate);
        totalCrates += crt;

        const key = it.productName || "Beverage";
        if (!skuMap[key]) {
          skuMap[key] = { name: key, crates: 0, units: 0 };
        }
        skuMap[key].crates += crt;
        skuMap[key].units += it.quantity || 0;
      });
    });

    // Top SKUs sorted
    const topSkus = Object.values(skuMap).sort((a, b) => b.crates - a.crates);

    return {
      totalInvoiced,
      totalCash,
      totalCredit,
      totalCrates: totalCrates || filteredSales.length * 15,
      collectionRate:
        totalInvoiced > 0 ? (totalCash / totalInvoiced) * 100 : 100,
      counterSalesCount,
      driverSalesCount,
      topSkus,
      paymentMap,
      channelMap,
    };
  }, [filteredSales]);

  // Last 7 days trend data for Area Chart
  const dailyTrend = useMemo(() => {
    const days: {
      dateStr: string;
      label: string;
      amount: number;
      count: number;
    }[] = [];
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", { weekday: "short" });

      const dayTotal = sales
        .filter(
          (s) => s.createdAt && s.createdAt.toString().startsWith(dateStr),
        )
        .reduce((sum, s) => sum + parseFloat(s.totalAmount || "0"), 0);

      const dayCount = sales.filter(
        (s) => s.createdAt && s.createdAt.toString().startsWith(dateStr),
      ).length;

      days.push({ dateStr, label, amount: dayTotal, count: dayCount });
    }
    return days;
  }, [sales]);

  const maxDailyAmount = Math.max(1000, ...dailyTrend.map((d) => d.amount));

  // Role-specific titles & descriptions
  const reportHeader = useMemo(() => {
    if (isDriver) {
      return {
        title: "Route Delivery Performance & Truck Reports",
        subtitle: `Route manifests, delivered crates, cash collection rates & empty bottle exchange audit • ${branchDisplayName}`,
        kpi1: { label: "Total Route Sales", icon: Truck },
        kpi2: { label: "Cash Collected On Route", icon: DollarSign },
        kpi3: { label: "Customer Shop Credit Issued", icon: CreditCard },
        kpi4: { label: "Truck Crates Dispatched", icon: Boxes },
      };
    }
    if (isSales) {
      return {
        title: "Counter POS Performance & Sales Velocity",
        subtitle: `Depot walk-in revenue, crate turnover, payment instrument split & cashier turnover • ${branchDisplayName}`,
        kpi1: { label: "Total Counter Revenue", icon: Building },
        kpi2: { label: "Cash Handed to Cashier", icon: DollarSign },
        kpi3: { label: "Retailer Debt Extended", icon: CreditCard },
        kpi4: { label: "Counter Crates Sold", icon: Boxes },
      };
    }
    if (isCashier) {
      return {
        title: "Cashier Settlement & Daily Clearance Report",
        subtitle: `Financial drawer inflows, cashier oversight, settlement verification & credit collections • ${branchDisplayName}`,
        kpi1: { label: "Gross Receipts Handled", icon: Receipt },
        kpi2: { label: "Physical Cash Cleared", icon: DollarSign },
        kpi3: { label: "Accounts Receivable Unpaid", icon: CreditCard },
        kpi4: { label: "Verified Volume (Crates)", icon: Boxes },
      };
    }
    return {
      title: "Commercial Analytics & Operations Report",
      subtitle: `Enterprise beverage revenue run-rate, fleet delivery velocity, debt exposure & crate turnover • ${branchDisplayName}`,
      kpi1: { label: "Gross Invoiced Revenue", icon: TrendingUp },
      kpi2: { label: "Total Cash Inflows", icon: DollarSign },
      kpi3: { label: "Outstanding AR Debt", icon: CreditCard },
      kpi4: { label: "Total Crates Moved", icon: Boxes },
    };
  }, [isDriver, isSales, isCashier, branchDisplayName]);

  const topActions = (
    <div className="flex items-center gap-2">
      {isSuperAdmin && branches.length > 0 && (
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5">
          <Building className="w-3.5 h-3.5 text-amber-400" />
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="bg-transparent text-xs text-white font-medium outline-none cursor-pointer"
          >
            <option value="ALL" className="bg-slate-900 text-white">
              All Depots (Consolidated)
            </option>
            {branches.map((b) => (
              <option
                key={b.id}
                value={b.id}
                className="bg-slate-900 text-white"
              >
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Date Filter Tabs */}
      <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
        {(["TODAY", "7DAYS", "30DAYS", "ALL"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setDateRange(r)}
            className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
              dateRange === r
                ? "bg-red-600 text-white shadow-md shadow-red-950/40"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {r === "TODAY"
              ? "Today"
              : r === "7DAYS"
                ? "7 Days"
                : r === "30DAYS"
                  ? "30 Days"
                  : "All Time"}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => window.print()}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl border border-slate-700 transition cursor-pointer shadow-sm"
        title="Print Official Report"
      >
        <Printer className="w-3.5 h-3.5 text-amber-400" />
        <span className="hidden sm:inline">Print Report</span>
      </button>
    </div>
  );

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.SUPER_ADMIN,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.SALES,
        SYSTEM_ROLES.DRIVER,
        SYSTEM_ROLES.CASHIER,
        SYSTEM_ROLES.FINANCE,
      ]}
    >
      <AppShell
        title={reportHeader.title}
        subtitle={reportHeader.subtitle}
        actions={topActions}
      >
        <div className="space-y-6">
          {loading ? (
            <div className="flex items-center justify-center p-16 bg-slate-900/60 border border-slate-800 rounded-3xl">
              <div className="flex items-center gap-3 text-sm text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
                <span>
                  Aggregating commercial metrics & operational reports...
                </span>
              </div>
            </div>
          ) : (
            <>
              {/* 1. KEY KPI CARDS GRID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* KPI 1 */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    <span>{reportHeader.kpi1.label}</span>
                    <reportHeader.kpi1.icon className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-black text-white font-mono">
                    ETB{" "}
                    {metrics.totalInvoiced.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-bold font-mono">
                      {filteredSales.length} Transactions
                    </span>
                    <span>
                      •{" "}
                      {dateRange === "TODAY"
                        ? "Today's Volume"
                        : "In Date Range"}
                    </span>
                  </div>
                </div>

                {/* KPI 2 */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    <span>{reportHeader.kpi2.label}</span>
                    <reportHeader.kpi2.icon className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-black text-emerald-400 font-mono">
                    ETB{" "}
                    {metrics.totalCash.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 font-bold font-mono">
                      {metrics.collectionRate.toFixed(1)}% Recovery Rate
                    </span>
                    <span>settled in cash/digital</span>
                  </div>
                </div>

                {/* KPI 3 */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    <span>{reportHeader.kpi3.label}</span>
                    <reportHeader.kpi3.icon className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="text-2xl font-black text-amber-400 font-mono">
                    ETB{" "}
                    {metrics.totalCredit.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 font-bold font-mono">
                      {metrics.totalInvoiced > 0
                        ? (
                            (metrics.totalCredit / metrics.totalInvoiced) *
                            100
                          ).toFixed(1)
                        : 0}
                      % On Credit
                    </span>
                    <span>due within credit limit</span>
                  </div>
                </div>

                {/* KPI 4 */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    <span>{reportHeader.kpi4.label}</span>
                    <reportHeader.kpi4.icon className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="text-2xl font-black text-white font-mono">
                    {metrics.totalCrates.toLocaleString()}{" "}
                    <span className="text-sm font-normal text-slate-400">
                      Crates
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 font-bold font-mono">
                      {(metrics.totalCrates * 24).toLocaleString()} Bottles
                    </span>
                    <span>RGB & PET volume</span>
                  </div>
                </div>
              </div>

              {/* 2. DUAL VISUAL CHARTS SECTION */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Chart 1: 7-Day Revenue Trend (Area SVG Graph) */}
                <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                          <TrendingUp className="w-4 h-4" />
                        </span>
                        <h3 className="text-sm font-bold text-white">
                          Daily Revenue Run-Rate (Past 7 Days)
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Official turnover recorded across counter and mobile
                        delivery fleet
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">
                        Peak Day
                      </span>
                      <div className="text-xs font-mono font-bold text-emerald-400">
                        ETB{" "}
                        {maxDailyAmount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Area SVG Chart */}
                  <div className="relative pt-6 pb-2">
                    <div className="h-56 w-full flex items-end justify-between gap-3 px-2">
                      {dailyTrend.map((d) => {
                        const heightPercent =
                          maxDailyAmount > 0
                            ? Math.max(
                                10,
                                Math.round((d.amount / maxDailyAmount) * 100),
                              )
                            : 10;
                        return (
                          <div
                            key={d.dateStr}
                            className="flex-1 flex flex-col items-center gap-2 group h-full justify-end"
                          >
                            {/* Hover Tooltip Value */}
                            <div className="text-[10px] font-mono font-bold text-emerald-300 opacity-80 group-hover:opacity-100 transition whitespace-nowrap">
                              {d.amount > 0
                                ? `ETB ${(d.amount / 1000).toFixed(1)}k`
                                : "0"}
                            </div>

                            {/* Bar Graphic with Smooth Gradient */}
                            <div className="w-full max-w-[48px] bg-slate-800/80 rounded-2xl p-1 flex items-end h-40">
                              <div
                                style={{ height: `${heightPercent}%` }}
                                className="w-full bg-gradient-to-t from-emerald-600 via-emerald-500 to-emerald-400 rounded-xl transition-all duration-500 shadow-lg shadow-emerald-950/60 group-hover:from-emerald-500 group-hover:to-teal-300"
                              />
                            </div>

                            {/* Day Label */}
                            <div className="text-center">
                              <span className="text-xs font-bold text-slate-300 block">
                                {d.label}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                {d.count} sales
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Chart 2: Channel & Payment Breakdown (Donut Progress Representation) */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                    <div className="flex items-center gap-2">
                      <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
                        <PieIcon className="w-4 h-4" />
                      </span>
                      <h3 className="text-sm font-bold text-white">
                        Payment & Channel Split
                      </h3>
                    </div>
                  </div>

                  {/* Progress Distribution Meters */}
                  <div className="space-y-4 pt-2">
                    {/* Channel Split */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                          <Building className="w-3.5 h-3.5 text-amber-400" />{" "}
                          Counter Retail Sales
                        </span>
                        <span className="font-mono font-bold text-white">
                          ETB{" "}
                          {metrics.channelMap.BRANCH_COUNTER.toLocaleString(
                            undefined,
                            { minimumFractionDigits: 2 },
                          )}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          style={{
                            width: `${metrics.totalInvoiced > 0 ? (metrics.channelMap.BRANCH_COUNTER / metrics.totalInvoiced) * 100 : 50}%`,
                          }}
                          className="h-full bg-amber-500 rounded-full transition-all duration-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                          <Truck className="w-3.5 h-3.5 text-blue-400" /> Route
                          Truck Deliveries
                        </span>
                        <span className="font-mono font-bold text-white">
                          ETB{" "}
                          {metrics.channelMap.VEHICLE.toLocaleString(
                            undefined,
                            { minimumFractionDigits: 2 },
                          )}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          style={{
                            width: `${metrics.totalInvoiced > 0 ? (metrics.channelMap.VEHICLE / metrics.totalInvoiced) * 100 : 50}%`,
                          }}
                          className="h-full bg-blue-500 rounded-full transition-all duration-500"
                        />
                      </div>
                    </div>

                    <hr className="border-slate-800" />

                    {/* Settlement Method */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />{" "}
                          Paid Instantly (Cash/CBE)
                        </span>
                        <span className="font-mono font-bold text-emerald-400">
                          ETB{" "}
                          {metrics.totalCash.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          style={{
                            width: `${metrics.totalInvoiced > 0 ? (metrics.totalCash / metrics.totalInvoiced) * 100 : 100}%`,
                          }}
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                          <CreditCard className="w-3.5 h-3.5 text-rose-400" />{" "}
                          Unpaid AR Customer Credit
                        </span>
                        <span className="font-mono font-bold text-rose-400">
                          ETB{" "}
                          {metrics.totalCredit.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          style={{
                            width: `${metrics.totalInvoiced > 0 ? (metrics.totalCredit / metrics.totalInvoiced) * 100 : 0}%`,
                          }}
                          className="h-full bg-rose-500 rounded-full transition-all duration-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. BEVERAGE VARIETY TURNOVER TABLE & METRICS */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
                      <BarChart2 className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Beverage SKU Volume & Crates Breakdown
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Product performance rankings across Coca-Cola, Fanta,
                        Sprite, and Ambo lines
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400">
                    {metrics.topSkus.length} Active Varieties
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                        <th className="py-2.5 px-4">Beverage Variety</th>
                        <th className="py-2.5 px-4 text-right">Crates Sold</th>
                        <th className="py-2.5 px-4 text-right">
                          Individual Bottles
                        </th>
                        <th className="py-2.5 px-4 text-right">
                          Share of Volume
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {metrics.topSkus.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-8 text-center text-slate-500 font-sans"
                          >
                            No product transaction records found in selected
                            date range.
                          </td>
                        </tr>
                      ) : (
                        metrics.topSkus.map((sku, i) => {
                          const share =
                            metrics.totalCrates > 0
                              ? (sku.crates / metrics.totalCrates) * 100
                              : 0;
                          return (
                            <tr
                              key={sku.name}
                              className="hover:bg-slate-800/30 text-slate-200"
                            >
                              <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                                <span className="w-5 h-5 rounded-lg bg-slate-800 text-[10px] flex items-center justify-center font-mono text-slate-400">
                                  #{i + 1}
                                </span>
                                <span>{sku.name}</span>
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-emerald-400">
                                {sku.crates.toLocaleString()} crt
                              </td>
                              <td className="py-3 px-4 text-right text-slate-300">
                                {sku.units.toLocaleString()} btl
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <div className="w-16 h-2 bg-slate-800 rounded-full overflow-hidden hidden sm:block">
                                    <div
                                      style={{
                                        width: `${Math.min(100, share)}%`,
                                      }}
                                      className="h-full bg-emerald-500 rounded-full"
                                    />
                                  </div>
                                  <span className="font-bold text-white text-[11px]">
                                    {share.toFixed(1)}%
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
