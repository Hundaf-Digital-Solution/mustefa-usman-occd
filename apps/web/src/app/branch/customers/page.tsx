"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Plus,
  AlertCircle,
  Building,
  Wine,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type CustomerDto, type PaymentDto } from "@occd/contracts";
import { CustomerTable } from "@/components/sales/CustomerTable";
import { CustomerModal } from "@/components/sales/CustomerModal";
import { PaymentModal } from "@/components/sales/PaymentModal";
import { CustomerDetailDrawer } from "@/components/sales/CustomerDetailDrawer";
import { useBranches } from "@/lib/use-branches";
import { useToast } from "@/lib/toast-context";
import { getAllCustomerBottleDebts } from "@/lib/customer-bottle-debt";

export default function BranchCustomersPage() {
  const { user, branch, accessToken } = useAuth();
  const isSuperAdmin = user?.role === SYSTEM_ROLES.SUPER_ADMIN;
  const { branches } = useBranches();
  const toast = useToast();

  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");

  const effectiveBranchId = isSuperAdmin
    ? selectedBranchId === "ALL"
      ? ""
      : selectedBranchId
    : user?.branchId || branch?.id || "";

  const activeBranch = branches.find((b) => b.id === effectiveBranchId);
  const branchName = activeBranch?.name || branch?.name || "All Regional Depots";

  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Detail Drawer state
  const [detailCustomer, setDetailCustomer] = useState<CustomerDto | null>(null);

  // Modals / on-page forms state
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerDto | null>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentCustomer, setPaymentCustomer] = useState<CustomerDto | null>(null);

  const [bottleDebtVersion, setBottleDebtVersion] = useState(0);

  const loadCustomers = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const q = effectiveBranchId
        ? `/customers?branchId=${effectiveBranchId}&limit=100`
        : "/customers?limit=100";

      const res = await fetchApi<{ items: CustomerDto[]; total: number } | CustomerDto[] | { data: CustomerDto[] }>(
        q,
        {},
        accessToken
      );
      const list = Array.isArray(res)
        ? res
        : "items" in res && Array.isArray(res.items)
        ? res.items
        : "data" in res && Array.isArray(res.data)
        ? res.data
        : [];
      setCustomers(list);

      // Keep detailCustomer in sync if open
      if (detailCustomer) {
        const found = list.find((c) => c.id === detailCustomer.id);
        if (found) setDetailCustomer(found);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load customers.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, effectiveBranchId, detailCustomer?.id]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleEditCustomer = (customer: CustomerDto) => {
    setIsPaymentModalOpen(false);
    setPaymentCustomer(null);
    setEditingCustomer(customer);
    setIsCustomerModalOpen(true);
  };

  const handleNewCustomer = () => {
    setIsPaymentModalOpen(false);
    setPaymentCustomer(null);
    setEditingCustomer(null);
    setIsCustomerModalOpen(true);
  };

  const handleRecordPayment = (customer: CustomerDto) => {
    setIsCustomerModalOpen(false);
    setEditingCustomer(null);
    setPaymentCustomer(customer);
    setIsPaymentModalOpen(true);
  };

  const handleViewDetails = (customer: CustomerDto) => {
    setDetailCustomer(customer);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const totalOutstandingDebt = customers.reduce(
    (sum, c) => sum + parseFloat(c.currentCreditBalance || "0"),
    0
  );
  const totalDebtAllowed = customers.reduce(
    (sum, c) => sum + parseFloat(c.creditLimit || "0"),
    0
  );

  const bottleDebtsMap = getAllCustomerBottleDebts();
  const totalBottlesOwed = customers.reduce(
    (sum, c) => sum + (bottleDebtsMap[c.id] || 0),
    0
  );

  const isCashier = user?.role === SYSTEM_ROLES.CASHIER;

  const topActions = (
    <div className="flex items-center gap-2.5">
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
              <option key={b.id} value={b.id} className="bg-slate-900 text-white">
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>
      )}

      {!isCashier && (
        <button
          type="button"
          onClick={handleNewCustomer}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-600/20 transition transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Customer</span>
        </button>
      )}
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
        title="Customer Accounts & Bottle Debt Registry"
        subtitle={`Retailers, kiosks, debt position & empty bottle crates • ${branchName}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-xs text-red-400 shadow-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Customer Profile Detail Drawer */}
          {detailCustomer && (
            <CustomerDetailDrawer
              customer={detailCustomer}
              onClose={() => setDetailCustomer(null)}
              onRecordPayment={handleRecordPayment}
              onEdit={!isCashier ? handleEditCustomer : undefined}
              onBottleDebtUpdated={() => {
                setBottleDebtVersion((v) => v + 1);
                loadCustomers();
              }}
            />
          )}

          {/* Embedded Customer Edit/Create Form */}
          {isCustomerModalOpen && (
            <CustomerModal
              isOpen={isCustomerModalOpen}
              inline={true}
              customer={editingCustomer}
              onClose={() => setIsCustomerModalOpen(false)}
              branchId={effectiveBranchId || branches[0]?.id}
              accessToken={accessToken}
              onSuccess={(c) => {
                setIsCustomerModalOpen(false);
                toast.success(
                  editingCustomer
                    ? `Customer '${c.name}' updated successfully.`
                    : `Customer '${c.name}' registered successfully.`
                );
                loadCustomers();
              }}
            />
          )}

          {/* Embedded Payment Form */}
          {isPaymentModalOpen && paymentCustomer && (
            <PaymentModal
              isOpen={isPaymentModalOpen}
              inline={true}
              customer={paymentCustomer}
              onClose={() => {
                setIsPaymentModalOpen(false);
                setPaymentCustomer(null);
              }}
              accessToken={accessToken}
              onSuccess={(payment: PaymentDto) => {
                setIsPaymentModalOpen(false);
                setPaymentCustomer(null);
                toast.success(
                  `Payment receipt '${payment.paymentNumber}' for ETB ${parseFloat(
                    payment.amount
                  ).toFixed(2)} recorded successfully.`
                );
                loadCustomers();
              }}
            />
          )}

          {/* KPI Header with Simplified Frontline Terminology */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Registered Retail Shops</div>
              <div className="text-2xl font-black text-white">{customers.length} Accounts</div>
              <div className="text-[11px] text-slate-500">Retailers, Bars, and Groceries</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Total Debt Allowed (Ceiling)</div>
              <div className="text-2xl font-black text-slate-200 font-mono">
                ETB {totalDebtAllowed.toFixed(2)}
              </div>
              <div className="text-[11px] text-emerald-400 font-medium">Authorized credit limit</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Shop Debt Currently Owed</div>
              <div className="text-2xl font-black text-amber-400 font-mono">
                ETB {totalOutstandingDebt.toFixed(2)}
              </div>
              <div className="text-[11px] text-amber-400/80 font-medium">
                Unpaid customer balance
              </div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Total Empty Bottles Owed</div>
              <div className="text-2xl font-black text-amber-300 font-mono flex items-center gap-1.5">
                <Wine className="w-5 h-5 text-amber-400" />
                <span>{totalBottlesOwed} Crates</span>
              </div>
              <div className="text-[11px] text-slate-500">
                Unreturned glass crates held
              </div>
            </div>
          </div>

          {/* Customer Table */}
          <CustomerTable
            key={bottleDebtVersion}
            customers={customers}
            loading={loading}
            onEdit={!isCashier ? handleEditCustomer : undefined}
            onRecordPayment={handleRecordPayment}
            onNewCustomer={!isCashier ? handleNewCustomer : undefined}
            onViewDetails={handleViewDetails}
            showBranchColumn={isSuperAdmin}
          />
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
