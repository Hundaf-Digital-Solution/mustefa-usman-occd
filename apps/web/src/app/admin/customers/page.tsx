"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Users,
  Building,
  User,
  LogOut,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type CustomerDto, type PaymentDto } from "@occd/contracts";
import { CustomerTable } from "@/components/sales/CustomerTable";
import { CustomerModal } from "@/components/sales/CustomerModal";
import { PaymentModal } from "@/components/sales/PaymentModal";

export default function AdminCustomersPage() {
  const { user, logout, accessToken } = useAuth();

  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerDto | null>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentCustomer, setPaymentCustomer] = useState<CustomerDto | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Load branches
  useEffect(() => {
    if (!accessToken) return;
    fetchApi<Array<{ id: string; name: string; code: string }>>("/branches", {}, accessToken)
      .then((res) => {
        if (Array.isArray(res)) setBranches(res);
      })
      .catch(() => {});
  }, [accessToken]);

  const loadCustomers = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const query =
        selectedBranchId !== "ALL" ? `?branchId=${selectedBranchId}&limit=100` : "?limit=100";
      const res = await fetchApi<{ data: CustomerDto[] } | CustomerDto[]>(
        `/customers${query}`,
        {},
        accessToken
      );
      const list = Array.isArray(res) ? res : "data" in res && Array.isArray(res.data) ? res.data : [];
      setCustomers(list);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load customers.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedBranchId]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleEditCustomer = (customer: CustomerDto) => {
    setEditingCustomer(customer);
    setIsCustomerModalOpen(true);
  };

  const handleNewCustomer = () => {
    setEditingCustomer(null);
    setIsCustomerModalOpen(true);
  };

  const handleRecordPayment = (customer: CustomerDto) => {
    setPaymentCustomer(customer);
    setIsPaymentModalOpen(true);
  };

  const totalOutstanding = customers.reduce(
    (sum, c) => sum + parseFloat(c.currentCreditBalance || "0"),
    0
  );
  const totalCreditLimit = customers.reduce(
    (sum, c) => sum + parseFloat(c.creditLimit || "0"),
    0
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Header */}
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Back to Super Admin Operations"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white font-bold">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[11px] text-red-400 font-bold uppercase tracking-wider">
                Organization-Wide Customer Accounts & Credit Risk
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-400 font-bold">
                Super Admin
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

          {/* Branch Filter & KPI Bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-800/50 border border-slate-700/60 rounded-3xl p-6">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 text-red-400 text-xs font-semibold">
                <Building className="w-3.5 h-3.5" /> Multi-Branch Master Oversight
              </div>
              <h1 className="text-xl font-black">Customer Accounts & Receivables</h1>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Filter Branch:</span>
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="bg-slate-800 border border-slate-700 focus:border-red-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
              >
                <option value="ALL">All Regional Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* KPI Header */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Total Customer Accounts</div>
              <div className="text-2xl font-black text-white">{customers.length} Accounts</div>
              <div className="text-[11px] text-slate-500">All registered commercial buyers</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Network Credit Ceiling</div>
              <div className="text-2xl font-black text-slate-200 font-mono">
                ETB {totalCreditLimit.toFixed(2)}
              </div>
              <div className="text-[11px] text-emerald-400 font-medium">Total authorized debt limit</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Outstanding Network Debt</div>
              <div className="text-2xl font-black text-amber-400 font-mono">
                ETB {totalOutstanding.toFixed(2)}
              </div>
              <div className="text-[11px] text-amber-400/80 font-medium">
                Total unpaid customer balances
              </div>
            </div>
          </div>

          {/* Customer Table */}
          <CustomerTable
            customers={customers}
            loading={loading}
            onEdit={handleEditCustomer}
            onRecordPayment={handleRecordPayment}
            onNewCustomer={handleNewCustomer}
            showBranchColumn={true}
          />

          {/* Customer Edit/Create Modal */}
          <CustomerModal
            isOpen={isCustomerModalOpen}
            customer={editingCustomer}
            onClose={() => setIsCustomerModalOpen(false)}
            accessToken={accessToken}
            canEditBranch={true}
            onSuccess={(c) => {
              showToast(
                editingCustomer
                  ? `Customer '${c.name}' updated successfully.`
                  : `Customer '${c.name}' registered successfully.`
              );
              loadCustomers();
            }}
          />

          {/* Payment Modal */}
          <PaymentModal
            isOpen={isPaymentModalOpen}
            customer={paymentCustomer}
            onClose={() => setIsPaymentModalOpen(false)}
            accessToken={accessToken}
            onSuccess={(payment: PaymentDto) => {
              showToast(
                `Payment receipt '${payment.paymentNumber}' for ETB ${parseFloat(
                  payment.amount
                ).toFixed(2)} recorded successfully.`
              );
              loadCustomers();
            }}
          />
        </main>
      </div>
    </ProtectedRoute>
  );
}
