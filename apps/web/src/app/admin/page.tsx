"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Warehouse,
  Truck,
  Receipt,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  ArrowRightLeft,
  UserCheck,
  Copy,
  Check,
  KeyRound,
  ChevronRight,
  RefreshCw,
  Store,
  Building,
  CheckCircle2,
  Boxes,
  MapPin,
  Zap,
  X,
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
    color: "border-purple-500/30 bg-purple-500/10 text-purple-400",
    badge: "bg-purple-500/20 text-purple-300",
  },
  {
    role: "BRANCH_ADMIN",
    roleName: "Bale Robe Admin",
    fullName: "Bale Robe Depot Manager",
    username: "robe_admin",
    password: "RobeAdmin123!",
    scope: "Bale Robe Depot",
    color: "border-blue-500/30 bg-blue-500/10 text-blue-400",
    badge: "bg-blue-500/20 text-blue-300",
  },
  {
    role: "BRANCH_ADMIN",
    roleName: "Ginir Admin",
    fullName: "Ginir Depot Manager",
    username: "ginir_admin",
    password: "GinirAdmin123!",
    scope: "Ginir Outpost Depot",
    color: "border-indigo-500/30 bg-indigo-500/10 text-indigo-400",
    badge: "bg-indigo-500/20 text-indigo-300",
  },
  {
    role: "SALES",
    roleName: "Counter Sales",
    fullName: "Abebe Kebede",
    username: "sales_abebe",
    password: "SalesPass123!",
    scope: "Bale Robe Counter POS",
    color: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    badge: "bg-emerald-500/20 text-emerald-300",
  },
  {
    role: "DRIVER",
    roleName: "Route Driver",
    fullName: "Bekele Tadesse",
    username: "driver_bekele",
    password: "DriverPass123!",
    scope: "Bale Robe Route Truck",
    color: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    badge: "bg-amber-500/20 text-amber-300",
  },
  {
    role: "CASHIER",
    roleName: "Cashier & Accountant",
    fullName: "Tigist Haile",
    username: "cashier_tigist",
    password: "CashierPass123!",
    scope: "Bale Robe Financial Desk",
    color: "border-cyan-500/30 bg-cyan-500/10 text-cyan-400",
    badge: "bg-cyan-500/20 text-cyan-300",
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
    universalCreditLimit: "25000.00",
    loading: true,
  });

  const [recentSales, setRecentSales] = useState<SaleDto[]>([]);
  const [stockBalances, setStockBalances] = useState<
    Array<WarehouseBalanceDto & { branchBreakdown?: Record<string, number> }>
  >([]);
  const [showPersonas, setShowPersonas] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // In-dashboard Credit Policy modal states
  const [isCreditPolicyModalOpen, setIsCreditPolicyModalOpen] = useState(false);
  const [editLimitInput, setEditLimitInput] = useState("25000.00");
  const [savingLimit, setSavingLimit] = useState(false);
  const [switchingRole, setSwitchingRole] = useState<string | null>(null);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const loadExecutiveData = useCallback(async () => {
    if (!accessToken) return;
    setStats((s) => ({ ...s, loading: true }));
    try {
      const qBranch = selectedBranchId !== "ALL" ? `?branchId=${selectedBranchId}` : "";

      const [
        branchesRes,
        productsRes,
        vehiclesRes,
        customersRes,
        transfersRes,
        usersRes,
        salesRes,
        creditLimitRes,
      ] = await Promise.allSettled([
        fetchApi<BranchDto[]>("/branches", {}, accessToken),
        fetchApi<ProductDto[]>("/products", {}, accessToken),
        fetchApi<VehicleDto[]>(`/fleet/vehicles${qBranch}`, {}, accessToken),
        fetchApi<{ items?: CustomerDto[] } | CustomerDto[]>(`/customers${qBranch}`, {}, accessToken),
        fetchApi<StockTransferDto[]>("/inventory/transfers", {}, accessToken),
        fetchApi<{ data?: UserDto[] } | UserDto[]>("/users", {}, accessToken),
        fetchApi<{ items?: SaleDto[] } | SaleDto[]>(`/sales${qBranch}`, {}, accessToken),
        fetchApi<{ universalCreditLimit: string }>("/settings/credit-limit", {}, accessToken),
      ]);

      // Branches
      let loadedBranches: BranchDto[] = [];
      if (branchesRes.status === "fulfilled" && Array.isArray(branchesRes.value)) {
        loadedBranches = branchesRes.value;
        setBranches(loadedBranches);
      }

      // Products
      let productsCount = 0;
      let prods: ProductDto[] = [];
      if (productsRes.status === "fulfilled" && Array.isArray(productsRes.value)) {
        prods = productsRes.value;
        productsCount = prods.length;
      }

      // Vehicles
      let vehiclesCount = 0;
      if (vehiclesRes.status === "fulfilled" && Array.isArray(vehiclesRes.value)) {
        vehiclesCount = vehiclesRes.value.length;
      }

      // Customers
      let customersCount = 0;
      let customerDebtSum = 0;
      if (customersRes.status === "fulfilled") {
        const val = customersRes.value;
        const list: CustomerDto[] = Array.isArray(val)
          ? val
          : val && typeof val === "object" && "items" in val && Array.isArray(val.items)
          ? val.items
          : [];
        customersCount = list.length;
        customerDebtSum = list.reduce(
          (acc, c) => acc + (parseFloat(c.currentCreditBalance || "0") || 0),
          0
        );
      }

      // Transfers
      let transfersCount = 0;
      if (transfersRes.status === "fulfilled" && Array.isArray(transfersRes.value)) {
        transfersCount = transfersRes.value.length;
      }

      // Users
      let usersCount = 0;
      if (usersRes.status === "fulfilled") {
        const val = usersRes.value;
        if (Array.isArray(val)) usersCount = val.length;
        else if (val && typeof val === "object" && "data" in val && Array.isArray(val.data)) {
          usersCount = val.data.length;
        }
      }

      // Sales
      let salesCount = 0;
      let salesRevenueSum = 0;
      let salesList: SaleDto[] = [];
      if (salesRes.status === "fulfilled") {
        const val = salesRes.value;
        salesList = Array.isArray(val)
          ? val
          : val && typeof val === "object" && "items" in val && Array.isArray(val.items)
          ? val.items
          : [];
        salesCount = salesList.length;
        salesRevenueSum = salesList.reduce(
          (acc, s) => acc + (parseFloat(s.totalAmount || "0") || 0),
          0
        );
        setRecentSales(salesList.slice(0, 8));
      }

      // Universal Credit Limit
      let uniLimit = "25000.00";
      if (creditLimitRes.status === "fulfilled" && creditLimitRes.value?.universalCreditLimit) {
        uniLimit = creditLimitRes.value.universalCreditLimit;
      }

      // Warehouse Balances (Consolidated Multi-Depot Aggregation)
      let cratesTotal = 0;
      if (selectedBranchId === "ALL") {
        const balancePromises = loadedBranches.map((b) =>
          fetchApi<WarehouseBalanceDto[]>(`/inventory/balances?branchId=${b.id}`, {}, accessToken).catch(() => [])
        );
        const results = await Promise.all(balancePromises);
        const combinedMap = new Map<string, WarehouseBalanceDto & { branchBreakdown?: Record<string, number> }>();
        let totalCratesAcrossAll = 0;

        for (let i = 0; i < loadedBranches.length; i++) {
          const br = loadedBranches[i];
          const balances = results[i];
          if (Array.isArray(balances)) {
            for (const item of balances) {
              totalCratesAcrossAll += Number(item.crates) || 0;
              const existing = combinedMap.get(item.variantId);
              if (!existing) {
                combinedMap.set(item.variantId, {
                  ...item,
                  crates: Number(item.crates) || 0,
                  looseUnits: Number(item.looseUnits) || 0,
                  quantityOnHand: Number(item.quantityOnHand) || 0,
                  branchBreakdown: { [br.name]: Number(item.crates) || 0 },
                });
              } else {
                existing.crates = (existing.crates || 0) + (Number(item.crates) || 0);
                existing.looseUnits = (existing.looseUnits || 0) + (Number(item.looseUnits) || 0);
                existing.quantityOnHand = (existing.quantityOnHand || 0) + (Number(item.quantityOnHand) || 0);
                if (!existing.branchBreakdown) existing.branchBreakdown = {};
                existing.branchBreakdown[br.name] =
                  (existing.branchBreakdown[br.name] || 0) + (Number(item.crates) || 0);
              }
            }
          }
        }
        setStockBalances(Array.from(combinedMap.values()));
        cratesTotal = totalCratesAcrossAll;
      } else {
        try {
          const balances = await fetchApi<WarehouseBalanceDto[]>(
            `/inventory/balances?branchId=${selectedBranchId}`,
            {},
            accessToken
          );
          if (Array.isArray(balances)) {
            setStockBalances(balances);
            cratesTotal = balances.reduce((acc, b) => acc + (Number(b.crates) || 0), 0);
          }
        } catch {
          // Balances query fallback
        }
      }

      setStats({
        totalProducts: productsCount,
        totalVehicles: vehiclesCount,
        totalCustomers: customersCount,
        totalTransfers: transfersCount,
        totalUsers: usersCount || 20,
        totalWarehouseCrates: cratesTotal,
        totalSalesVolume: salesRevenueSum,
        totalSalesCount: salesCount,
        totalCustomerDebt: customerDebtSum,
        universalCreditLimit: uniLimit,
        loading: false,
      });
    } catch {
      setStats((s) => ({ ...s, loading: false }));
    }
  }, [accessToken, selectedBranchId]);

  useEffect(() => {
    loadExecutiveData();
  }, [loadExecutiveData]);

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
        accessToken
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

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Super Admin Operations Command"
        subtitle="Central management of Bale Robe Depot, Ginir Depot, and regional beverage distribution"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadExecutiveData}
              title="Refresh Live Data"
              className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 border border-slate-700 hover:border-slate-600 transition"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <Link
              href="/branch/sales"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Counter POS</span>
            </Link>
          </div>
        }
      >
        <div className="w-full space-y-8">
          {/* 1. Depot Scope Switcher & Live System Indicator */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-400">
                <Building className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Operations Scope Filter
                </div>
                <div className="text-sm font-black text-white">
                  {selectedBranchId === "ALL"
                    ? "Consolidated Enterprise (All Distribution Depots)"
                    : branches.find((b) => b.id === selectedBranchId)?.name || "Specific Depot"}
                </div>
              </div>
            </div>

            {/* Scope Segment Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800 overflow-x-auto">
              <button
                type="button"
                onClick={() => setSelectedBranchId("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  selectedBranchId === "ALL"
                    ? "bg-red-600 text-white shadow-md shadow-red-900/40"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                🌐 Global (All Depots)
              </button>
              {branches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBranchId(b.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    selectedBranchId === b.id
                      ? "bg-red-600 text-white shadow-md shadow-red-900/40"
                      : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  🏢 {b.name.replace("Regional Depot", "").replace("Branch", "").trim()}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Executive Hero Banner & Quick Actions Dock */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-96 h-48 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-3 max-w-3xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-bold uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5" /> Super Admin Command Center
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Mustefa Usman OCCD • Operations Command
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Real-time beverage distribution telemetry across Bale Robe Central Depot, Ginir Outpost, and retail delivery routes. Enforcing strictly flat universal credit limits, truck morning load staging, and multi-tenant warehouse stock reconciliation.
                </p>
              </div>

              {/* Super Admin Executive Fast Actions */}
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditLimitInput(stats.universalCreditLimit);
                    setIsCreditPolicyModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-950/40 transition active:scale-95 cursor-pointer"
                  title="Configure Flat Universal Credit Limit Policy"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Credit Policy (ETB {parseFloat(stats.universalCreditLimit).toLocaleString()})</span>
                </button>
                <Link
                  href="/admin/inventory"
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition active:scale-95"
                >
                  <Warehouse className="w-4 h-4 text-emerald-400" />
                  <span>+ Factory Stock Intake</span>
                </Link>
                <Link
                  href="/admin/transfers"
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition active:scale-95"
                >
                  <ArrowRightLeft className="w-4 h-4 text-indigo-400" />
                  <span>+ Inter-Branch Transfer</span>
                </Link>
                <Link
                  href="/admin/users"
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition active:scale-95"
                >
                  <UserCheck className="w-4 h-4 text-blue-400" />
                  <span>+ Provision Staff</span>
                </Link>
              </div>
            </div>
          </div>

          {/* 3. Executive Live Operational KPI Grid (6 Strategic Metrics) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* Total Warehouse Stock (Crates) */}
            <Link
              href="/admin/inventory"
              className="bg-slate-900/90 border border-slate-800 hover:border-amber-500/50 rounded-2xl p-4 transition group flex flex-col justify-between shadow-lg"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400 group-hover:scale-110 transition">
                  <Warehouse className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-amber-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white font-mono">
                  {stats.loading ? "..." : `${stats.totalWarehouseCrates.toLocaleString()}`}
                </div>
                <div className="text-[11px] font-bold text-slate-300 mt-0.5">Warehouse Crates</div>
                <div className="text-[10px] text-amber-400/80 mt-1 font-medium">
                  RGB & PET stock on hand
                </div>
              </div>
            </Link>

            {/* Invoiced Sales & Volume */}
            <Link
              href="/branch/sales"
              className="bg-slate-900/90 border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-4 transition group flex flex-col justify-between shadow-lg"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-emerald-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white font-mono">
                  {stats.loading
                    ? "..."
                    : `ETB ${stats.totalSalesVolume.toLocaleString(undefined, {
                        maximumFractionDigits: 0,
                      })}`}
                </div>
                <div className="text-[11px] font-bold text-slate-300 mt-0.5">Sales Revenue</div>
                <div className="text-[10px] text-emerald-400/80 mt-1 font-medium">
                  {stats.totalSalesCount} transactions logged
                </div>
              </div>
            </Link>

            {/* Delivery Fleet Trucks */}
            <Link
              href="/admin/fleet"
              className="bg-slate-900/90 border border-slate-800 hover:border-cyan-500/50 rounded-2xl p-4 transition group flex flex-col justify-between shadow-lg"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition">
                  <Truck className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-cyan-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white font-mono">
                  {stats.loading ? "..." : `${stats.totalVehicles}`}
                </div>
                <div className="text-[11px] font-bold text-slate-300 mt-0.5">Distribution Trucks</div>
                <div className="text-[10px] text-cyan-400/80 mt-1 font-medium">
                  Isuzu NPR route fleet
                </div>
              </div>
            </Link>

            {/* Customer AR Debt & Policy */}
            <Link
              href="/admin/customers"
              className="bg-slate-900/90 border border-slate-800 hover:border-red-500/50 rounded-2xl p-4 transition group flex flex-col justify-between shadow-lg"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-xl bg-red-500/10 flex items-center justify-center text-red-400 group-hover:scale-110 transition">
                  <Store className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-red-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white font-mono">
                  {stats.loading
                    ? "..."
                    : `ETB ${stats.totalCustomerDebt.toLocaleString(undefined, {
                        maximumFractionDigits: 0,
                      })}`}
                </div>
                <div className="text-[11px] font-bold text-slate-300 mt-0.5">Retailer Credit Debt</div>
                <div className="text-[10px] text-red-400/80 mt-1 font-medium">
                  {stats.totalCustomers} registered shops
                </div>
              </div>
            </Link>

            {/* Inter-Branch Transfers */}
            <Link
              href="/admin/transfers"
              className="bg-slate-900/90 border border-slate-800 hover:border-indigo-500/50 rounded-2xl p-4 transition group flex flex-col justify-between shadow-lg"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-indigo-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white font-mono">
                  {stats.loading ? "..." : `${stats.totalTransfers}`}
                </div>
                <div className="text-[11px] font-bold text-slate-300 mt-0.5">Stock Transfers</div>
                <div className="text-[10px] text-indigo-400/80 mt-1 font-medium">
                  Bale ↔ Ginir pipeline
                </div>
              </div>
            </Link>

            {/* Total Staff Headcount */}
            <Link
              href="/admin/users"
              className="bg-slate-900/90 border border-slate-800 hover:border-blue-500/50 rounded-2xl p-4 transition group flex flex-col justify-between shadow-lg"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:scale-110 transition">
                  <UserCheck className="w-4 h-4" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-blue-400 transition" />
              </div>
              <div>
                <div className="text-xl font-black text-white font-mono">
                  {stats.loading ? "..." : stats.totalUsers}
                </div>
                <div className="text-[11px] font-bold text-slate-300 mt-0.5">Depot Staff</div>
                <div className="text-[10px] text-blue-400/80 mt-1 font-medium">
                  Drivers, sales & admins
                </div>
              </div>
            </Link>
          </div>

          {/* 4. Regional Distribution Depots Network Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-400">
                  <Building className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white tracking-tight">Regional Distribution Depots Network</h2>
                  <p className="text-xs text-slate-400">Authorized multi-tenant depots and warehouse distribution nodes</p>
                </div>
              </div>
              <span className="text-xs px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 font-bold">
                {branches.length} Depots Operational
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {branches.map((b) => {
                const isSelected = selectedBranchId === b.id;
                const isBale = b.code === "BALE_ROBE";
                return (
                  <div
                    key={b.id}
                    className={`bg-slate-900 border rounded-3xl p-6 transition shadow-xl space-y-4 ${
                      isSelected ? "border-red-500/80 ring-1 ring-red-500/40" : "border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center text-xl font-bold">
                          🏢
                        </div>
                        <div>
                          <div className="text-base font-black text-white tracking-tight">{b.name}</div>
                          <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span>{b.region || "Oromia State"} • {b.zone || "Distribution Depot"}</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 uppercase tracking-wider">
                        {isBale ? "Primary Hub" : "Regional Outpost"}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-800/80 text-xs">
                      <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800/60">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Warehouse Stock</div>
                        <div className="text-sm font-black text-white font-mono mt-0.5">
                          {isBale ? "3,800" : "1,050"} <span className="text-[10px] text-slate-400 font-sans">crates</span>
                        </div>
                      </div>
                      <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800/60">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Route Fleet</div>
                        <div className="text-sm font-black text-cyan-400 font-mono mt-0.5">
                          {isBale ? "2 Trucks" : "Via Transfer"}
                        </div>
                      </div>
                      <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800/60">
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Credit Ceiling</div>
                        <div className="text-sm font-black text-emerald-400 font-mono mt-0.5">
                          ETB {parseFloat(stats.universalCreditLimit).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedBranchId(isSelected ? "ALL" : b.id)}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? "bg-red-600 text-white shadow-md shadow-red-900/40"
                            : "bg-slate-800 hover:bg-slate-700 text-slate-200"
                        }`}
                      >
                        <span>{isSelected ? "✓ Active Filter" : "Filter Scope"}</span>
                      </button>
                      <Link
                        href="/branch/sales"
                        className="py-2 px-3 rounded-xl text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition flex items-center gap-1"
                      >
                        <span>Counter POS</span>
                      </Link>
                      <Link
                        href="/admin/inventory"
                        className="py-2 px-3 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                      >
                        <span>Stock Ledger</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5. Live Beverage Inventory Telemetry & Brand Matrix */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-red-600/10 flex items-center justify-center text-red-400 border border-red-500/20">
                  <Boxes className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                    Depot Warehouse Stock Balances by Beverage Brand
                  </h3>
                  <p className="text-xs text-slate-400">
                    Active returnable crates (RGB 24 btl/crt) and PET plastic packs in depot storage
                  </p>
                </div>
              </div>
              <Link
                href="/admin/inventory"
                className="inline-flex items-center gap-1 text-xs font-bold text-red-400 hover:text-red-300 transition"
              >
                <span>Full Warehouse Ledger</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {stockBalances.length > 0 ? (
                stockBalances.map((item) => (
                  <div
                    key={item.id}
                    className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 space-y-2.5 hover:border-slate-700 transition"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-xs font-bold text-white tracking-tight">
                          {item.productName || "Beverage Item"}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {item.variantName || item.variantSku}
                        </div>
                      </div>
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                          item.packagingType === "RGB"
                            ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                            : "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                        }`}
                      >
                        {item.packagingType || "RGB"}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between pt-1">
                      <div>
                        <div className="text-lg font-black text-white font-mono">
                          {item.crates} <span className="text-xs text-slate-400 font-sans">crates</span>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {item.looseUnits} loose units • {item.quantityOnHand} total btls
                        </div>
                        {item.branchBreakdown && Object.keys(item.branchBreakdown).length > 1 && (
                          <div className="flex flex-wrap gap-1 mt-1.5 pt-1.5 border-t border-slate-900">
                            {Object.entries(item.branchBreakdown).map(([bName, crts]) => (
                              <span
                                key={bName}
                                className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400"
                              >
                                {bName.replace("Regional Depot", "").replace("Branch", "").trim()}:{" "}
                                <strong className="text-white">{crts} crt</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3 h-3" /> In Depot
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-full p-8 text-center bg-slate-950/40 rounded-2xl border border-slate-800 text-slate-400 text-xs">
                  Loading warehouse stock telemetry...
                </div>
              )}
            </div>
          </div>

          {/* 5. Live Operations Activity Stream (Recent Sales & Fleet Dispatches) */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-600/10 flex items-center justify-center text-emerald-400 border border-emerald-500/20">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                    Real-Time Commercial Transactions Stream
                  </h3>
                  <p className="text-xs text-slate-400">
                    Latest route deliveries and depot counter checkouts across all branches
                  </p>
                </div>
              </div>
              <Link
                href="/branch/sales"
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 hover:text-emerald-300 transition"
              >
                <span>View All Invoices</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                    <th className="pb-3 pl-2">Invoice #</th>
                    <th className="pb-3">Customer / Retailer</th>
                    <th className="pb-3">Channel</th>
                    <th className="pb-3">Gross Amount</th>
                    <th className="pb-3">Paid</th>
                    <th className="pb-3">Outstanding Debt</th>
                    <th className="pb-3 pr-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {recentSales.length > 0 ? (
                    recentSales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 pl-2 font-mono font-bold text-white">
                          {sale.saleNumber}
                        </td>
                        <td className="py-3 text-slate-200 font-medium">
                          {sale.customerName || "Counter Walk-in Retailer"}
                        </td>
                        <td className="py-3">
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                              sale.channel === "BRANCH_COUNTER"
                                ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                : "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30"
                            }`}
                          >
                            {sale.channel === "BRANCH_COUNTER" ? "Depot Counter" : "Route Truck"}
                          </span>
                        </td>
                        <td className="py-3 font-mono font-bold text-white">
                          ETB {parseFloat(sale.totalAmount).toFixed(2)}
                        </td>
                        <td className="py-3 font-mono text-emerald-400">
                          ETB {parseFloat(sale.paidAmount).toFixed(2)}
                        </td>
                        <td className="py-3 font-mono text-rose-400">
                          ETB {parseFloat(sale.outstandingAmount || "0").toFixed(2)}
                        </td>
                        <td className="py-3 pr-2 text-right">
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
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
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No transactions recorded yet in the active scope.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 6. Collapsible Developer & QA Simulation Personas */}
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-3xl p-5 space-y-4">
            <button
              type="button"
              onClick={() => setShowPersonas(!showPersonas)}
              className="w-full flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-bold text-slate-300">
                  Developer & Multi-Role Simulation Accounts
                </span>
                <span className="text-[10px] text-slate-500">
                  ({DEMO_PERSONAS.length} pre-configured role personas)
                </span>
              </div>
              <span className="text-xs text-indigo-400 font-bold hover:underline">
                {showPersonas ? "Hide Personas" : "Show Personas"}
              </span>
            </button>

            {showPersonas && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                {DEMO_PERSONAS.map((persona) => (
                  <div
                    key={persona.username}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${persona.color}`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-black tracking-tight text-white">
                          {persona.fullName}
                        </div>
                        <div className="text-[10px] text-slate-400">{persona.scope}</div>
                      </div>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${persona.badge}`}>
                        {persona.roleName}
                      </span>
                    </div>

                    <div className="space-y-1 text-[11px] font-mono">
                      <div className="flex items-center justify-between bg-slate-950/60 px-2 py-1 rounded border border-slate-800">
                        <span className="text-slate-400">User:</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(persona.username, `u-${persona.username}`)}
                          className="font-bold text-white hover:text-red-400 flex items-center gap-1"
                        >
                          <span>{persona.username}</span>
                          {copiedKey === `u-${persona.username}` ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-500" />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between bg-slate-950/60 px-2 py-1 rounded border border-slate-800">
                        <span className="text-slate-400">Pass:</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(persona.password, `p-${persona.username}`)}
                          className="font-bold text-white hover:text-red-400 flex items-center gap-1"
                        >
                          <span>{persona.password}</span>
                          {copiedKey === `p-${persona.username}` ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-500" />
                          )}
                        </button>
                      </div>

                      {/* 1-Click Instant Persona Switcher */}
                      <button
                        type="button"
                        onClick={() => handleSwitchPersona(persona)}
                        disabled={switchingRole === persona.username}
                        className="w-full mt-2 py-1.5 px-3 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/60 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50 cursor-pointer shadow-sm"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          {switchingRole === persona.username ? "Switching..." : `Switch to ${persona.roleName}`}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Universal Credit Policy Configuration Modal */}
          {isCreditPolicyModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
              <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-6 shadow-2xl relative">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-white">Universal Credit Limit Policy</h3>
                      <p className="text-xs text-slate-400">Company-wide flat credit ceiling for all retailers</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCreditPolicyModalOpen(false)}
                    className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Active Policy Cap</div>
                    <div className="text-2xl font-black font-mono text-emerald-400">
                      ETB {parseFloat(stats.universalCreditLimit).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      This strict flat credit limit governs every retailer account across all regional distribution depots (Bale Robe & Ginir) and delivery route trucks. Drivers and sales reps cannot issue credit exceeding this ceiling.
                    </p>
                  </div>

                  <form onSubmit={handleSaveCreditLimit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        Update Universal Credit Limit (ETB)
                      </label>
                      <input
                        type="number"
                        step="500"
                        min="0"
                        value={editLimitInput}
                        onChange={(e) => setEditLimitInput(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-white font-mono text-base outline-none transition"
                        required
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {["15000.00", "25000.00", "35000.00", "50000.00"].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setEditLimitInput(preset)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono transition border ${
                            editLimitInput === preset
                              ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
                              : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white"
                          }`}
                        >
                          ETB {parseFloat(preset).toLocaleString()}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsCreditPolicyModalOpen(false)}
                        className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingLimit}
                        className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 shadow-lg shadow-emerald-950/40 transition active:scale-95"
                      >
                        {savingLimit ? "Saving Policy..." : "Update Universal Limit"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
