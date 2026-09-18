"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Plus,
  AlertCircle,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type CustomerDto, type PaymentDto } from "@occd/contracts";
import { CustomerTable } from "@/components/sales/CustomerTable";
import { CustomerModal } from "@/components/sales/CustomerModal";
import { PaymentModal } from "@/components/sales/PaymentModal";
import { CustomerLedgerModal } from "@/components/sales/CustomerLedgerModal";
import { useToast } from "@/lib/toast-context";

export default function BranchCustomersPage() {
  const { user, branch, accessToken } = useAuth();
  const toast = useToast();
  const branchId = user?.branchId || branch?.id || "";
  const branchName = branch?.name || "Bale Robe Regional Depot";

  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals / on-page forms state
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerDto | null>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentCustomer, setPaymentCustomer] = useState<CustomerDto | null>(null);

  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
  const [ledgerCustomer, setLedgerCustomer] = useState<CustomerDto | null>(null);

  const loadCustomers = useCallback(async () => {
    if (!accessToken || !branchId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<{ items: CustomerDto[]; total: number } | CustomerDto[] | { data: CustomerDto[] }>(
        `/customers?branchId=${branchId}&limit=100`,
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load customers.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, branchId]);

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

  const handleViewLedger = (customer: CustomerDto) => {
    setLedgerCustomer(customer);
    setIsLedgerModalOpen(true);
  };

  const totalOutstanding = customers.reduce(
    (sum, c) => sum + parseFloat(c.currentCreditBalance || "0"),
    0
  );
  const totalCreditLimit = customers.reduce(
    (sum, c) => sum + parseFloat(c.creditLimit || "0"),
    0
  );

  const isCashier = user?.role === SYSTEM_ROLES.CASHIER;

  const topActions = !isCashier ? (
    <button
      type="button"
      onClick={handleNewCustomer}
      className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-600/20 transition transform active:scale-95"
    >
      <Plus className="w-3.5 h-3.5" />
      <span>New Customer</span>
    </button>
  ) : null;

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
        title="Branch Customer Accounts & Credit"
        subtitle={`Retailers, kiosks, bars & outstanding debt ledger • ${branchName}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-xs text-red-400 shadow-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Embedded Customer Edit/Create Form */}
          {isCustomerModalOpen && (
            <CustomerModal
              isOpen={isCustomerModalOpen}
              inline={true}
              customer={editingCustomer}
              onClose={() => setIsCustomerModalOpen(false)}
              branchId={branchId}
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

          {/* KPI Header */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Registered Branch Accounts</div>
              <div className="text-2xl font-black text-white">{customers.length} Accounts</div>
              <div className="text-[11px] text-slate-500">Retailers, Bars, and Groceries</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Total Authorized Credit</div>
              <div className="text-2xl font-black text-slate-200 font-mono">
                ETB {totalCreditLimit.toFixed(2)}
              </div>
              <div className="text-[11px] text-emerald-400 font-medium">Active credit ceiling</div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
              <div className="text-xs text-slate-400 font-medium">Total Outstanding Customer Debt</div>
              <div className="text-2xl font-black text-amber-400 font-mono">
                ETB {totalOutstanding.toFixed(2)}
              </div>
              <div className="text-[11px] text-amber-400/80 font-medium">
                Uncollected accounts receivable
              </div>
            </div>
          </div>

          {/* Customer Table */}
          <CustomerTable
            customers={customers}
            loading={loading}
            onEdit={!isCashier ? handleEditCustomer : undefined}
            onRecordPayment={handleRecordPayment}
            onNewCustomer={!isCashier ? handleNewCustomer : undefined}
            onViewLedger={handleViewLedger}
          />

          {/* Customer Account Ledger & History Statement Modal */}
          {isLedgerModalOpen && ledgerCustomer && (
            <CustomerLedgerModal
              isOpen={isLedgerModalOpen}
              customer={ledgerCustomer}
              onClose={() => {
                setIsLedgerModalOpen(false);
                setLedgerCustomer(null);
              }}
              accessToken={accessToken}
              onSettleDebt={(cust) => {
                setIsLedgerModalOpen(false);
                handleRecordPayment(cust);
              }}
            />
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
