"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Building,
  TrendingUp,
  DollarSign,
  Receipt,
  ShieldCheck,
  Warehouse,
  Store,
  Boxes,
  Wine,
  Clock,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  KeyRound,
  Phone,
  ArrowRightLeft,
  UserCheck,
  Truck,
  FileCheck,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type ProductDto,
  type VehicleDto,
  type CustomerDto,
  type StockTransferDto,
  type UserDto,
  type SaleDto,
  type WarehouseBalanceDto,
  type BranchDto,
} from "@occd/contracts";
import {
  getShiftHandovers,
  type ShiftHandoverItem,
} from "@/lib/shift-handover";
import { TransactionDetailView } from "@/components/sales/TransactionDetailView";

interface DashboardStats {
  totalProducts: number;
  totalVehicles: number;
  totalCustomers: number;
  totalTransfers: number;
  totalUsers: number;
  totalWarehouseCrates: number;
  totalSalesVolume: number;
  totalSalesCount: number;
  totalCustomerDebt: number;
  totalCashCollected: number;
  universalCreditLimit: string;
  loading: boolean;
}

const DEMO_PERSONAS = [
  {
    role: "SUPER_ADMIN",
    roleName: "Super Admin",
    fullName: "System Super Administrator",
    username: "superadmin",
    password: "SuperAdmin123!",
    scope: "Global (All Branches)",
  },
  {
    role: "BRANCH_ADMIN",
    roleName: "Bale Robe Admin",
    fullName: "Bale Robe Depot Manager",
    username: "robe_admin",
    password: "RobeAdmin123!",
    scope: "Bale Robe Depot",
  },
  {
    role: "BRANCH_ADMIN",
    roleName: "Ginir Admin",
    fullName: "Ginir Depot Manager",
    username: "ginir_admin",
    password: "GinirAdmin123!",
    scope: "Ginir Outpost Depot",
  },
  {
    role: "SALES",
    roleName: "Counter Sales",
    fullName: "Abebe Kebede",
    username: "sales_abebe",
    password: "SalesPass123!",
    scope: "Bale Robe Counter POS",
  },
  {
    role: "DRIVER",
    roleName: "Route Driver",
    fullName: "Bekele Tadesse",
    username: "driver_bekele",
    password: "DriverPass123!",
    scope: "Bale Robe Route Truck",
  },
  {
    role: "CASHIER",
    roleName: "Cashier & Accountant",
    fullName: "Tigist Haile",
    username: "cashier_tigist",
    password: "CashierPass123!",
    scope: "Bale Robe Financial Desk",
  },
];

export default function AdminDashboardPage() {
  const { accessToken, login } = useAuth();

  const [branches, setBranches] = useState<BranchDto[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");

  const [stats, setStats] = useState<DashboardStats>({
    totalProducts: 0,
    totalVehicles: 0,
    totalCustomers: 0,
    totalTransfers: 0,
    totalUsers: 0,
    totalWarehouseCrates: 0,
    totalSalesVolume: 0,
    totalSalesCount: 0,
    totalCustomerDebt: 0,
    totalCashCollected: 0,
    universalCreditLimit: "25000.00",
    loading: true,
  });

  const [recentSales, setRecentSales] = useState<SaleDto[]>([]);
  const [topDebtors, setTopDebtors] = useState<CustomerDto[]>([]);
  const [stockBalances, setStockBalances] = useState<WarehouseBalanceDto[]>([]);

  // On-Page Inline Receipt Preview (Zero popup modals!)
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] =
    useState<SaleDto | null>(null);

  // Staff Shift Handovers Telemetry
  const [handovers, setHandovers] = useState<ShiftHandoverItem[]>([]);

  // Credit Policy Modal
  const [isCreditPolicyModalOpen, setIsCreditPolicyModalOpen] = useState(false);
  const [editLimitInput, setEditLimitInput] = useState("25000.00");
  const [savingLimit, setSavingLimit] = useState(false);

  // Developer Personas Drawer
  const [showPersonas, setShowPersonas] = useState(false);
  const [switchingRole, setSwitchingRole] = useState<string | null>(null);

  const handleSwitchPersona = async (persona: (typeof DEMO_PERSONAS)[0]) => {
    setSwitchingRole(persona.username);
    try {
      await login(persona.username, persona.password);
    } catch (err) {
      console.error("Failed to switch persona:", err);
    } finally {
      setSwitchingRole(null);
    }
  };

  const loadExecutiveData = useCallback(async () => {
    if (!accessToken) return;
    setStats((s) => ({ ...s, loading: true }));
    try {
      // 1. Fetch active operational branches
      let currentBranches = branches;
      if (currentBranches.length === 0) {
        try {
          const bRes = await fetchApi<BranchDto[]>(
            "/branches",
            {},
            accessToken,
          );
          if (Array.isArray(bRes)) {
            currentBranches = bRes.filter((b) => b.isActive !== false);
            setBranches(currentBranches);
          }
        } catch {
          // branch load fallback
        }
      }

      const canonicalDepotIds = new Set(currentBranches.map((b) => b.id));
      const targetBranchIds =
        selectedBranchId === "ALL"
          ? currentBranches.map((b) => b.id)
          : [selectedBranchId];

      const [productsRes, transfersRes, usersRes, creditLimitRes] =
        await Promise.allSettled([
          fetchApi<ProductDto[]>("/products", {}, accessToken),
          fetchApi<StockTransferDto[]>("/inventory/transfers", {}, accessToken),
          fetchApi<{ data?: UserDto[] } | UserDto[]>("/users", {}, accessToken),
          fetchApi<{ universalCreditLimit: string }>(
            "/settings/credit-limit",
            {},
            accessToken,
          ),
        ]);

      // Products
      let productsCount = 0;
      if (
        productsRes.status === "fulfilled" &&
        Array.isArray(productsRes.value)
      ) {
        productsCount = productsRes.value.length;
      }

      // Vehicles (aggregated strictly across target depots)
      let vehiclesCount = 0;
      try {
        const vehicleResponses = await Promise.all(
          targetBranchIds.map((bid) =>
            fetchApi<VehicleDto[]>(
              `/fleet/vehicles?branchId=${bid}`,
              {},
              accessToken,
            ).catch(() => []),
          ),
        );
        for (const val of vehicleResponses) {
          if (Array.isArray(val)) {
            vehiclesCount += val.length;
          }
        }
      } catch {
        // vehicles fallback
      }

      // Customers & AR Debt (aggregated strictly across target depots)
      let customersCount = 0;
      let customerDebtSum = 0;
      const customerList: CustomerDto[] = [];
      try {
        const custResponses = await Promise.all(
          targetBranchIds.map((bid) =>
            fetchApi<{ items?: CustomerDto[] } | CustomerDto[]>(
              `/customers?branchId=${bid}&limit=100`,
              {},
              accessToken,
            ).catch(() => []),
          ),
        );
        for (const val of custResponses) {
          const rawCust = Array.isArray(val)
            ? val
            : val &&
                typeof val === "object" &&
                "items" in val &&
                Array.isArray(val.items)
              ? val.items
              : [];
          customerList.push(...rawCust);
        }
        customersCount = customerList.length;
        customerDebtSum = customerList.reduce(
          (acc, c) => acc + (parseFloat(c.currentCreditBalance || "0") || 0),
          0,
        );

        // Top 5 Debtors
        const sortedDebtors = [...customerList]
          .filter((c) => parseFloat(c.currentCreditBalance || "0") > 0)
          .sort(
            (a, b) =>
              parseFloat(b.currentCreditBalance || "0") -
              parseFloat(a.currentCreditBalance || "0"),
          )
          .slice(0, 5);
        setTopDebtors(sortedDebtors);
      } catch {
        // customers fallback
      }

      // Transfers (strictly scoped to OCCD canonical depots)
      let transfersCount = 0;
      if (
        transfersRes.status === "fulfilled" &&
        Array.isArray(transfersRes.value)
      ) {
        const rawTransfers = transfersRes.value;
        const scopedTransfers =
          selectedBranchId === "ALL"
            ? rawTransfers.filter(
                (t) =>
                  (t.sourceBranchId &&
                    canonicalDepotIds.has(t.sourceBranchId)) ||
                  (t.destinationBranchId &&
                    canonicalDepotIds.has(t.destinationBranchId)),
              )
            : rawTransfers.filter(
                (t) =>
                  t.sourceBranchId === selectedBranchId ||
                  t.destinationBranchId === selectedBranchId,
              );
        transfersCount = scopedTransfers.length;
      }

      // Users (strictly scoped to OCCD canonical depots)
      let usersCount = 0;
      if (usersRes.status === "fulfilled") {
        const val = usersRes.value;
        const rawUsers = Array.isArray(val)
          ? val
          : val &&
              typeof val === "object" &&
              "data" in val &&
              Array.isArray(val.data)
            ? val.data
            : [];
        const scopedUsers =
          selectedBranchId === "ALL"
            ? rawUsers.filter(
                (u) => !u.branchId || canonicalDepotIds.has(u.branchId),
              )
            : rawUsers.filter((u) => u.branchId === selectedBranchId);
        usersCount = scopedUsers.length;
      }

      // Sales & Cash Collection (aggregated strictly across target depots)
      let salesCount = 0;
      let salesRevenueSum = 0;
      let cashCollectedSum = 0;
      const salesList: SaleDto[] = [];
      try {
        const salesResponses = await Promise.all(
          targetBranchIds.map((bid) =>
            fetchApi<{ items?: SaleDto[] } | SaleDto[]>(
              `/sales?branchId=${bid}&limit=100`,
              {},
              accessToken,
            ).catch(() => []),
          ),
        );
        for (const val of salesResponses) {
          const rawSales = Array.isArray(val)
            ? val
            : val &&
                typeof val === "object" &&
                "items" in val &&
                Array.isArray(val.items)
              ? val.items
              : [];
          salesList.push(...rawSales);
        }
        salesCount = salesList.length;
        salesRevenueSum = salesList.reduce(
          (acc, s) =>
            acc + (parseFloat(s.netAmount || s.totalAmount || "0") || 0),
          0,
        );
        cashCollectedSum = salesList.reduce(
          (acc, s) => acc + (parseFloat(s.paidAmount || "0") || 0),
          0,
        );
        setRecentSales(salesList.slice(0, 8));
      } catch {
        // sales fallback
      }

      // Universal Credit Limit
      let uniLimit = "25000.00";
      if (
        creditLimitRes.status === "fulfilled" &&
        creditLimitRes.value?.universalCreditLimit
      ) {
        uniLimit = creditLimitRes.value.universalCreditLimit;
      }

      // Warehouse Inventory Balances (aggregated strictly across target depots)
      let cratesTotal = 0;
      try {
        const balanceResponses = await Promise.all(
          targetBranchIds.map((bid) =>
            fetchApi<WarehouseBalanceDto[]>(
              `/inventory/balances?branchId=${bid}`,
              {},
              accessToken,
            ).catch(() => []),
          ),
        );
        const allBalances: WarehouseBalanceDto[] = [];
        for (const res of balanceResponses) {
          if (Array.isArray(res)) allBalances.push(...res);
        }
        setStockBalances(allBalances);
        cratesTotal = allBalances.reduce(
          (acc, b) => acc + (Number(b.crates) || 0),
          0,
        );
      } catch {
        // inventory fallback
      }

      setStats({
        totalProducts: productsCount,
        totalVehicles: vehiclesCount,
        totalCustomers: customersCount,
        totalTransfers: transfersCount,
        totalUsers: usersCount,
        totalWarehouseCrates: cratesTotal,
        totalSalesVolume: salesRevenueSum,
        totalSalesCount: salesCount,
        totalCustomerDebt: customerDebtSum,
        totalCashCollected: cashCollectedSum,
        universalCreditLimit: uniLimit,
        loading: false,
      });

      // Load Shift Handovers Telemetry
      const allHandovers = getShiftHandovers();
      const scopedHandovers =
        selectedBranchId !== "ALL"
          ? allHandovers.filter(
              (h) => !h.branchId || h.branchId === selectedBranchId,
            )
          : allHandovers.filter(
              (h) => !h.branchId || canonicalDepotIds.has(h.branchId),
            );
      setHandovers(scopedHandovers);
    } catch {
      setStats((s) => ({ ...s, loading: false }));
    }
  }, [accessToken, selectedBranchId]);

  useEffect(() => {
    loadExecutiveData();
  }, [loadExecutiveData]);

  // Save Credit Limit Policy
  const handleSaveCreditLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const num = parseFloat(editLimitInput);
    if (isNaN(num) || num < 0) return;
    setSavingLimit(true);
    try {
      await fetchApi(
        "/settings/credit-limit",
        {
          method: "PUT",
          body: JSON.stringify({ universalCreditLimit: num.toFixed(2) }),
        },
        accessToken,
      );
      setStats((s) => ({ ...s, universalCreditLimit: num.toFixed(2) }));
      setIsCreditPolicyModalOpen(false);
      loadExecutiveData();
    } catch (err) {
      console.error("Failed to update credit limit:", err);
    } finally {
      setSavingLimit(false);
    }
  };

  // Bottle & Empties Metrics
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
    stats.totalSalesVolume > 0
      ? Math.round((stats.totalCashCollected / stats.totalSalesVolume) * 100)
      : 0;

  // Group stockBalances by Brand for Executive Stock Telemetry
  const brandStockSummaries: Record<
    string,
    {
      brandName: string;
      crates: number;
      bottles: number;
      branchBreakdown: Record<string, { branchName: string; crates: number }>;
    }
  > = {};

  stockBalances.forEach((bal) => {
    const brand = bal.productName || bal.variantName || "Beverage Item";
    if (!brandStockSummaries[brand]) {
      brandStockSummaries[brand] = {
        brandName: brand,
        crates: 0,
        bottles: 0,
        branchBreakdown: {},
      };
    }
    const crt =
      Number(bal.crates) ||
      Math.floor((bal.availableQuantity || 0) / (bal.unitsPerCrate || 24));
    const btl = Number(bal.availableQuantity) || 0;
    brandStockSummaries[brand].crates += crt;
    brandStockSummaries[brand].bottles += btl;

    const bName = bal.branchName || bal.branchCode || "Central Depot";
    if (!brandStockSummaries[brand].branchBreakdown[bName]) {
      brandStockSummaries[brand].branchBreakdown[bName] = {
        branchName: bName,
        crates: 0,
      };
    }
    brandStockSummaries[brand].branchBreakdown[bName].crates += crt;
  });

  const brandStockList = Object.values(brandStockSummaries).sort(
    (a, b) => b.crates - a.crates,
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Super Admin Executive Operations"
        subtitle="Operations command & strategic decision telemetry across all regional branch depots"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadExecutiveData}
              title="Refresh Live Telemetry"
              className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 border border-slate-700 hover:border-slate-600 transition cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${stats.loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setEditLimitInput(stats.universalCreditLimit);
                setIsCreditPolicyModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-bold shadow-lg shadow-emerald-950/40 transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                Credit Ceiling: ETB{" "}
                {parseFloat(stats.universalCreditLimit).toLocaleString()}
              </span>
            </button>
          </div>
        }
      >
        <div className="w-full space-y-6">
          {/* 1. OPERATIONS SCOPE SELECTOR (Global vs Specific Depot) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-400 font-bold">
                <Building className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Depot Telemetry Scope
                </div>
                <div className="text-sm font-black text-white">
                  {selectedBranchId === "ALL"
                    ? "Consolidated Enterprise (All Distribution Depots)"
                    : branches.find((b) => b.id === selectedBranchId)?.name ||
                      "Specific Depot"}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {selectedBranchId === "ALL"
                    ? "Aggregated Enterprise Totals = Bale Robe Central Depot + Ginir Branch"
                    : `Telemetry filtered exclusively to ${branches.find((b) => b.id === selectedBranchId)?.name || "selected depot"}`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 overflow-x-auto">
              <button
                type="button"
                onClick={() => setSelectedBranchId("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  selectedBranchId === "ALL"
                    ? "bg-red-600 text-white shadow-md shadow-red-900/40"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                🌐 Consolidated (All Depots)
              </button>
              {branches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBranchId(b.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    selectedBranchId === b.id
                      ? "bg-red-600 text-white shadow-md shadow-red-900/40"
                      : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  🏢{" "}
                  {b.name
                    .replace("Regional Depot", "")
                    .replace("Branch", "")
                    .trim()}
                </button>
              ))}
            </div>
          </div>

          {/* 2. THE EXECUTIVE CORE PULSE (4 High-Impact Numbers for Decision Making) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Revenue Invoiced */}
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
                  : stats.totalSalesVolume.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Transactions Logged:</span>
                <strong className="text-emerald-400 font-mono">
                  {stats.totalSalesCount} Sales
                </strong>
              </div>
            </div>

            {/* Cash Collected */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-lg">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold">
                  2. Cash & Transfers Collected
                </span>
                <DollarSign className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-black font-mono text-cyan-400">
                ETB{" "}
                {stats.loading
                  ? "..."
                  : stats.totalCashCollected.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Collection Rate:</span>
                <strong className="text-cyan-400 font-mono">
                  {cashCollectionRate}% Collected
                </strong>
              </div>
            </div>

            {/* Customer AR Debt */}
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
                  4. Warehouse Stock (Depots)
                </span>
                <Warehouse className="w-4 h-4 text-purple-400" />
              </div>
              <div className="text-2xl font-black font-mono text-purple-300">
                {stats.loading
                  ? "..."
                  : stats.totalWarehouseCrates.toLocaleString()}{" "}
                <span className="text-xs font-sans text-slate-400 font-normal">
                  Crates
                </span>
              </div>
              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Delivery Fleet:</span>
                <strong className="text-purple-300 font-mono">
                  {stats.totalVehicles} Trucks Assigned
                </strong>
              </div>
            </div>
          </div>

          {/* ON-PAGE INLINE TRANSACTION AUDIT VIEW (Zero popup modals!) */}
          {selectedSaleForReceipt && (
            <TransactionDetailView
              sale={selectedSaleForReceipt}
              onClose={() => setSelectedSaleForReceipt(null)}
            />
          )}

          {/* STAFF SHIFT HANDOVERS TELEMETRY WIDGET */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 font-bold">
                  <FileCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white tracking-tight flex items-center gap-2">
                    <span>
                      Frontline Staff Shift Closings & Cash Office Sign-Off
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-mono font-bold">
                      {handovers.length} Shifts Today
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Live operational telemetry: Driver route reconciliations &
                    counter sales cash drawer handovers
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

            {handovers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 bg-slate-950/40 rounded-2xl border border-slate-800/60">
                No shift handovers logged yet today. When Route Driver Bekele or
                Counter Seller Abebe submits end-of-shift closing, telemetry
                reflects here in real time.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {handovers.map((h) => (
                  <div
                    key={h.id}
                    className={`p-4 rounded-2xl border transition space-y-3 ${
                      h.status === "VERIFIED"
                        ? "bg-slate-950/80 border-emerald-500/30"
                        : "bg-slate-950 border-amber-500/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                            h.channel === "VEHICLE"
                              ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                              : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          }`}
                        >
                          {h.channel === "VEHICLE" ? (
                            <Truck className="w-4 h-4" />
                          ) : (
                            <Store className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-white">
                              {h.staffName}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              (
                              {h.channel === "VEHICLE"
                                ? `Route Truck ${h.vehiclePlate || "TRK-01"}`
                                : "Counter POS"}
                              )
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">
                            Depot: {h.branchName} • Shift #{h.shiftNumber}
                          </span>
                        </div>
                      </div>

                      <div>
                        {h.status === "VERIFIED" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>
                              Verified by {h.verifiedBy || "Cashier Tigist"}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse">
                            <Clock className="w-3 h-3" />
                            <span>Awaiting Cash Count</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Telemetry Stats */}
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">
                          Products Sold
                        </span>
                        <strong className="text-white font-mono">
                          {h.productsSold.reduce((s, p) => s + p.crates, 0)}{" "}
                          Crates
                        </strong>
                      </div>
                      <div className="bg-emerald-500/10 border border-emerald-500/20 p-2 rounded-xl">
                        <span className="text-[10px] text-slate-400 block">
                          Physical Cash
                        </span>
                        <strong className="text-emerald-400 font-mono">
                          ETB {h.finance.cashCollected.toFixed(2)}
                        </strong>
                      </div>
                      <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">
                          Empties Swapped
                        </span>
                        <strong className="text-cyan-400 font-mono">
                          {h.bottles.emptiesReturnedCrates} Crates
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. LOSS PREVENTION: BOTTLE & CRATE RISK METER (Margin Protection) */}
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
                    Loss prevention telemetry: Tracking physical empty crates
                    swapped vs. bottle credit owed by shops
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
                  Gross returnable glass delivered today
                </div>
              </div>
            </div>
          </div>

          {/* 3B. BEVERAGE STOCK ON HAND BY BRAND (Depot Inventory & Reorder Intelligence) */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold">
                  <Boxes className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">
                    Beverage Stock on Hand by Brand
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Live crate inventory to drive factory purchase and depot
                    replenishment
                  </p>
                </div>
              </div>
              <Link
                href="/admin/inventory"
                className="text-xs font-bold text-purple-400 hover:text-purple-300 transition flex items-center gap-1"
              >
                <span>Full Inventory Matrix</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {brandStockList.length === 0 ? (
              <div className="py-6 text-center text-slate-500 text-xs">
                No inventory records available for the selected scope.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {brandStockList.map((brand) => {
                  const isLow = brand.crates < 20;
                  const isHealthy = brand.crates >= 80;

                  return (
                    <div
                      key={brand.brandName}
                      className="bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 rounded-2xl p-3.5 space-y-2.5 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-xs text-white line-clamp-1">
                          {brand.brandName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                            isLow
                              ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                              : isHealthy
                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {isLow
                            ? "Low Stock"
                            : isHealthy
                              ? "Optimal"
                              : "Moderate"}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between">
                        <div>
                          <div className="text-lg font-black font-mono text-white">
                            {brand.crates.toLocaleString()}{" "}
                            <span className="text-[10px] text-slate-400 font-sans font-normal">
                              Crates
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {brand.bottles.toLocaleString()} units
                          </div>
                        </div>
                      </div>

                      {selectedBranchId === "ALL" &&
                        Object.keys(brand.branchBreakdown).length > 0 && (
                          <div className="pt-2 border-t border-slate-800/60 text-[10px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                            {Object.values(brand.branchBreakdown).map((b) => (
                              <span key={b.branchName}>
                                {b.branchName}:{" "}
                                <strong className="text-slate-200 font-mono">
                                  {b.crates} crt
                                </strong>
                              </span>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. STRATEGIC DECISION-MAKING PANELS (Side-by-Side: Top Debtors vs Depot Comparison) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Panel A: Top Indebted Customers (Credit Decision Making) */}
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
                      Customers with highest outstanding debt
                    </p>
                  </div>
                </div>
                <Link
                  href="/admin/customers"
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
                          No outstanding customer credit balances found.
                        </td>
                      </tr>
                    ) : (
                      topDebtors.map((cust) => {
                        const debt = parseFloat(
                          cust.currentCreditBalance || "0",
                        );
                        const limit = parseFloat(
                          cust.creditLimit ||
                            stats.universalCreditLimit ||
                            "25000",
                        );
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

            {/* Panel B: Depots Operations Network & Inter-Branch Flow */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold">
                    <Warehouse className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">
                      Depot Network Comparison
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Bale Robe Central Hub vs. Ginir Outpost
                    </p>
                  </div>
                </div>
                <Link
                  href="/admin/transfers"
                  className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition flex items-center gap-1"
                >
                  <ArrowRightLeft className="w-3 h-3" />
                  <span>Stock Transfers ({stats.totalTransfers})</span>
                </Link>
              </div>

              <div className="space-y-3">
                {branches.map((b, idx) => {
                  return (
                    <div
                      key={b.id}
                      className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <strong className="text-white text-xs font-bold">
                            {b.name}
                          </strong>
                          <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                            {idx === 0 ? "Central Depot" : "Branch Depot"}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Region: {b.region || "Operational"} • Universal
                          Credit: ETB{" "}
                          {parseFloat(
                            stats.universalCreditLimit,
                          ).toLocaleString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href="/branch/cashier"
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
                        >
                          Cash Desk
                        </Link>
                        <Link
                          href="/admin/inventory"
                          className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-md shadow-purple-900/40 transition"
                        >
                          Stock
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Fast Executive Actions Bar */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-center">
                <Link
                  href="/admin/inventory"
                  className="p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 transition text-xs text-slate-300 font-bold flex flex-col items-center gap-1"
                >
                  <Warehouse className="w-4 h-4 text-purple-400" />
                  <span>+ Factory Intake</span>
                </Link>
                <Link
                  href="/admin/transfers"
                  className="p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 transition text-xs text-slate-300 font-bold flex flex-col items-center gap-1"
                >
                  <ArrowRightLeft className="w-4 h-4 text-indigo-400" />
                  <span>+ Inter-Branch Transfer</span>
                </Link>
                <Link
                  href="/admin/users"
                  className="p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 transition text-xs text-slate-300 font-bold flex flex-col items-center gap-1"
                >
                  <UserCheck className="w-4 h-4 text-blue-400" />
                  <span>+ Manage Staff</span>
                </Link>
              </div>
            </div>
          </div>

          {/* 5. LIVE COMMERCIAL TRANSACTIONS AUDIT STREAM */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-600/10 text-emerald-400 flex items-center justify-center font-bold">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">
                    Commercial Transactions Stream
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Auditing recent route sales and counter invoices
                  </p>
                </div>
              </div>
              <Link
                href="/branch/sales"
                className="text-xs font-bold text-emerald-400 hover:text-emerald-300 transition flex items-center gap-1"
              >
                <span>Full Invoices Table</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400 font-bold">
                    <th className="pb-3 pl-2">Invoice #</th>
                    <th className="pb-3">Customer / Retailer</th>
                    <th className="pb-3">Channel & Staff</th>
                    <th className="pb-3">Bottle Return</th>
                    <th className="pb-3 text-right">Gross Total</th>
                    <th className="pb-3 text-right">Paid</th>
                    <th className="pb-3 text-right">Credit</th>
                    <th className="pb-3 text-center">Payment Status</th>
                    <th className="pb-3 pr-2 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {recentSales.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-slate-500"
                      >
                        No transactions recorded in this scope.
                      </td>
                    </tr>
                  ) : (
                    recentSales.map((sale) => {
                      const bottleMatch = sale.notes?.match(
                        /\[BOTTLE:\s*([^\]]+)\]/,
                      );
                      const bInfo = bottleMatch ? bottleMatch[1] : null;
                      const isFull = bInfo?.includes("FULL_EXCHANGE");
                      const isCredit = bInfo?.includes("BOTTLE_CREDIT");

                      return (
                        <tr
                          key={sale.id}
                          className="hover:bg-slate-800/30 transition"
                        >
                          <td className="py-3.5 pl-2 font-mono font-bold text-white">
                            {sale.saleNumber}
                          </td>
                          <td className="py-3.5 font-medium text-slate-200">
                            {sale.customerName || "Customer"}
                          </td>
                          <td className="py-3.5">
                            {sale.channel === "VEHICLE" ? (
                              <span className="text-blue-400 font-medium">
                                Route Truck (Driver Bekele)
                              </span>
                            ) : (
                              <span className="text-amber-400 font-medium">
                                Counter POS (Seller Abebe)
                              </span>
                            )}
                          </td>
                          <td className="py-3.5">
                            {bInfo ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  isFull
                                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                                    : isCredit
                                      ? "bg-rose-500/15 text-rose-400 border border-rose-500/20"
                                      : "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                                }`}
                              >
                                <Wine className="w-3 h-3" />
                                <span>
                                  {isFull
                                    ? "Full Swap"
                                    : isCredit
                                      ? "Bottle Debt"
                                      : "Partial"}
                                </span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500">
                                1-to-1 Swapped
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 text-right font-mono font-bold text-white">
                            ETB{" "}
                            {parseFloat(
                              sale.netAmount || sale.totalAmount || "0",
                            ).toFixed(2)}
                          </td>
                          <td className="py-3.5 text-right font-mono text-emerald-400 font-bold">
                            ETB {parseFloat(sale.paidAmount || "0").toFixed(2)}
                          </td>
                          <td className="py-3.5 text-right font-mono text-amber-400 font-bold">
                            ETB{" "}
                            {parseFloat(sale.outstandingAmount || "0").toFixed(
                              2,
                            )}
                          </td>
                          <td className="py-3.5 text-center">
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
                          <td className="py-3.5 pr-2 text-right">
                            <button
                              onClick={() => {
                                setSelectedSaleForReceipt(sale);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                              title="View Receipt"
                            >
                              <Receipt className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 6. COMPACT COLLAPSIBLE DEVELOPER / QA SIMULATION PERSONAS (At bottom) */}
          <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-4 space-y-3">
            <button
              type="button"
              onClick={() => setShowPersonas(!showPersonas)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-bold text-slate-300">
                  Developer & Role Simulation Switcher
                </span>
                <span className="text-[10px] text-slate-500">
                  ({DEMO_PERSONAS.length} pre-configured accounts)
                </span>
              </div>
              <span className="text-xs text-indigo-400 font-bold hover:underline">
                {showPersonas ? "Hide Switcher" : "Open Switcher"}
              </span>
            </button>

            {showPersonas && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
                {DEMO_PERSONAS.map((p) => (
                  <div
                    key={p.username}
                    className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-white">{p.fullName}</strong>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                        {p.role}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{p.scope}</div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-900 font-mono text-[10px]">
                      <span className="text-slate-500 truncate">
                        {p.username}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSwitchPersona(p)}
                        className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition cursor-pointer"
                      >
                        {switchingRole === p.username ? "..." : "Switch"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Universal Credit Policy Modal */}
        {isCreditPolicyModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="relative w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-3xl p-6 shadow-2xl text-white space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-sm font-black text-white">
                    Universal Credit Policy
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreditPolicyModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Configure the flat universal credit limit automatically assigned
                to new retailers and enforced across both Bale Robe Depot and
                Ginir Outpost.
              </p>

              <form onSubmit={handleSaveCreditLimit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    Credit Ceiling (ETB):
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={editLimitInput}
                    onChange={(e) => setEditLimitInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-base font-mono font-bold text-white outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreditPolicyModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingLimit}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/40 transition"
                  >
                    {savingLimit ? "Saving..." : "Save Policy"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}
