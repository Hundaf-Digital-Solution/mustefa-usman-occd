"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  CheckCircle2,
  AlertCircle,
  Plus,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type CustomerDto, type PaymentDto } from "@occd/contracts";
import { CustomerTable } from "@/components/sales/CustomerTable";
import { CustomerModal } from "@/components/sales/CustomerModal";
import { PaymentModal } from "@/components/sales/PaymentModal";

export default function AdminCustomersPage() {
  const { accessToken } = useAuth();

  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forms state
  const [isCustomerFormOpen, setIsCustomerFormOpen] = useState(false);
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
    const loadBranches = async () => {
      try {
        let list: Array<{ id: string; name: string; code: string; isActive?: boolean }> = [];
        try {
          list = await fetchApi("/branches", {}, accessToken);
        } catch {
          list = await fetchApi("/inventory/branches", {}, accessToken);
        }
        const active = (list || []).filter((b) => b.isActive !== false);
        setBranches(active);
      } catch {
        const fallback = [
          { id: "c97926b1-975a-4093-99df-51d5b335e300", name: "Bale Robe Branch", code: "BALE_ROBE" },
          { id: "5761469b-0be4-497e-ab02-5ecf83a61c32", name: "Ginir Branch", code: "GINIR" },
        ];
        setBranches(fallback);
      }
    };
    loadBranches();
  }, [accessToken]);

  const loadCustomers = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const endpoint =
        selectedBranchId === "ALL"
          ? "/customers"
          : `/customers?branchId=${selectedBranchId}`;
      const res = await fetchApi<{ data: CustomerDto[] } | CustomerDto[]>(
        endpoint,
        {},
        accessToken
      );
      const list = Array.isArray(res) ? res : res.data || [];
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
    setIsCustomerFormOpen(true);
  };

  const handleNewCustomer = () => {
    setEditingCustomer(null);
    setIsCustomerFormOpen(true);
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

  const topActions = (
    <button
      type="button"
      onClick={handleNewCustomer}
      className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-xl shadow-lg shadow-amber-900/30 transition transform active:scale-95"
    >
      <Plus className="w-4 h-4" />
      <span>New Customer</span>
    </button>
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Commercial Customer Accounts"
        subtitle="Commercial retailer directory, credit ceiling controls & receivable risk management"
        actions={topActions}
      >
        <div className="space-y-6">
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

          {/* On-Page Embedded Customer Form Panel */}
          {isCustomerFormOpen && (
            <CustomerModal
              isOpen={isCustomerFormOpen}
              inline={true}
              customer={editingCustomer}
              branches={branches}
              onClose={() => setIsCustomerFormOpen(false)}
              accessToken={accessToken}
              canEditBranch={true}
              onSuccess={(c) => {
                showToast(
                  editingCustomer
                    ? `Customer '${c.name}' updated successfully.`
                    : `Customer '${c.name}' registered successfully.`
                );
                setIsCustomerFormOpen(false);
                loadCustomers();
              }}
            />
          )}

          {/* Payment Modal (if paying open balance) */}
          {isPaymentModalOpen && paymentCustomer && (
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
                setIsPaymentModalOpen(false);
                loadCustomers();
              }}
            />
          )}

          {/* Branch Filter & KPI Bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800/80 rounded-2xl p-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-semibold">Branch Depot Filter:</span>
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="bg-slate-950 border border-slate-800 focus:border-red-500 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
              >
                <option value="ALL">All Branches (Organization-Wide)</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold text-slate-400">
              <div>
                Total Debt:{" "}
                <span className="text-amber-400 font-bold font-mono">
                  ETB {totalOutstanding.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="w-px h-4 bg-slate-800" />
              <div>
                Total Credit Ceilings:{" "}
                <span className="text-emerald-400 font-bold font-mono">
                  ETB {totalCreditLimit.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Customer Table */}
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl p-6">
            <CustomerTable
              customers={customers}
              loading={loading}
              onEdit={handleEditCustomer}
              onRecordPayment={handleRecordPayment}
              onNewCustomer={handleNewCustomer}
              showBranchColumn={true}
            />
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
