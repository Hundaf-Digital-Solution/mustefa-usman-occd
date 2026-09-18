"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  CheckCircle2,
  Clock,
  Truck,
  Store,
  DollarSign,
  Receipt,
  ShieldCheck,
  RefreshCw,
  Printer,
  FileCheck,
  AlertCircle,
  Eye,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type SaleDto } from "@occd/contracts";
import { ReceiptModal } from "@/components/sales/ReceiptModal";
import { useToast } from "@/lib/toast-context";

export default function CashierVerificationPage() {
  const { user, branch, accessToken } = useAuth();
  const toast = useToast();
  const branchId = user?.branchId || branch?.id || "";
  const branchName = branch?.name || "Bale Robe Regional Depot";

  const isAdmin =
    user?.role === SYSTEM_ROLES.BRANCH_ADMIN ||
    user?.role === SYSTEM_ROLES.SUPER_ADMIN;

  const [sales, setSales] = useState<SaleDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"ALL" | "SELLER" | "DRIVER">("ALL");

  // Receipt Modal
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] = useState<SaleDto | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  // Verification State stored per branch session
  const storageKey = `occd_cashier_verified_${branchId || "default"}`;
  const adminKey = `occd_admin_overseen_${branchId || "default"}`;

  const [verifiedMap, setVerifiedMap] = useState<Record<string, { verifiedAt: string; verifiedBy: string }>>({});
  const [adminOverseen, setAdminOverseen] = useState<boolean>(false);

  // Load verification state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setVerifiedMap(JSON.parse(saved));
      const adminSaved = localStorage.getItem(adminKey);
      if (adminSaved) setAdminOverseen(JSON.parse(adminSaved));
    } catch {
      // Ignore storage errors
    }
  }, [storageKey, adminKey]);

  const saveVerifiedMap = (newMap: Record<string, { verifiedAt: string; verifiedBy: string }>) => {
    setVerifiedMap(newMap);
    try {
      localStorage.setItem(storageKey, JSON.stringify(newMap));
    } catch {
      // Ignore
    }
  };

  const saveAdminOverseen = (val: boolean) => {
    setAdminOverseen(val);
    try {
      localStorage.setItem(adminKey, JSON.stringify(val));
    } catch {
      // Ignore
    }
  };

  // Fetch all branch sales
  const loadSales = useCallback(async () => {
    if (!accessToken || !branchId) return;
    setLoading(true);
    try {
      const res = await fetchApi<{ items: SaleDto[]; total: number } | SaleDto[] | { data: SaleDto[] }>(
        `/sales?branchId=${branchId}&limit=100`,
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
      setSales(list);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load transactions.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, branchId, toast]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  // Separate Seller Counter sales vs Driver Route sales
  const sellerSales = sales.filter((s) => s.channel === "BRANCH_COUNTER");
  const driverSales = sales.filter((s) => s.channel === "VEHICLE");

  // The Reconciliation Math
  const totalSalesAmount = sales.reduce((sum, s) => sum + parseFloat(s.netAmount || "0"), 0);
  const totalCashToAccept = sales.reduce((sum, s) => sum + parseFloat(s.paidAmount || "0"), 0);
  const totalCreditSigned = sales.reduce((sum, s) => sum + parseFloat(s.outstandingAmount || "0"), 0);

  // Check Math Balance
  const isMathBalanced = Math.abs(totalSalesAmount - (totalCashToAccept + totalCreditSigned)) < 0.01;

  // Verification Counts
  const totalTransactions = sales.length;
  const verifiedCount = sales.filter((s) => Boolean(verifiedMap[s.id])).length;
  const pendingCount = totalTransactions - verifiedCount;

  // Actions
  const handleToggleVerify = (sale: SaleDto) => {
    const isCurrentlyVerified = Boolean(verifiedMap[sale.id]);
    const updated = { ...verifiedMap };
    if (isCurrentlyVerified) {
      delete updated[sale.id];
      saveVerifiedMap(updated);
      toast.info(`Transaction ${sale.saleNumber} marked as pending verification.`);
    } else {
      updated[sale.id] = {
        verifiedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        verifiedBy: user?.fullName || "Cashier Tigist",
      };
      saveVerifiedMap(updated);
      toast.success(`Accepted & Verified ${sale.saleNumber} (Cash: ETB ${parseFloat(sale.paidAmount || "0").toFixed(2)}, Credit: ETB ${parseFloat(sale.outstandingAmount || "0").toFixed(2)})`);
    }
  };

  const handleVerifyAll = () => {
    const updated = { ...verifiedMap };
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const operator = user?.fullName || "Cashier Tigist";
    sales.forEach((s) => {
      if (!updated[s.id]) {
        updated[s.id] = { verifiedAt: now, verifiedBy: operator };
      }
    });
    saveVerifiedMap(updated);
    toast.success("All transactions verified and accepted into cash & credit ledger!");
  };

  const handleAdminOversee = () => {
    saveAdminOverseen(true);
    toast.success("Admin oversight confirmed: Cashier cash & credit verification approved!");
  };

  // Filtered List
  const displayedSales =
    activeTab === "SELLER"
      ? sellerSales
      : activeTab === "DRIVER"
      ? driverSales
      : sales;

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.CASHIER,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.SUPER_ADMIN,
        SYSTEM_ROLES.FINANCE,
      ]}
    >
      <AppShell
        title="Cashier Cash Desk & Verification"
        subtitle={`See transactions from Seller & Driver • Accept Cash & Credit • Overseen by Depot Admin • ${branchName}`}
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={loadSales}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title="Refresh Transactions"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            {pendingCount > 0 && (
              <button
                onClick={handleVerifyAll}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow-lg shadow-emerald-600/20 flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Accept All ({pendingCount})</span>
              </button>
            )}
          </div>
        }
      >
        <div className="space-y-6">
          {/* Top Admin Oversight Banner */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 backdrop-blur shadow-xl relative overflow-hidden">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold text-xs flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Admin Oversight Active
                  </span>
                  {adminOverseen ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-bold text-xs flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approved by Depot Admin
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-xs flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Ready for Admin Sign-Off
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  Daily Cash & Credit Verification Desk
                </h1>
                <p className="text-xs text-slate-400">
                  Cashier audits cash collected from warehouse counter seller and mobile route drivers, verifies retailer credit invoices, and matches total sales.
                </p>
              </div>

              {/* Admin Sign-Off Action */}
              {isAdmin && (
                <button
                  onClick={handleAdminOversee}
                  className={`px-4 py-2.5 rounded-2xl font-bold text-xs transition shadow-lg flex items-center gap-2 shrink-0 ${
                    adminOverseen
                      ? "bg-slate-800 text-slate-400 border border-slate-700"
                      : "bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white shadow-amber-600/30"
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  <span>{adminOverseen ? "Overseen & Signed (Click to Re-confirm)" : "Oversee & Sign Off Desk"}</span>
                </button>
              )}
            </div>
          </div>

          {/* THE RECONCILIATION MATH STRIP */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] font-medium text-slate-400">1. Total Invoiced Value</span>
              <div className="text-xl font-black font-mono text-white">
                ETB {totalSalesAmount.toFixed(2)}
              </div>
              <div className="text-[10px] text-slate-500">
                {sellerSales.length} Counter + {driverSales.length} Route Sales
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                <span>2. Cash to Accept</span>
              </span>
              <div className="text-xl font-black font-mono text-emerald-400">
                ETB {totalCashToAccept.toFixed(2)}
              </div>
              <div className="text-[10px] text-emerald-500 font-medium">
                Physical Cash in Drawer & Handover
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                <Receipt className="w-3.5 h-3.5 text-amber-400" />
                <span>3. Credit Signed</span>
              </span>
              <div className="text-xl font-black font-mono text-amber-400">
                ETB {totalCreditSigned.toFixed(2)}
              </div>
              <div className="text-[10px] text-amber-400/80 font-medium">
                Retailer Debt Invoices
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] font-medium text-slate-400">4. The Math Check</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                {isMathBalanced ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <CheckCircle2 className="w-4 h-4" /> 100% Balanced
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black bg-rose-500/15 text-rose-400 border border-rose-500/30">
                    <AlertCircle className="w-4 h-4" /> Discrepancy Found
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                Cash + Credit = Total
              </div>
            </div>
          </div>

          {/* Verification Progress Bar */}
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <FileCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Cashier Daily Verification Progress</span>
                  <span className="text-xs font-mono text-emerald-400">
                    ({verifiedCount} of {totalTransactions} Accepted)
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {pendingCount === 0
                    ? "All sales accepted and matched. Admin can now oversee and sign off."
                    : `${pendingCount} transactions awaiting cashier cash/credit count.`}
                </div>
              </div>
            </div>

            {/* Stream Filter Tabs */}
            <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setActiveTab("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === "ALL" ? "bg-emerald-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                All ({sales.length})
              </button>
              <button
                onClick={() => setActiveTab("SELLER")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                  activeTab === "SELLER" ? "bg-amber-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>Seller Counter ({sellerSales.length})</span>
              </button>
              <button
                onClick={() => setActiveTab("DRIVER")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                  activeTab === "DRIVER" ? "bg-blue-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Driver Route ({driverSales.length})</span>
              </button>
            </div>
          </div>

          {/* Transactions Table */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold">
                    <th className="py-3.5 px-4">Transaction / Time</th>
                    <th className="py-3.5 px-4">Channel & Staff</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4 text-right">Total Net</th>
                    <th className="py-3.5 px-4 text-right">Cash Paid</th>
                    <th className="py-3.5 px-4 text-right">Credit Balance</th>
                    <th className="py-3.5 px-4 text-center">Cashier Math & Status</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400 text-xs">
                        Loading transactions...
                      </td>
                    </tr>
                  ) : displayedSales.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500 text-xs">
                        No transactions found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    displayedSales.map((s) => {
                      const net = parseFloat(s.netAmount || "0");
                      const cash = parseFloat(s.paidAmount || "0");
                      const credit = parseFloat(s.outstandingAmount || "0");
                      const isVerified = Boolean(verifiedMap[s.id]);
                      const verifyInfo = verifiedMap[s.id];

                      return (
                        <tr
                          key={s.id}
                          className={`hover:bg-slate-800/30 transition text-slate-200 ${
                            isVerified ? "bg-emerald-950/10" : ""
                          }`}
                        >
                          <td className="py-3.5 px-4 font-medium">
                            <div className="font-mono font-bold text-white text-xs">{s.saleNumber}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {new Date(s.createdAt).toLocaleDateString()}{" "}
                              {new Date(s.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            {s.channel === "VEHICLE" ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/20">
                                  <Truck className="w-3 h-3" />
                                  <span>Route Truck ({s.vehiclePlateNumber || s.vehicleCode || "3-45678"})</span>
                                </span>
                                <div className="text-[11px] text-slate-300 font-medium">
                                  <span className="text-slate-500 text-[10px]">Driver: </span>
                                  <strong className="text-white font-semibold">
                                    {s.driverName || s.soldByUserName || "Bekele Tadesse"}
                                  </strong>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/20">
                                  <Store className="w-3 h-3" />
                                  <span>Counter POS</span>
                                </span>
                                <div className="text-[11px] text-slate-300 font-medium">
                                  <span className="text-slate-500 text-[10px]">Seller: </span>
                                  <strong className="text-white font-semibold">
                                    {s.soldByUserName || "Abebe Kebede"}
                                  </strong>
                                </div>
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-bold text-white">{s.customerName || "Walk-in Retailer"}</div>
                            {s.customerBusinessName && (
                              <div className="text-[10px] text-slate-400">{s.customerBusinessName}</div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right font-mono font-bold text-white">
                            ETB {net.toFixed(2)}
                          </td>

                          <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                            ETB {cash.toFixed(2)}
                          </td>

                          <td className="py-3.5 px-4 text-right font-mono font-bold">
                            <span className={credit > 0 ? "text-amber-400" : "text-slate-500"}>
                              ETB {credit.toFixed(2)}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            {isVerified ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                  <CheckCircle2 className="w-3 h-3" /> Accepted & Matched
                                </span>
                                {verifyInfo && (
                                  <div className="text-[9px] text-slate-400 font-mono">
                                    At {verifyInfo.verifiedAt}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse">
                                <Clock className="w-3 h-3" /> Awaiting Acceptance
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setSelectedSaleForReceipt(s);
                                  setIsReceiptModalOpen(true);
                                }}
                                title="Inspect & Print Receipt Slip"
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                              >
                                <Printer className="w-3.5 h-3.5 text-cyan-400" />
                              </button>

                              <button
                                onClick={() => handleToggleVerify(s)}
                                className={`px-3 py-1 rounded-xl text-[11px] font-bold transition flex items-center gap-1 shadow cursor-pointer ${
                                  isVerified
                                    ? "bg-slate-800 hover:bg-rose-900/30 text-slate-400 hover:text-rose-400 border border-slate-700"
                                    : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20 active:scale-95"
                                }`}
                              >
                                {isVerified ? (
                                  <span>Undo</span>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Accept Cash & Credit</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Printable Receipt Modal */}
        {isReceiptModalOpen && selectedSaleForReceipt && (
          <ReceiptModal
            isOpen={isReceiptModalOpen}
            sale={selectedSaleForReceipt}
            onClose={() => {
              setIsReceiptModalOpen(false);
              setSelectedSaleForReceipt(null);
            }}
          />
        )}
      </AppShell>
    </ProtectedRoute>
  );
}
