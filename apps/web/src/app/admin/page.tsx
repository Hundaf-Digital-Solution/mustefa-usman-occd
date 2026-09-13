"use client";

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import { ShieldCheck, LogOut, Building, User, Warehouse, Truck, Users } from "lucide-react";

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Header */}
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[11px] text-red-400 font-bold uppercase tracking-wider">
                Super Admin Master Operations
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-400 font-bold">
                {user?.role}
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

        {/* Content */}
        <main className="flex-1 p-6 sm:p-10 max-w-7xl mx-auto w-full space-y-6">
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-3xl p-8 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 text-red-400 text-xs font-semibold">
              <Building className="w-3.5 h-3.5" /> Organization-Wide Scope
            </div>
            <h1 className="text-2xl font-black">Super Admin Operations Zone</h1>
            <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
              Authenticated successfully with organization-wide privileges. Super administrators possess access across all regional distribution branches (Bale Robe, Ginir, and future branches).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <a
              href="/admin/products"
              className="bg-slate-800/40 border border-slate-700/60 hover:border-red-500/60 rounded-3xl p-6 transition group block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-400 group-hover:bg-red-600 group-hover:text-white transition">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-red-400 uppercase tracking-wider">
                  Milestone 2B
                </span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-red-400 transition">
                Product Catalog & Master Data
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Manage global master products, RGB and PET packaging variants, crate conversion factors, and centralized pricing.
              </p>
            </a>

            <a
              href="/admin/inventory"
              className="bg-slate-800/40 border border-slate-700/60 hover:border-red-500/60 rounded-3xl p-6 transition group block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-400 group-hover:bg-red-600 group-hover:text-white transition">
                  <Warehouse className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                  Milestone 3
                </span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-red-400 transition">
                Warehouse Inventory Management
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Multi-depot stock ledger (Bale Robe & Ginir), physical crate breakdown projections, brewery shipments, and inter-branch transfers.
              </p>
            </a>

            <a
              href="/admin/fleet"
              className="bg-slate-800/40 border border-slate-700/60 hover:border-red-500/60 rounded-3xl p-6 transition group block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-400 group-hover:bg-red-600 group-hover:text-white transition">
                  <Truck className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">
                  Milestone 4
                </span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-red-400 transition">
                Vehicle Fleet & Mobile Inventory
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Delivery truck registry, 1-to-1 driver assignments, two-phase loading dispatch manifests, and evening route reconciliation.
              </p>
            </a>

            <a
              href="/admin/customers"
              className="bg-slate-800/40 border border-slate-700/60 hover:border-red-500/60 rounded-3xl p-6 transition group block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-400 group-hover:bg-red-600 group-hover:text-white transition">
                  <Users className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                  Milestone 5
                </span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-red-400 transition">
                Customer Accounts & Credit Risk
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Organization-wide commercial buyer registry, multi-branch credit ceilings, accounts receivable debt monitoring, and risk management.
              </p>
            </a>
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}
