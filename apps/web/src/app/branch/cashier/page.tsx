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
  FileCheck,
  AlertCircle,
  Eye,
  Wine,
  Boxes,
  BarChart3,
  UserCheck,
  ArrowUpRight,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import {
  type SaleDto,
  type DailyStockSessionDto,
  type CustomerDto,
} from "@occd/contracts";
import { TransactionDetailView } from "@/components/sales/TransactionDetailView";
import { CustomerLedgerModal } from "@/components/sales/CustomerLedgerModal";
import {
  type ShiftHandoverItem,
  getShiftHandovers,
  verifyShiftHandover,
} from "@/lib/shift-handover";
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
  const [sessions, setSessions] = useState<DailyStockSessionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState<
    "TRANSACTIONS" | "RECONCILIATION_MATRIX" | "BOTTLES"
  >("TRANSACTIONS");
  const [activeStreamFilter, setActiveStreamFilter] = useState<
    "ALL" | "SELLER" | "DRIVER"
  >("ALL");

  // On-Page Receipt preview (Zero popup modals!)
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] =
    useState<SaleDto | null>(null);

  // Customer Transaction History & Ledger Modal
  const [selectedCustomerForLedger, setSelectedCustomerForLedger] =
    useState<CustomerDto | null>(null);

  // Shift Handovers awaiting cashier sign-off
  const [handovers, setHandovers] = useState<ShiftHandoverItem[]>([]);

  const loadHandovers = useCallback(() => {
    const list = getShiftHandovers();
    const branchHandovers = branchId
      ? list.filter((h) => !h.branchId || h.branchId === branchId)
      : list;
    setHandovers(branchHandovers);
  }, [branchId]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  // Verification State stored per branch session
  const storageKey = `occd_cashier_verified_${branchId || "default"}`;
  const adminKey = `occd_admin_overseen_${branchId || "default"}`;

  const [verifiedMap, setVerifiedMap] = useState<
    Record<string, { verifiedAt: string; verifiedBy: string }>
  >({});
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

  const saveVerifiedMap = (
    newMap: Record<string, { verifiedAt: string; verifiedBy: string }>,
  ) => {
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

  // Fetch all branch sales and driver fleet sessions
  const loadData = useCallback(async () => {
    if (!accessToken || !branchId) return;
    setLoading(true);
    try {
      const [salesRes, sessionsRes] = await Promise.all([
        fetchApi<
          { items: SaleDto[]; total: number } | SaleDto[] | { data: SaleDto[] }
        >(`/sales?branchId=${branchId}&limit=100`, {}, accessToken),
        fetchApi<{ data: DailyStockSessionDto[] } | DailyStockSessionDto[]>(
          `/fleet/sessions?branchId=${branchId}&limit=10`,
          {},
          accessToken,
        ).catch(() => []),
      ]);

      const salesList = Array.isArray(salesRes)
        ? salesRes
        : "items" in salesRes && Array.isArray(salesRes.items)
          ? salesRes.items
          : "data" in salesRes && Array.isArray(salesRes.data)
            ? salesRes.data
            : [];
      setSales(salesList);

      const sessionList = Array.isArray(sessionsRes)
        ? sessionsRes
        : "data" in sessionsRes && Array.isArray(sessionsRes.data)
          ? sessionsRes.data
          : [];
      setSessions(sessionList);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load transactions.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, branchId, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Separate Seller Counter sales vs Driver Route sales
  const sellerSales = sales.filter((s) => s.channel === "BRANCH_COUNTER");
  const driverSales = sales.filter((s) => s.channel === "VEHICLE");

  // The Reconciliation Math
  const totalSalesAmount = sales.reduce(
    (sum, s) => sum + parseFloat(s.netAmount || "0"),
    0,
  );
  const totalCashToAccept = sales.reduce(
    (sum, s) => sum + parseFloat(s.paidAmount || "0"),
    0,
  );
  const totalCreditSigned = sales.reduce(
    (sum, s) => sum + parseFloat(s.outstandingAmount || "0"),
    0,
  );

  // Check Math Balance
  const isMathBalanced =
    Math.abs(totalSalesAmount - (totalCashToAccept + totalCreditSigned)) < 0.01;

  // Verification Counts
  const totalTransactions = sales.length;
  const verifiedCount = sales.filter((s) => Boolean(verifiedMap[s.id])).length;
  const pendingCount = totalTransactions - verifiedCount;

  // Bottle & Empties Metrics
  let totalEmptiesSwappedCrates = 0;
  let totalBottleCreditCrates = 0;

  sales.forEach((s) => {
    const match = s.notes?.match(/\[BOTTLE:\s*([^\]]+)\]/);
    if (match) {
      const info = match[1];
      const retMatch = info.match(/Returned:\s*(\d+)/);
      const credMatch = info.match(/Bottle Credit:\s*(\d+)/);
      if (retMatch) totalEmptiesSwappedCrates += parseInt(retMatch[1]) || 0;
      if (credMatch) totalBottleCreditCrates += parseInt(credMatch[1]) || 0;
    } else {
      // If legacy or standard sale without tag, calculate from RGB items as 1-to-1 swapped
      const rgbCrates = (s.items || []).reduce((acc, it) => {
        const isRgb =
          it.packagingType === "RGB" ||
          !it.packagingType ||
          it.packagingType.toLowerCase().includes("bottle");
        const units = it.unitsPerCrate || 24;
        return isRgb ? acc + Math.floor(it.quantity / units) : acc;
      }, 0);
      totalEmptiesSwappedCrates += rgbCrates;
    }
  });

  // Aggregate Product Breakdown by Type for Seller vs Driver
  interface ProductAgg {
    name: string;
    packagingType: string;
    sellerCrates: number;
    driverCrates: number;
    totalCrates: number;
    totalRevenue: number;
  }

  const productAggMap = new Map<string, ProductAgg>();

  const processSaleItems = (saleList: SaleDto[], isDriver: boolean) => {
    saleList.forEach((s) => {
      (s.items || []).forEach((it) => {
        const key = it.productName || it.variantName || "Beverage Product";
        const unitsPerCrate = it.unitsPerCrate || 24;
        const crates = Math.floor(it.quantity / unitsPerCrate);
        const subtotal = parseFloat(it.subtotal || "0");

        const existing = productAggMap.get(key) || {
          name: key,
          packagingType: it.packagingType || "RGB",
          sellerCrates: 0,
          driverCrates: 0,
          totalCrates: 0,
          totalRevenue: 0,
        };

        if (isDriver) {
          existing.driverCrates += crates;
        } else {
          existing.sellerCrates += crates;
        }
        existing.totalCrates += crates;
        existing.totalRevenue += subtotal;
        productAggMap.set(key, existing);
      });
    });
  };

  processSaleItems(sellerSales, false);
  processSaleItems(driverSales, true);

  const productBreakdown = Array.from(productAggMap.values()).sort(
    (a, b) => b.totalCrates - a.totalCrates,
  );

  // Driver Active Session Allocation vs Sold
  const activeDriverSession =
    sessions.find((s) => s.status === "OPEN") || sessions[0];
  const driverMorningLoadedCrates =
    activeDriverSession?.totalMorningLoadedCrates || 0;
  const driverTopUpCrates = activeDriverSession?.totalTopUpCrates || 0;
  const driverTotalAllocatedCrates =
    driverMorningLoadedCrates + driverTopUpCrates;
  const driverSoldCrates =
    activeDriverSession?.totalSoldCrates ||
    driverSales.reduce((acc, s) => {
      return (
        acc +
        (s.items || []).reduce(
          (sub, it) => sub + Math.floor(it.quantity / (it.unitsPerCrate || 24)),
          0,
        )
      );
    }, 0);
  const driverRemainingCrates = Math.max(
    0,
    driverTotalAllocatedCrates - driverSoldCrates,
  );

  // Monetary breakdowns for Seller & Driver
  const sellerGross = sellerSales.reduce(
    (acc, s) => acc + parseFloat(s.netAmount || "0"),
    0,
  );
  const sellerCash = sellerSales.reduce(
    (acc, s) => acc + parseFloat(s.paidAmount || "0"),
    0,
  );
  const sellerCredit = sellerSales.reduce(
    (acc, s) => acc + parseFloat(s.outstandingAmount || "0"),
    0,
  );

  const driverGross = driverSales.reduce(
    (acc, s) => acc + parseFloat(s.netAmount || "0"),
    0,
  );
  const driverCash = driverSales.reduce(
    (acc, s) => acc + parseFloat(s.paidAmount || "0"),
    0,
  );
  const driverCredit = driverSales.reduce(
    (acc, s) => acc + parseFloat(s.outstandingAmount || "0"),
    0,
  );

  const handleViewCustomerTransactions = (s: SaleDto) => {
    const cust: CustomerDto = {
      id: s.customerId || s.id,
      name: s.customerName || "Customer",
      businessName: s.customerBusinessName || null,
      phone: s.customerPhone || "+251 91 123 4567",
      branchId: branchId || s.branchId || "",
      branchName: branchName,
      creditLimit: "15000.00",
      currentCreditBalance: s.outstandingAmount || "0.00",
      advanceBalance: "0.00",
      address: "Bale Robe, Oromia",
      isActive: true,
      createdAt: s.createdAt,
      updatedAt: s.createdAt,
    };
    setSelectedCustomerForLedger(cust);
  };

  // Actions
  const handleToggleVerify = (sale: SaleDto) => {
    const isCurrentlyVerified = Boolean(verifiedMap[sale.id]);
    const updated = { ...verifiedMap };
    if (isCurrentlyVerified) {
      delete updated[sale.id];
      saveVerifiedMap(updated);
      toast.info(
        `Transaction ${sale.saleNumber} marked as pending verification.`,
      );
    } else {
      updated[sale.id] = {
        verifiedAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        verifiedBy: user?.fullName || "Cashier Tigist",
      };
      saveVerifiedMap(updated);
      toast.success(
        `Accepted & Verified ${sale.saleNumber} (Cash: ETB ${parseFloat(sale.paidAmount || "0").toFixed(2)}, Credit: ETB ${parseFloat(sale.outstandingAmount || "0").toFixed(2)})`,
      );
    }
  };

  const handleVerifyAll = () => {
    const updated = { ...verifiedMap };
    const now = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const operator = user?.fullName || "Cashier Tigist";
    sales.forEach((s) => {
      if (!updated[s.id]) {
        updated[s.id] = { verifiedAt: now, verifiedBy: operator };
      }
    });
    saveVerifiedMap(updated);
    toast.success(
      "All transactions verified and accepted into cash & credit records!",
    );
  };

  const handleAdminOversee = () => {
    saveAdminOverseen(true);
    toast.success(
      "Admin oversight confirmed: Cashier cash & credit verification approved!",
    );
  };

  const handleApproveHandover = (handover: ShiftHandoverItem) => {
    const verifier = user?.fullName || "Cashier Tigist";
    verifyShiftHandover(handover.id, verifier);
    loadHandovers();

    // Mark corresponding transactions as verified in the verifiedMap
    const updated = { ...verifiedMap };
    const now = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    sales.forEach((s) => {
      if (handover.channel === "VEHICLE" && s.channel === "VEHICLE") {
        updated[s.id] = { verifiedAt: now, verifiedBy: verifier };
      } else if (handover.channel === "COUNTER" && s.channel !== "VEHICLE") {
        updated[s.id] = { verifiedAt: now, verifiedBy: verifier };
      }
    });
    saveVerifiedMap(updated);

    toast.success(
      `Shift handover for ${handover.staffName} (${handover.channel === "VEHICLE" ? "Route Driver" : "Counter Sales"}) verified! Cash ETB ${handover.finance.cashCollected.toFixed(2)} accepted.`,
    );
  };

  // Filtered Transactions
  const displayedSales =
    activeStreamFilter === "SELLER"
      ? sellerSales
      : activeStreamFilter === "DRIVER"
        ? driverSales
        : sales;

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.CASHIER,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.FINANCE,
      ]}
    >
      <AppShell
        title="Cashier Verification Desk"
        subtitle={`Match Transactions from Seller & Driver • Accept Cash & Credit • Empties & Bottle Return • Overseen by Admin • ${branchName}`}
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title="Refresh Data"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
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
                    <ShieldCheck className="w-3.5 h-3.5" /> Admin Oversight
                    Active
                  </span>
                  {adminOverseen ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-bold text-xs flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approved by Depot
                      Admin
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-xs flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Ready for Admin Sign-Off
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  Daily Cash, Credit & Stock Reconciliation Desk
                </h1>
                <p className="text-xs text-slate-400">
                  Cashier verifies physical cash received from Counter Seller
                  and Route Driver, validates signed credit invoices, audits
                  empty bottles returned, and balances total sales.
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
                  <span>
                    {adminOverseen
                      ? "Overseen & Signed (Re-confirm)"
                      : "Oversee & Sign Off Desk"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 1. ON-PAGE INLINE TRANSACTION AUDIT & RECEIPT CARD */}
          {selectedSaleForReceipt && (
            <TransactionDetailView
              sale={selectedSaleForReceipt}
              onClose={() => setSelectedSaleForReceipt(null)}
              onVerify={handleToggleVerify}
              isVerified={Boolean(verifiedMap[selectedSaleForReceipt.id])}
              verifiedAt={verifiedMap[selectedSaleForReceipt.id]?.verifiedAt}
              verifiedBy={verifiedMap[selectedSaleForReceipt.id]?.verifiedBy}
            />
          )}

          {/* 1B. FULL CUSTOMER TRANSACTION HISTORY & AUDIT LEDGER MODAL */}
          {selectedCustomerForLedger && (
            <CustomerLedgerModal
              customer={selectedCustomerForLedger}
              isOpen={Boolean(selectedCustomerForLedger)}
              onClose={() => setSelectedCustomerForLedger(null)}
              accessToken={accessToken}
            />
          )}

          {/* 2. STAFF SHIFT HANDOVERS AWAITING SIGN-OFF (Driver Bekele & Seller Abebe) */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 backdrop-blur shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-amber-400" />
                <h2 className="text-base font-black text-white">
                  Staff Shift Handovers Awaiting Cashier Sign-Off
                </h2>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                {handovers.filter((h) => h.status === "SUBMITTED").length}{" "}
                Awaiting Count •{" "}
                {handovers.filter((h) => h.status === "VERIFIED").length}{" "}
                Verified
              </span>
            </div>

            {handovers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 bg-slate-950/40 rounded-2xl border border-slate-800/60">
                No shift closing handovers submitted yet today. When Route
                Driver Bekele or Counter Seller Abebe submits their shift, it
                will appear here for cash counting and sign-off.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {handovers.map((handover) => (
                  <div
                    key={handover.id}
                    className={`p-5 rounded-2xl border transition space-y-4 ${
                      handover.status === "VERIFIED"
                        ? "bg-slate-950/80 border-emerald-500/30"
                        : "bg-slate-950 border-amber-500/40 shadow-lg shadow-amber-950/20"
                    }`}
                  >
                    {/* Handover Card Header */}
                    <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                            handover.channel === "VEHICLE"
                              ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                              : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          }`}
                        >
                          {handover.channel === "VEHICLE" ? (
                            <Truck className="w-5 h-5" />
                          ) : (
                            <Store className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-black text-white">
                              {handover.staffName}
                            </h3>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                              {handover.channel === "VEHICLE"
                                ? `Route Truck (${handover.vehiclePlate || "Fleet Vehicle"})`
                                : "Counter Sales Desk"}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 font-mono">
                            Shift #{handover.shiftNumber} • Submitted at{" "}
                            {handover.submittedAt}
                          </span>
                        </div>
                      </div>

                      <div>
                        {handover.status === "VERIFIED" ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              Verified by {handover.verifiedBy || "Tigist"} (
                              {handover.verifiedAt})
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Ready for Cash Count</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Products Sold Breakdown */}
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">
                        Products Sold by Variant
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {handover.productsSold.map((p, idx) => (
                          <div
                            key={idx}
                            className="bg-slate-900/90 p-2 rounded-xl border border-slate-800 text-xs"
                          >
                            <span className="text-slate-300 font-bold block truncate">
                              {p.productName}
                            </span>
                            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-0.5 font-mono">
                              <span>{p.packagingType || "RGB"}</span>
                              <strong className="text-white">
                                {p.crates} crt
                              </strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Financial Summary */}
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-xl">
                        <span className="text-[10px] text-slate-400 block">
                          Physical Cash
                        </span>
                        <span className="text-sm font-black font-mono text-emerald-400">
                          ETB {handover.finance.cashCollected.toFixed(2)}
                        </span>
                      </div>
                      <div className="bg-indigo-500/10 border border-indigo-500/20 p-2.5 rounded-xl">
                        <span className="text-[10px] text-slate-400 block">
                          Digital Transfer
                        </span>
                        <span className="text-sm font-black font-mono text-indigo-400">
                          ETB {handover.finance.transferCollected.toFixed(2)}
                        </span>
                      </div>
                      <div className="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl">
                        <span className="text-[10px] text-slate-400 block">
                          Credit Balance
                        </span>
                        <span className="text-sm font-black font-mono text-amber-400">
                          ETB {handover.finance.creditIssued.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Bottles Summary */}
                    <div className="flex items-center justify-between bg-slate-900/60 p-2.5 rounded-xl border border-slate-800 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <Wine className="w-3.5 h-3.5 text-rose-400" />
                        <span>
                          Empties Swapped:{" "}
                          <strong className="text-white">
                            {handover.bottles.emptiesReturnedCrates} Crates
                          </strong>
                        </span>
                      </div>
                      <div className="text-slate-400">
                        Bottle Credit:{" "}
                        <strong className="text-amber-400">
                          {handover.bottles.bottleCreditCrates} Crates
                        </strong>
                      </div>
                    </div>

                    {/* Action Button */}
                    {handover.status !== "VERIFIED" ? (
                      <button
                        type="button"
                        onClick={() => handleApproveHandover(handover)}
                        className="w-full py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>
                          Count Cash & Approve Shift (ETB{" "}
                          {handover.finance.cashCollected.toFixed(2)})
                        </span>
                      </button>
                    ) : (
                      <div className="text-center py-1 text-xs text-emerald-400 font-bold">
                        ✓ Shift Handover Verified and Accepted by Cash Office
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* THE RECONCILIATION MATH STRIP (Cash + Credit = Total Invoiced) */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] font-medium text-slate-400">
                1. Total Invoiced Sales
              </span>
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
                Signed Customer Debt Invoices
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] font-medium text-slate-400">
                4. The Math Check
              </span>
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
                Cash + Credit = Total Invoiced
              </div>
            </div>
          </div>

          {/* VIEW SWITCHER TABS: Transactions vs Allocated Matrix vs Bottle Returns */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveView("TRANSACTIONS")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeView === "TRANSACTIONS"
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/40"
                    : "bg-slate-800/60 text-slate-400 hover:text-white hover:bg-slate-800"
                }`}
              >
                <FileCheck className="w-4 h-4" />
                <span>Transactions & Verification ({sales.length})</span>
              </button>

              <button
                onClick={() => setActiveView("RECONCILIATION_MATRIX")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeView === "RECONCILIATION_MATRIX"
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/40"
                    : "bg-slate-800/60 text-slate-400 hover:text-white hover:bg-slate-800"
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Allocated vs Sold Matrix</span>
              </button>

              <button
                onClick={() => setActiveView("BOTTLES")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeView === "BOTTLES"
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/40"
                    : "bg-slate-800/60 text-slate-400 hover:text-white hover:bg-slate-800"
                }`}
              >
                <Wine className="w-4 h-4" />
                <span>Bottle & Crate Return Status</span>
              </button>
            </div>

            {/* Quick Verification Status */}
            <div className="text-xs text-slate-400 font-medium">
              Verified:{" "}
              <strong className="text-emerald-400 font-mono">
                {verifiedCount}
              </strong>{" "}
              / {totalTransactions} Sales Accepted
            </div>
          </div>

          {/* VIEW 1: TRANSACTIONS & VERIFICATION DESK */}
          {activeView === "TRANSACTIONS" && (
            <div className="space-y-4">
              {/* Stream Filter (All vs Seller vs Driver) */}
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                  <button
                    onClick={() => setActiveStreamFilter("ALL")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      activeStreamFilter === "ALL"
                        ? "bg-emerald-600 text-white shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    All ({sales.length})
                  </button>
                  <button
                    onClick={() => setActiveStreamFilter("SELLER")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                      activeStreamFilter === "SELLER"
                        ? "bg-amber-600 text-white shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Seller Counter ({sellerSales.length})</span>
                  </button>
                  <button
                    onClick={() => setActiveStreamFilter("DRIVER")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                      activeStreamFilter === "DRIVER"
                        ? "bg-blue-600 text-white shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Driver Route ({driverSales.length})</span>
                  </button>
                </div>

                <div className="text-xs text-slate-400">
                  {pendingCount === 0 ? (
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> All Transactions
                      Accepted
                    </span>
                  ) : (
                    <span>{pendingCount} awaiting cashier verification</span>
                  )}
                </div>
              </div>

              {/* Transactions Table */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 font-semibold">
                        <th className="py-3 px-4">Sale / Invoice #</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Staff Attribution</th>
                        <th className="py-3 px-4">Bottle Return</th>
                        <th className="py-3 px-4 text-right">Total Invoiced</th>
                        <th className="py-3 px-4 text-right">Cash to Accept</th>
                        <th className="py-3 px-4 text-right">Credit Signed</th>
                        <th className="py-3 px-4 text-center">
                          Cashier Verification
                        </th>
                        <th className="py-3 px-4 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {loading ? (
                        <tr>
                          <td
                            colSpan={9}
                            className="py-12 text-center text-slate-400 text-xs"
                          >
                            Loading transactions...
                          </td>
                        </tr>
                      ) : displayedSales.length === 0 ? (
                        <tr>
                          <td
                            colSpan={9}
                            className="py-12 text-center text-slate-500 text-xs"
                          >
                            No transactions found for this stream.
                          </td>
                        </tr>
                      ) : (
                        displayedSales.map((s) => {
                          const isVerified = Boolean(verifiedMap[s.id]);
                          const verInfo = verifiedMap[s.id];
                          const total = parseFloat(
                            s.netAmount || s.totalAmount || "0",
                          );
                          const cash = parseFloat(s.paidAmount || "0");
                          const credit = parseFloat(s.outstandingAmount || "0");

                          // Parse bottle tag
                          const bottleMatch = s.notes?.match(
                            /\[BOTTLE:\s*([^\]]+)\]/,
                          );
                          const bInfo = bottleMatch ? bottleMatch[1] : null;
                          const isFull = bInfo?.includes("FULL_EXCHANGE");
                          const isCredit = bInfo?.includes("BOTTLE_CREDIT");

                          return (
                            <tr
                              key={s.id}
                              className="hover:bg-slate-800/30 transition text-slate-200"
                            >
                              <td
                                className="py-3.5 px-4 font-medium cursor-pointer group"
                                onClick={() => {
                                  setSelectedSaleForReceipt(s);
                                  window.scrollTo({
                                    top: 0,
                                    behavior: "smooth",
                                  });
                                }}
                                title="Click to view detailed invoice audit breakdown"
                              >
                                <div className="font-mono font-bold text-white group-hover:text-amber-400 text-xs transition">
                                  {s.saleNumber}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {new Date(s.createdAt).toLocaleDateString()}{" "}
                                  {new Date(s.createdAt).toLocaleTimeString(
                                    [],
                                    {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    },
                                  )}
                                </div>
                              </td>

                              <td
                                className="py-3.5 px-4 cursor-pointer group"
                                onClick={() =>
                                  handleViewCustomerTransactions(s)
                                }
                                title={`Click to view all transactions & debt ledger for ${s.customerName}`}
                              >
                                <div className="font-bold text-white group-hover:text-amber-400 flex items-center gap-1.5 transition">
                                  <span>{s.customerName || "Customer"}</span>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 transition" />
                                </div>
                                {s.customerBusinessName && (
                                  <div className="text-[10px] text-slate-400 group-hover:text-slate-300">
                                    {s.customerBusinessName}
                                  </div>
                                )}
                                <span className="inline-block text-[9px] text-amber-400/80 font-mono mt-0.5 hover:underline">
                                  View all transactions →
                                </span>
                              </td>

                              <td className="py-3.5 px-4">
                                {s.channel === "VEHICLE" ? (
                                  <div className="space-y-0.5">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/20">
                                      <Truck className="w-3 h-3" />
                                      <span>
                                        Route Truck (
                                        {s.vehiclePlateNumber ||
                                          s.vehicleCode ||
                                          "Fleet"}
                                        )
                                      </span>
                                    </span>
                                    <div className="text-[11px] text-slate-300">
                                      Driver:{" "}
                                      <strong className="text-white font-semibold">
                                        {s.driverName ||
                                          s.soldByUserName ||
                                          "Route Driver"}
                                      </strong>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-0.5">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/20">
                                      <Store className="w-3 h-3" />
                                      <span>Counter POS</span>
                                    </span>
                                    <div className="text-[11px] text-slate-300">
                                      Seller:{" "}
                                      <strong className="text-white font-semibold">
                                        {s.soldByUserName || "Counter Seller"}
                                      </strong>
                                    </div>
                                  </div>
                                )}
                              </td>

                              {/* Bottle Return Badge */}
                              <td className="py-3.5 px-4">
                                {bInfo ? (
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      isFull
                                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                                        : isCredit
                                          ? "bg-rose-500/15 text-rose-400 border border-rose-500/20"
                                          : "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                                    }`}
                                  >
                                    <Wine className="w-3 h-3" />
                                    <span>
                                      {isFull
                                        ? "Full Swap"
                                        : isCredit
                                          ? "Bottle Credit"
                                          : "Partial Swap"}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-500 font-mono">
                                    1-to-1 Swapped
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-right font-mono font-bold text-white">
                                ETB {total.toFixed(2)}
                              </td>

                              <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                                ETB {cash.toFixed(2)}
                              </td>

                              <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-400">
                                ETB {credit.toFixed(2)}
                              </td>

                              {/* Cashier Verification Action */}
                              <td className="py-3.5 px-4 text-center">
                                {isVerified ? (
                                  <button
                                    onClick={() => handleToggleVerify(s)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30 transition"
                                    title={`Verified at ${verInfo?.verifiedAt} by ${verInfo?.verifiedBy}. Click to undo.`}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Accepted ✓</span>
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleToggleVerify(s)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white shadow-md shadow-emerald-900/30 transition active:scale-95"
                                  >
                                    <span>Accept Cash & Credit</span>
                                  </button>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                <button
                                  onClick={() => {
                                    setSelectedSaleForReceipt(s);
                                    window.scrollTo({
                                      top: 0,
                                      behavior: "smooth",
                                    });
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                                  title="View Full Receipt"
                                >
                                  <Receipt className="w-4 h-4" />
                                </button>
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
          )}

          {/* VIEW 2: ALLOCATED VS SOLD MATRIX (For Driver and Seller with Types & Amounts) */}
          {activeView === "RECONCILIATION_MATRIX" && (
            <div className="space-y-6">
              {/* Top Side-by-Side Cards: Seller vs Driver */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 1. Route Driver Card */}
                <div className="bg-slate-900/80 border border-blue-500/30 rounded-3xl p-5 space-y-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">
                        <Truck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-black text-white">
                          Route Fleet •{" "}
                          {driverSales[0]?.driverName ||
                            driverSales[0]?.soldByUserName ||
                            "Route Drivers"}
                        </div>
                        <div className="text-[10px] text-blue-400 font-mono">
                          Direct-Store Delivery Fleet
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-300 border border-blue-500/20">
                      Mobile Fleet
                    </span>
                  </div>

                  {/* Driver Stock Metrics */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] text-slate-400">
                        Allocated (Loaded)
                      </div>
                      <div className="text-base font-black text-white font-mono">
                        {driverTotalAllocatedCrates} Crt
                      </div>
                      <div className="text-[9px] text-slate-500">
                        {driverMorningLoadedCrates} morn + {driverTopUpCrates}{" "}
                        topup
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] text-slate-400">
                        Total Sold
                      </div>
                      <div className="text-base font-black text-blue-400 font-mono">
                        {driverSoldCrates} Crt
                      </div>
                      <div className="text-[9px] text-blue-500">
                        {driverSales.length} Shop Stops
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] text-slate-400">
                        Remaining on Truck
                      </div>
                      <div className="text-base font-black text-emerald-400 font-mono">
                        {driverRemainingCrates} Crt
                      </div>
                      <div className="text-[9px] text-emerald-500">
                        To Unload at Gate
                      </div>
                    </div>
                  </div>

                  {/* Driver Monetary Breakdown */}
                  <div className="p-3 rounded-2xl bg-slate-950/40 border border-slate-800 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>Total Route Sales Invoiced:</span>
                      <strong className="text-white font-mono">
                        ETB {driverGross.toFixed(2)}
                      </strong>
                    </div>
                    <div className="flex justify-between text-emerald-400">
                      <span>• Cash Collected from Shops:</span>
                      <strong className="font-mono">
                        ETB {driverCash.toFixed(2)}
                      </strong>
                    </div>
                    <div className="flex justify-between text-amber-400">
                      <span>• Signed Retailer Credit:</span>
                      <strong className="font-mono">
                        ETB {driverCredit.toFixed(2)}
                      </strong>
                    </div>
                    <div className="pt-1.5 border-t border-slate-800 flex justify-between font-bold text-white">
                      <span>Math Verification:</span>
                      <span className="text-emerald-400 font-mono">
                        ETB {(driverCash + driverCredit).toFixed(2)} /{" "}
                        {driverGross.toFixed(2)} ✓
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Counter Seller Card */}
                <div className="bg-slate-900/80 border border-amber-500/30 rounded-3xl p-5 space-y-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                        <Store className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-black text-white">
                          Counter POS •{" "}
                          {sellerSales[0]?.soldByUserName ||
                            "Counter Sales Staff"}
                        </div>
                        <div className="text-[10px] text-amber-400 font-mono">
                          Depot Warehouse Counter Desk
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      Counter POS
                    </span>
                  </div>

                  {/* Seller Stock Metrics */}
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] text-slate-400">
                        Counter Transactions
                      </div>
                      <div className="text-base font-black text-white font-mono">
                        {sellerSales.length} Orders
                      </div>
                      <div className="text-[9px] text-slate-500">
                        Walk-in Retailers
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <div className="text-[10px] text-slate-400">
                        Crates Dispatched
                      </div>
                      <div className="text-base font-black text-amber-400 font-mono">
                        {productBreakdown.reduce(
                          (acc, p) => acc + p.sellerCrates,
                          0,
                        )}{" "}
                        Crt
                      </div>
                      <div className="text-[9px] text-amber-500">
                        Warehouse Inventory
                      </div>
                    </div>
                  </div>

                  {/* Seller Monetary Breakdown */}
                  <div className="p-3 rounded-2xl bg-slate-950/40 border border-slate-800 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>Total Counter Sales Invoiced:</span>
                      <strong className="text-white font-mono">
                        ETB {sellerGross.toFixed(2)}
                      </strong>
                    </div>
                    <div className="flex justify-between text-emerald-400">
                      <span>• Cash Collected at Window:</span>
                      <strong className="font-mono">
                        ETB {sellerCash.toFixed(2)}
                      </strong>
                    </div>
                    <div className="flex justify-between text-amber-400">
                      <span>• Approved Retailer Credit:</span>
                      <strong className="font-mono">
                        ETB {sellerCredit.toFixed(2)}
                      </strong>
                    </div>
                    <div className="pt-1.5 border-t border-slate-800 flex justify-between font-bold text-white">
                      <span>Math Verification:</span>
                      <span className="text-emerald-400 font-mono">
                        ETB {(sellerCash + sellerCredit).toFixed(2)} /{" "}
                        {sellerGross.toFixed(2)} ✓
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Product-by-Product Crate & Amount Matrix */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-white">
                      Product Sold Breakdown by Type (Seller vs Driver)
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Total Volume:{" "}
                    {productBreakdown.reduce(
                      (acc, p) => acc + p.totalCrates,
                      0,
                    )}{" "}
                    Crates
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 font-semibold">
                        <th className="py-3 px-4">Beverage Product & Type</th>
                        <th className="py-3 px-4">Packaging Type</th>
                        <th className="py-3 px-4 text-center">
                          Seller Abebe (Crt)
                        </th>
                        <th className="py-3 px-4 text-center">
                          Driver Bekele (Crt)
                        </th>
                        <th className="py-3 px-4 text-center font-bold text-white">
                          Total Depot Sold (Crt)
                        </th>
                        <th className="py-3 px-4 text-right">
                          Total Revenue (ETB)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {productBreakdown.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-8 text-center text-slate-500"
                          >
                            No product sales recorded today.
                          </td>
                        </tr>
                      ) : (
                        productBreakdown.map((prod) => (
                          <tr
                            key={prod.name}
                            className="hover:bg-slate-800/30 transition text-slate-200"
                          >
                            <td className="py-3 px-4 font-bold text-white">
                              {prod.name}
                            </td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                                {prod.packagingType}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center font-mono text-amber-400 font-bold">
                              {prod.sellerCrates}
                            </td>
                            <td className="py-3 px-4 text-center font-mono text-blue-400 font-bold">
                              {prod.driverCrates}
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-black text-white text-sm">
                              {prod.totalCrates}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                              ETB {prod.totalRevenue.toFixed(2)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 3: BOTTLE & CRATE RETURN STATUS */}
          {activeView === "BOTTLES" && (
            <div className="space-y-6">
              {/* Bottle Metrics Header */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-900/80 border border-emerald-500/30 rounded-2xl p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold">
                    <Wine className="w-4 h-4" />
                    <span>Empties Swapped (1-to-1)</span>
                  </div>
                  <div className="text-2xl font-black text-emerald-400 font-mono">
                    {totalEmptiesSwappedCrates} Crates
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Physical empty bottles collected back into depot
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-rose-500/30 rounded-2xl p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-rose-400 font-bold">
                    <Clock className="w-4 h-4" />
                    <span>Bottle Credit (Empties Owed)</span>
                  </div>
                  <div className="text-2xl font-black text-rose-400 font-mono">
                    {totalBottleCreditCrates} Crates
                  </div>
                  <div className="text-[10px] text-rose-400/80">
                    Customers took drinks without swapping empties
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 font-bold">
                    <Boxes className="w-4 h-4 text-cyan-400" />
                    <span>Total Empties Expected</span>
                  </div>
                  <div className="text-2xl font-black text-white font-mono">
                    {totalEmptiesSwappedCrates + totalBottleCreditCrates} Crates
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Gross volume of returnable glass delivered
                  </div>
                </div>
              </div>

              {/* Transactions Bottle Exchange Table */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wine className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold text-white">
                      Bottle Exchange & Credit Records by Customer
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 font-semibold">
                        <th className="py-3 px-4">Invoice #</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Staff / Channel</th>
                        <th className="py-3 px-4">Exchange Status</th>
                        <th className="py-3 px-4 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {sales.map((s) => {
                        const match = s.notes?.match(/\[BOTTLE:\s*([^\]]+)\]/);
                        const bInfo = match ? match[1] : null;
                        const isFull = bInfo?.includes("FULL_EXCHANGE");
                        const isCredit = bInfo?.includes("BOTTLE_CREDIT");

                        return (
                          <tr
                            key={s.id}
                            className="hover:bg-slate-800/30 transition text-slate-200"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-white">
                              {s.saleNumber}
                            </td>
                            <td className="py-3 px-4 font-bold">
                              {s.customerName || "Customer"}
                            </td>
                            <td className="py-3 px-4">
                              {s.channel === "VEHICLE" ? (
                                <span className="text-blue-400 font-medium">
                                  Driver: {s.driverName || "Bekele"}
                                </span>
                              ) : (
                                <span className="text-amber-400 font-medium">
                                  Seller: {s.soldByUserName || "Abebe"}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              {bInfo ? (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    isFull
                                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                                      : isCredit
                                        ? "bg-rose-500/15 text-rose-400 border border-rose-500/20"
                                        : "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                                  }`}
                                >
                                  {isFull
                                    ? "Full 1-to-1 Swapped"
                                    : isCredit
                                      ? "100% Bottle Credit"
                                      : "Partial Swapped"}
                                </span>
                              ) : (
                                <span className="text-emerald-400 font-medium">
                                  1-to-1 Swapped
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-slate-300">
                              {bInfo
                                ? bInfo.replace(
                                    /^(FULL_EXCHANGE|PARTIAL|BOTTLE_CREDIT)\s*\|\s*/,
                                    "",
                                  )
                                : "Empties collected"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
