"use client";

import React from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import { Warehouse, LogOut, MapPin, User, Truck, Users, Receipt } from "lucide-react";

export default function BranchDashboardPage() {
  const { user, branch, logout } = useAuth();

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.BRANCH_ADMIN]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-600 flex items-center justify-center text-white font-bold">
              <Warehouse className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[11px] text-amber-400 font-bold uppercase tracking-wider">
                Branch Administrator Operations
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

        <main className="flex-1 p-6 sm:p-10 max-w-7xl mx-auto w-full space-y-6">
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-3xl p-8 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-semibold">
              <MapPin className="w-3.5 h-3.5" /> Branch Scoped: {branch?.name || user?.branchId}
            </div>
            <h1 className="text-2xl font-black">Branch Warehouse Operations</h1>
            <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
              Authenticated successfully as Branch Administrator. Operational capabilities are strictly isolated to your designated regional branch warehouse, vehicle staging fleet, and counter sales.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <a
              href="/branch/inventory"
              className="bg-slate-800/40 border border-slate-700/60 hover:border-amber-500/60 rounded-3xl p-6 transition group block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-400 group-hover:bg-amber-600 group-hover:text-white transition">
                  <Warehouse className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                  Depot Inventory
                </span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-amber-400 transition">
                Warehouse Stock & Shipments
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Manage {branch?.name || "local"} depot balances, physical crate breakdowns, factory shipment receiving manifests, and inter-branch transfers.
              </p>
            </a>

            <a
              href="/branch/fleet"
              className="bg-slate-800/40 border border-slate-700/60 hover:border-blue-500/60 rounded-3xl p-6 transition group block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:bg-blue-600 group-hover:text-white transition">
                  <Truck className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-blue-400 uppercase tracking-wider">
                  Fleet & Dispatch
                </span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-blue-400 transition">
                Vehicle Fleet & Mobile Loading
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Branch delivery trucks, driver assignments, two-phase dispatch loading manifests, and evening route reconciliation.
              </p>
            </a>

            <a
              href="/branch/customers"
              className="bg-slate-800/40 border border-slate-700/60 hover:border-emerald-500/60 rounded-3xl p-6 transition group block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition">
                  <Users className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                  Customer Accounts
                </span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-emerald-400 transition">
                Customer Accounts & Credit
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Branch retailer registry, phone and delivery address, credit limit caps, outstanding receivable debts, and payment settlement.
              </p>
            </a>

            <a
              href="/branch/sales"
              className="bg-slate-800/40 border border-slate-700/60 hover:border-cyan-500/60 rounded-3xl p-6 transition group block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 flex items-center justify-center text-cyan-400 group-hover:bg-cyan-600 group-hover:text-white transition">
                  <Receipt className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">
                  Counter POS & Sales
                </span>
              </div>
              <h2 className="text-lg font-bold text-white group-hover:text-cyan-400 transition">
                Depot Counter POS & Sales
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Fast walk-in point-of-sale checkout, live crate & loose bottle math, cash/credit settlements, official distribution receipts, and sales ledger.
              </p>
            </a>
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}
