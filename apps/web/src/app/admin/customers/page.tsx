"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import { Plus, ShieldCheck, Edit3, Check, X as CloseIcon, Loader2 } from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type CustomerDto, type PaymentDto } from "@occd/contracts";
import { CustomerTable } from "@/components/sales/CustomerTable";
import { CustomerModal } from "@/components/sales/CustomerModal";
import { PaymentModal } from "@/components/sales/PaymentModal";
import { CustomerLedgerModal } from "@/components/sales/CustomerLedgerModal";
import { CustomerDetailDrawer } from "@/components/sales/CustomerDetailDrawer";
import { useBranches } from "@/lib/use-branches";

import { useToast } from "@/lib/toast-context";

export default function AdminCustomersPage() {
  const { accessToken } = useAuth();
  const { branches } = useBranches();
  const toast = useToast();

  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [loading, setLoading] = useState(false);
  const [detailCustomer, setDetailCustomer] = useState<CustomerDto | null>(null);

  // Universal Credit Limit configuration state
  const [universalCreditLimit, setUniversalCreditLimit] = useState<string>("25000.00");
  const [isEditingLimit, setIsEditingLimit] = useState<boolean>(false);
  const [editLimitInput, setEditLimitInput] = useState<string>("25000.00");
  const [savingLimit, setSavingLimit] = useState<boolean>(false);

  // Forms state
  const [isCustomerFormOpen, setIsCustomerFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerDto | null>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentCustomer, setPaymentCustomer] = useState<CustomerDto | null>(null);

  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
  const [ledgerCustomer, setLedgerCustomer] = useState<CustomerDto | null>(null);

  const loadUniversalLimit = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetchApi<{ universalCreditLimit: string; updatedAt: string }>(
        "/settings/credit-limit",
        {},
        accessToken
      );
      if (res?.universalCreditLimit) {
        setUniversalCreditLimit(res.universalCreditLimit);
        setEditLimitInput(res.universalCreditLimit);
      }
    } catch {
      // Fallback
    }
  }, [accessToken]);

  const loadCustomers = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const endpoint =
        selectedBranchId === "ALL"
          ? "/customers?limit=100"
          : `/customers?branchId=${selectedBranchId}&limit=100`;
      const res = await fetchApi<{ items: CustomerDto[]; total: number } | CustomerDto[] | { data: CustomerDto[] }>(
        endpoint,
        {},
        accessToken
      );
      const list = Array.isArray(res)
        ? res
        : "items" in res && Array.isArray((res as { items: CustomerDto[] }).items)
        ? (res as { items: CustomerDto[] }).items
        : "data" in res && Array.isArray((res as { data: CustomerDto[] }).data)
        ? (res as { data: CustomerDto[] }).data
        : [];
      setCustomers(list);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load customers.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedBranchId, toast]);

  useEffect(() => {
    loadCustomers();
    loadUniversalLimit();
  }, [loadCustomers, loadUniversalLimit]);

  const handleSaveUniversalLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const num = parseFloat(editLimitInput);
    if (isNaN(num) || num < 0) {
      toast.error("Please enter a valid non-negative credit amount.");
      return;
    }
    setSavingLimit(true);
    try {
      const res = await fetchApi<{ universalCreditLimit: string; updatedAt: string }>(
        "/settings/credit-limit",
        {
          method: "PUT",
          body: JSON.stringify({ universalCreditLimit: num.toFixed(2) }),
        },
        accessToken
      );
      setUniversalCreditLimit(res.universalCreditLimit);
      setEditLimitInput(res.universalCreditLimit);
      setIsEditingLimit(false);
      toast.success(
        `Universal credit limit successfully updated to ETB ${parseFloat(
          res.universalCreditLimit
        ).toLocaleString()} across all customer profiles!`
      );
      loadCustomers();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update universal credit limit.";
      toast.error(msg);
    } finally {
      setSavingLimit(false);
    }
  };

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
                setIsCustomerFormOpen(false);
                toast.success(
                  editingCustomer
                    ? `Customer '${c.name}' updated successfully.`
                    : `Customer '${c.name}' created successfully.`
                );
                loadCustomers();
              }}
            />
          )}

          {/* Embedded On-Page Payment Form */}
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

          {/* Universal Credit Policy Configuration Card */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-900/95 to-amber-950/20 border border-amber-500/30 rounded-2xl p-4 sm:p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Company Credit Policy
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                      Strict Flat Ceiling
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-0.5">
                    Universal Customer Credit Limit:{" "}
                    <span className="font-mono text-emerald-400 font-black text-base">
                      {parseFloat(universalCreditLimit).toLocaleString()} ETB
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 max-w-2xl">
                    Strict flat limit applied to all retail shops across all branches. Drivers and warehouse counter staff can onboard customers and issue credit deliveries up to this ceiling without manual approval.
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {isEditingLimit ? (
                  <form onSubmit={handleSaveUniversalLimit} className="flex items-center gap-2">
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="100"
                        required
                        value={editLimitInput}
                        onChange={(e) => setEditLimitInput(e.target.value)}
                        className="w-36 bg-slate-950 border border-amber-500/60 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
                        placeholder="e.g. 25000"
                      />
                      <span className="absolute right-2.5 top-1.5 text-[10px] font-bold text-slate-500">
                        ETB
                      </span>
                    </div>
                    <button
                      type="submit"
                      disabled={savingLimit}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {savingLimit ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Apply to All</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditLimitInput(universalCreditLimit);
                        setIsEditingLimit(false);
                      }}
                      className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                    >
                      <CloseIcon className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditLimitInput(universalCreditLimit);
                      setIsEditingLimit(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 text-xs font-bold transition shadow-sm cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Change Universal Limit</span>
                  </button>
                )}
              </div>
            </div>
          </div>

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

          {/* Customer Profile Detail Drawer */}
          {detailCustomer && (
            <CustomerDetailDrawer
              customer={detailCustomer}
              onClose={() => setDetailCustomer(null)}
              onRecordPayment={handleRecordPayment}
              onEdit={handleEditCustomer}
              onBottleDebtUpdated={loadCustomers}
            />
          )}

          {/* Customer Table */}
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl p-6">
            <CustomerTable
              customers={customers}
              loading={loading}
              onEdit={handleEditCustomer}
              onRecordPayment={handleRecordPayment}
              onNewCustomer={handleNewCustomer}
              onViewDetails={setDetailCustomer}
              onViewLedger={handleViewLedger}
              showBranchColumn={true}
            />
          </div>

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
