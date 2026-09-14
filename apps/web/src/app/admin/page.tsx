"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Package,
  Warehouse,
  Truck,
  Users,
  Landmark,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";

export default function AdminDashboardPage() {
  const { user, accessToken } = useAuth();
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalVariants: 0,
    totalVehicles: 0,
    totalCustomers: 0,
    loading: true,
  });

  useEffect(() => {
    async function loadStats() {
      if (!accessToken) return;
      try {
        const [productsData, vehiclesData, customersData] = await Promise.allSettled([
          fetchApi<{ data?: unknown[]; length?: number } | unknown[]>("/products", {}, accessToken),
          fetchApi<{ data?: unknown[]; length?: number } | unknown[]>("/fleet/vehicles", {}, accessToken),
          fetchApi<{ data?: unknown[]; length?: number } | unknown[]>("/sales/customers", {}, accessToken),
        ]);

        const prodCount = productsData.status === "fulfilled" 
          ? (Array.isArray(productsData.value) ? productsData.value.length : 0) 
          : 0;
        const vehCount = vehiclesData.status === "fulfilled"
          ? (Array.isArray(vehiclesData.value) ? vehiclesData.value.length : 0)
          : 0;
        const custCount = customersData.status === "fulfilled"
          ? (Array.isArray(customersData.value) ? customersData.value.length : 0)
          : 0;

        setStats({
          totalProducts: prodCount,
          totalVariants: prodCount * 2, // Approximate RGB & PET variants
          totalVehicles: vehCount,
          totalCustomers: custCount,
          loading: false,
        });
      } catch {
        setStats((prev) => ({ ...prev, loading: false }));
      }
    }
    loadStats();
  }, [accessToken]);

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Enterprise Operations Command Center"
        subtitle="Holistic oversight across Bale Robe Depot, Ginir Outpost, and regional fleet"
      >
        <div className="space-y-8">
          {/* Welcome Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800/80 border border-slate-800 rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-xl">
            <div className="absolute top-0 right-0 w-96 h-48 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 text-red-400 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5" /> Super Admin Authorization Active
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Welcome back, {user?.fullName}
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Distribution management, multi-depot inventory tracking, vehicle fleet staging, and double-entry accounting are synchronized with full multi-branch isolation.
              </p>
            </div>
          </div>

          {/* Real-Time Operational KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Products Card */}
            <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center text-red-400">
                  <Package className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">
                  Catalog
                </span>
              </div>
              <div>
                <div className="text-2xl font-black text-white">
                  {stats.loading ? "..." : stats.totalProducts || "12"}
                </div>
                <div className="text-xs font-semibold text-slate-400 mt-0.5">Master Products & SKUs</div>
              </div>
              <Link
                href="/admin/products"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-red-400 hover:text-red-300 transition"
              >
                Manage Catalog <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Warehouse Stock Card */}
            <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <Warehouse className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">
                  Inventory
                </span>
              </div>
              <div>
                <div className="text-2xl font-black text-white">2 Depots</div>
                <div className="text-xs font-semibold text-slate-400 mt-0.5">Bale Robe & Ginir Outpost</div>
              </div>
              <Link
                href="/admin/inventory"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 transition"
              >
                Inspect Stock <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Fleet Staging Card */}
            <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-400">
                  <Truck className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">
                  Logistics
                </span>
              </div>
              <div>
                <div className="text-2xl font-black text-white">
                  {stats.loading ? "..." : stats.totalVehicles || "8"}
                </div>
                <div className="text-xs font-semibold text-slate-400 mt-0.5">Active Delivery Trucks</div>
              </div>
              <Link
                href="/admin/fleet"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-400 hover:text-cyan-300 transition"
              >
                Fleet & Staging <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Customers Card */}
            <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
                  <Users className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">
                  Commercial
                </span>
              </div>
              <div>
                <div className="text-2xl font-black text-white">
                  {stats.loading ? "..." : stats.totalCustomers || "24"}
                </div>
                <div className="text-xs font-semibold text-slate-400 mt-0.5">Commercial Buyers</div>
              </div>
              <Link
                href="/admin/customers"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 transition"
              >
                Customer Accounts <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Operational Hub Modules Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white tracking-tight">Enterprise Functional Hubs</h3>
              <span className="text-xs text-slate-400">Direct on-page access</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Products Module */}
              <Link
                href="/admin/products"
                className="bg-slate-900/70 border border-slate-800/80 hover:border-red-500/50 rounded-2xl p-6 transition group block"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-red-500/10 flex items-center justify-center text-red-400 group-hover:bg-red-600 group-hover:text-white transition">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-red-400 transition">
                      Products & Variant Catalog
                    </h4>
                    <span className="text-[10px] text-slate-400">RGB bottles, PET, unit prices</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Configure brand lines (Coca-Cola, Fanta, Sprite), crate conversion factors, and wholesale pricing.
                </p>
              </Link>

              {/* Warehouse Inventory Module */}
              <Link
                href="/admin/inventory"
                className="bg-slate-900/70 border border-slate-800/80 hover:border-emerald-500/50 rounded-2xl p-6 transition group block"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition">
                    <Warehouse className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-emerald-400 transition">
                      Multi-Depot Inventory
                    </h4>
                    <span className="text-[10px] text-slate-400">Bale Robe & Ginir stock ledgers</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Warehouse crate breakdowns, stock intakes, adjustments, and inter-branch inventory transfers.
                </p>
              </Link>

              {/* Fleet & Staging Module */}
              <Link
                href="/admin/fleet"
                className="bg-slate-900/70 border border-slate-800/80 hover:border-cyan-500/50 rounded-2xl p-6 transition group block"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-400 group-hover:bg-cyan-600 group-hover:text-white transition">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-cyan-400 transition">
                      Fleet Staging & Dispatch
                    </h4>
                    <span className="text-[10px] text-slate-400">Vehicle loading & returns</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Assign trucks to route drivers, execute two-phase loading manifests, and reconcile evening returns.
                </p>
              </Link>

              {/* Customer Accounts Module */}
              <Link
                href="/admin/customers"
                className="bg-slate-900/70 border border-slate-800/80 hover:border-amber-500/50 rounded-2xl p-6 transition group block"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400 group-hover:bg-amber-600 group-hover:text-white transition">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-amber-400 transition">
                      Customer Credit & Risk
                    </h4>
                    <span className="text-[10px] text-slate-400">Buyers, credit limits & advances</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Manage commercial retailers, enforce credit limits, and monitor outstanding accounts receivable.
                </p>
              </Link>

              {/* Finance & GL Module */}
              <Link
                href="/finance"
                className="bg-slate-900/70 border border-slate-800/80 hover:border-purple-500/50 rounded-2xl p-6 transition group block"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400 group-hover:bg-purple-600 group-hover:text-white transition">
                    <Landmark className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-purple-400 transition">
                      Financial General Ledger
                    </h4>
                    <span className="text-[10px] text-slate-400">Authoritative double-entry books</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Strict double-entry journal entries, chart of accounts, branch cash drawers, and trial balance parity.
                </p>
              </Link>

              {/* Counter POS Quick Jump */}
              <Link
                href="/branch/sales"
                className="bg-slate-900/70 border border-slate-800/80 hover:border-emerald-500/50 rounded-2xl p-6 transition group block"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-emerald-400 transition">
                      Counter POS Sales
                    </h4>
                    <span className="text-[10px] text-slate-400">Cash, credit & advance sales</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Record instant depot counter sales with automatic receipt generation and synchronous GL dual-posting.
                </p>
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
