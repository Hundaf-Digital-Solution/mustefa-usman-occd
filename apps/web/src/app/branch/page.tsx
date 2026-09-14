"use client";

import React from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Warehouse,
  Truck,
  Users,
  Receipt,
  MapPin,
  ArrowRight,
  Boxes,
  ShieldCheck,
} from "lucide-react";

export default function BranchDashboardPage() {
  const { user, branch } = useAuth();

  const branchName = branch?.name || (user?.branchId ? "Assigned Branch" : "Bale Robe Regional Depot");

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN, SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Branch Operations Hub"
        subtitle={`Regional distribution center control • ${branchName}`}
      >
        <div className="space-y-8">
          {/* Branch Hero Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500/10 via-slate-800/40 to-slate-900 border border-amber-500/20 p-6 sm:p-8">
            <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold">
                <MapPin className="w-3.5 h-3.5" />
                <span>Branch Location: {branchName}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">
                {branchName} Depot Operations
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                Operating with multi-branch tenant isolation. All actions performed here—including warehouse physical counts, delivery truck loading dispatches, retailer credit limits, and walk-in sales—strictly bind to this regional depot.
              </p>
            </div>
          </div>

          {/* Operational Module Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Depot Inventory */}
            <Link
              href="/branch/inventory"
              className="group relative overflow-hidden bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 hover:border-amber-500/50 rounded-3xl p-6 transition-all duration-300 shadow-lg hover:shadow-amber-500/10"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:scale-110 transition">
                  <Warehouse className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-amber-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Enter Module</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-amber-300 transition">
                Warehouse Inventory & Shipments
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Manage local warehouse balances, physical crate counts, factory shipment receiving manifests, inter-branch transfers, and stock adjustments.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
                <Boxes className="w-3.5 h-3.5" />
                <span>Strict crate unit math & zero negative-stock enforcement</span>
              </div>
            </Link>

            {/* Fleet & Dispatch */}
            <Link
              href="/branch/fleet"
              className="group relative overflow-hidden bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 hover:border-blue-500/50 rounded-3xl p-6 transition-all duration-300 shadow-lg hover:shadow-blue-500/10"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 group-hover:scale-110 transition">
                  <Truck className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-blue-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Enter Module</span>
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
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Capacity checks & 2-phase truck dispatch invariants</span>
              </div>
            </Link>

            {/* Customer Accounts */}
            <Link
              href="/branch/customers"
              className="group relative overflow-hidden bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 hover:border-emerald-500/50 rounded-3xl p-6 transition-all duration-300 shadow-lg hover:shadow-emerald-500/10"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition">
                  <Users className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-emerald-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Enter Module</span>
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
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Credit cap enforcement & live debt balance tracking</span>
              </div>
            </Link>

            {/* Counter POS Sales */}
            <Link
              href="/branch/sales"
              className="group relative overflow-hidden bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 hover:border-cyan-500/50 rounded-3xl p-6 transition-all duration-300 shadow-lg hover:shadow-cyan-500/10"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition">
                  <Receipt className="w-6 h-6" />
                </div>
                <div className="flex items-center gap-1 text-xs font-bold text-cyan-400 opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <span>Enter Module</span>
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
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Instant fiscal numbering & automatic stock deduction</span>
              </div>
            </Link>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
