"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Receipt,
  Search,
  Truck,
  Store,
  Building,
  RefreshCw,
  Wine,
  ArrowUpRight,
  DollarSign,
  Filter,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type SaleDto, type CustomerDto } from "@occd/contracts";
import { TransactionDetailView } from "@/components/sales/TransactionDetailView";
import { CustomerLedgerModal } from "@/components/sales/CustomerLedgerModal";
import { useBranches } from "@/lib/use-branches";
import { useToast } from "@/lib/toast-context";

export default function BranchInvoicesPage() {
  const { user, branch, accessToken } = useAuth();
  const toast = useToast();
  const isSuperAdmin = user?.role === SYSTEM_ROLES.SUPER_ADMIN;
  const { branches } = useBranches();

  const [selectedBranchId, setSelectedBranchId] = useState<string>("");

  useEffect(() => {
    if (!selectedBranchId && branches.length > 0) {
      setSelectedBranchId(branches[0].id);
    }
  }, [branches, selectedBranchId]);

  const activeBranchId = isSuperAdmin
    ? selectedBranchId || branches[0]?.id || ""
    : user?.branchId || branch?.id || branches[0]?.id || "";

  const activeBranch = branches.find((b) => b.id === activeBranchId);
  const branchName =
    activeBranch?.name ||
    branch?.name ||
    (branches.length > 0 ? branches[0].name : "Regional Depot");

  const [sales, setSales] = useState<SaleDto[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters & Search
  const [channelFilter, setChannelFilter] = useState<
    "ALL" | "VEHICLE" | "COUNTER"
  >("ALL");
  const [paymentFilter, setPaymentFilter] = useState<
    "ALL" | "PAID" | "CREDIT" | "PARTIAL"
  >("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  // Inspect specific receipt or customer ledger
  const [selectedSaleDetail, setSelectedSaleDetail] = useState<SaleDto | null>(
    null,
  );
  const [selectedCustomerForLedger, setSelectedCustomerForLedger] =
    useState<CustomerDto | null>(null);

  const loadSales = useCallback(
    async (isManual = false) => {
      if (!accessToken) return;
      setLoading(true);
      try {
        const q = activeBranchId
          ? `?branchId=${activeBranchId}&limit=100`
          : "?limit=100";
        const res = await fetchApi<
          { items: SaleDto[]; total: number } | SaleDto[] | { data: SaleDto[] }
        >(`/sales${q}`, {}, accessToken);
        let list = Array.isArray(res)
          ? res
          : "items" in res && Array.isArray(res.items)
            ? res.items
            : "data" in res && Array.isArray(res.data)
              ? res.data
              : [];

        // If empty for this specific query, fetch global sales
        if (list.length === 0) {
          try {
            const fallbackRes = await fetchApi<
              { items?: SaleDto[]; data?: SaleDto[] } | SaleDto[]
            >("/sales?limit=100", {}, accessToken);
            const fallbackList = Array.isArray(fallbackRes)
              ? fallbackRes
              : fallbackRes?.items || fallbackRes?.data || [];
            if (fallbackList.length > 0) {
              list = fallbackList;
            }
          } catch {
            // Ignore
          }
        }

        setSales(list);
        if (isManual) {
          toast.success("Sales invoices ledger refreshed");
        }
      } catch (err: unknown) {
        console.error("Failed to load sales invoices:", err);
        if (isManual) {
          toast.error("Failed to refresh sales invoices");
        }
      } finally {
        setLoading(false);
      }
    },
    [accessToken, activeBranchId, toast],
  );

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  // Breakdown metrics
  const driverSales = useMemo(
    () => sales.filter((s) => s.channel === "VEHICLE"),
    [sales],
  );
  const counterSales = useMemo(
    () => sales.filter((s) => s.channel !== "VEHICLE"),
    [sales],
  );

  const totalRevenue = useMemo(
    () =>
      sales.reduce(
        (sum, s) => sum + parseFloat(s.netAmount || s.totalAmount || "0"),
        0,
      ),
    [sales],
  );
  const driverRevenue = useMemo(
    () =>
      driverSales.reduce(
        (sum, s) => sum + parseFloat(s.netAmount || s.totalAmount || "0"),
        0,
      ),
    [driverSales],
  );
  const counterRevenue = useMemo(
    () =>
      counterSales.reduce(
        (sum, s) => sum + parseFloat(s.netAmount || s.totalAmount || "0"),
        0,
      ),
    [counterSales],
  );

  const totalCashPaid = useMemo(
    () => sales.reduce((sum, s) => sum + parseFloat(s.paidAmount || "0"), 0),
    [sales],
  );
  const totalShopDebt = useMemo(
    () =>
      sales.reduce((sum, s) => sum + parseFloat(s.outstandingAmount || "0"), 0),
    [sales],
  );

  const totalCratesCirculated = useMemo(() => {
    return sales.reduce((sum, s) => {
      return (
        sum +
        (s.items || []).reduce(
          (sub, it) =>
            sub + Math.floor((it.quantity || 0) / (it.unitsPerCrate || 24)),
          0,
        )
      );
    }, 0);
  }, [sales]);

  // Filtered List
  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      // 1. Channel
      if (channelFilter === "VEHICLE" && s.channel !== "VEHICLE") return false;
      if (channelFilter === "COUNTER" && s.channel === "VEHICLE") return false;

      // 2. Payment Status
      if (paymentFilter === "PAID" && s.paymentStatus !== "PAID") return false;
      if (
        paymentFilter === "CREDIT" &&
        parseFloat(s.outstandingAmount || "0") <= 0
      )
        return false;
      if (paymentFilter === "PARTIAL" && s.paymentStatus !== "PARTIAL")
        return false;

      // 3. Multi-field Search
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matchNumber = s.saleNumber?.toLowerCase().includes(q);
        const matchCustomer = s.customerName?.toLowerCase().includes(q);
        const matchBusiness = s.customerBusinessName?.toLowerCase().includes(q);
        const matchPhone = s.customerPhone?.toLowerCase().includes(q);
        const matchDriver = s.driverName?.toLowerCase().includes(q);
        const matchPlate = s.vehiclePlateNumber?.toLowerCase().includes(q);
        const matchVehicleCode = s.vehicleCode?.toLowerCase().includes(q);
        const matchSeller = s.soldByUserName?.toLowerCase().includes(q);
        const matchNotes = s.notes?.toLowerCase().includes(q);
        if (
          !matchNumber &&
          !matchCustomer &&
          !matchBusiness &&
          !matchPhone &&
          !matchDriver &&
          !matchPlate &&
          !matchVehicleCode &&
          !matchSeller &&
          !matchNotes
        ) {
          return false;
        }
      }

      return true;
    });
  }, [sales, channelFilter, paymentFilter, searchTerm]);

  const handleOpenCustomerLedger = (s: SaleDto) => {
    const cust: CustomerDto = {
      id: s.customerId || s.id,
      name: s.customerName || "Customer",
      businessName: s.customerBusinessName || null,
      phone: s.customerPhone || "+251 91 123 4567",
      branchId: activeBranchId,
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

  const topActions = (
    <div className="flex items-center gap-3">
      {isSuperAdmin && branches.length > 0 && (
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5">
          <Building className="w-3.5 h-3.5 text-amber-400" />
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="bg-transparent text-xs text-white font-medium outline-none cursor-pointer"
          >
            {branches.map((b) => (
              <option
                key={b.id}
                value={b.id}
                className="bg-slate-900 text-white"
              >
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="button"
        onClick={() => loadSales(true)}
        disabled={loading}
        title="Refresh Invoices"
        className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer border border-slate-700"
      >
        <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
      </button>
    </div>
  );

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.SUPER_ADMIN,
        SYSTEM_ROLES.BRANCH_ADMIN,
        SYSTEM_ROLES.CASHIER,
        SYSTEM_ROLES.FINANCE,
        SYSTEM_ROLES.SALES,
        SYSTEM_ROLES.DRIVER,
      ]}
    >
      <AppShell
        title="Commercial Sales & Driver Invoices"
        subtitle={`Official audit registry for Counter POS & Route Truck deliveries • ${branchName}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {/* 1. RECEIPT PREVIEW (Zero Modals!) */}
          {selectedSaleDetail && (
            <TransactionDetailView
              sale={selectedSaleDetail}
              onClose={() => setSelectedSaleDetail(null)}
            />
          )}

          {/* 2. CUSTOMER TRANSACTION LEDGER (When customer clicked) */}
          {selectedCustomerForLedger && (
            <CustomerLedgerModal
              customer={selectedCustomerForLedger}
              isOpen={Boolean(selectedCustomerForLedger)}
              onClose={() => setSelectedCustomerForLedger(null)}
              accessToken={accessToken}
            />
          )}

          {/* 3. EXECUTIVE FINANCIAL KPI CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Invoiced */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-1 shadow-xl">
              <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                <span>Total Commercial Revenue</span>
                <Receipt className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-white font-mono">
                ETB {totalRevenue.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                {sales.length} Invoices ({totalCratesCirculated} Crates)
              </div>
            </div>

            {/* Route Truck Deliveries (Bekele TRK-01) */}
            <div className="bg-slate-900/90 border border-blue-500/30 rounded-3xl p-5 space-y-1 shadow-xl">
              <div className="flex items-center justify-between text-blue-400 text-xs font-medium">
                <span className="flex items-center gap-1.5">
                  <Truck className="w-4 h-4" /> Route Truck Fleet
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 font-bold">
                  Route Fleet
                </span>
              </div>
              <div className="text-2xl font-black text-blue-300 font-mono">
                ETB {driverRevenue.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {driverSales.length} Route deliveries • Driver:{" "}
                {driverSales[0]?.driverName ||
                  driverSales[0]?.soldByUserName ||
                  "Route Drivers"}
              </div>
            </div>

            {/* Counter Walk-in Sales */}
            <div className="bg-slate-900/90 border border-amber-500/30 rounded-3xl p-5 space-y-1 shadow-xl">
              <div className="flex items-center justify-between text-amber-400 text-xs font-medium">
                <span className="flex items-center gap-1.5">
                  <Store className="w-4 h-4" /> Depot Counter POS
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 font-bold">
                  Front Desk
                </span>
              </div>
              <div className="text-2xl font-black text-amber-300 font-mono">
                ETB {counterRevenue.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {counterSales.length} Walk-in sales • Seller:{" "}
                {counterSales[0]?.soldByUserName || "Counter Sales Staff"}
              </div>
            </div>

            {/* Cash Collected vs Shop Debt */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-2 shadow-xl">
              <div className="text-xs text-slate-400 font-medium flex items-center justify-between">
                <span>Settlement Breakdown</span>
                <DollarSign className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                  <span className="text-slate-500 block text-[9px] uppercase">
                    Cash Paid
                  </span>
                  <strong className="text-emerald-400 text-sm font-bold">
                    ETB {totalCashPaid.toFixed(2)}
                  </strong>
                </div>
                <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                  <span className="text-slate-500 block text-[9px] uppercase">
                    Shop Debt
                  </span>
                  <strong className="text-amber-400 text-sm font-bold">
                    ETB {totalShopDebt.toFixed(2)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* 4. FILTER CONTROLS & SEARCH BAR */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              {/* Channel Selector: All vs Route Driver vs Counter */}
              <div className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-2xl border border-slate-800 overflow-x-auto w-full md:w-auto">
                <button
                  type="button"
                  onClick={() => setChannelFilter("ALL")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    channelFilter === "ALL"
                      ? "bg-slate-800 text-white shadow"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  All Invoices ({sales.length})
                </button>

                <button
                  type="button"
                  onClick={() => setChannelFilter("VEHICLE")}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    channelFilter === "VEHICLE"
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-900/40"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>Route Driver Deliveries ({driverSales.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setChannelFilter("COUNTER")}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    channelFilter === "COUNTER"
                      ? "bg-amber-600 text-white shadow-lg shadow-amber-900/40"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>Depot Counter Sales ({counterSales.length})</span>
                </button>
              </div>

              {/* Payment Filter */}
              <div className="flex items-center gap-2 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={paymentFilter}
                  onChange={(e) =>
                    setPaymentFilter(
                      e.target.value as "ALL" | "PAID" | "CREDIT" | "PARTIAL",
                    )
                  }
                  className="bg-slate-950 border border-slate-800 text-slate-200 text-xs font-medium rounded-xl px-3 py-2 outline-none cursor-pointer"
                >
                  <option value="ALL">All Payments</option>
                  <option value="PAID">Full Cash Paid</option>
                  <option value="CREDIT">Shop Debt (Credit)</option>
                  <option value="PARTIAL">Partial Split</option>
                </select>
              </div>

              {(searchTerm ||
                channelFilter !== "ALL" ||
                paymentFilter !== "ALL") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setChannelFilter("ALL");
                    setPaymentFilter("ALL");
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl transition cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by invoice # (e.g. SAL-BALE-0003), customer, shop name, phone, driver, plate, or seller..."
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-10 pr-4 py-3 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500/80 transition"
              />
            </div>
          </div>

          {/* 5. OFFICIAL INVOICES TABLE */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Receipt className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-black text-white">
                  Settled Commercial Invoices Registry
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-400">
                Showing {filteredSales.length} of {sales.length} invoices
              </span>
            </div>

            {filteredSales.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 space-y-2">
                <Receipt className="w-8 h-8 mx-auto text-slate-600" />
                <p>No invoices match your selected filters.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400 font-bold bg-slate-950/40">
                      <th className="py-3.5 px-4">Invoice #</th>
                      <th className="py-3.5 px-4">Customer Account</th>
                      <th className="py-3.5 px-4">Sales Channel & Staff</th>
                      <th className="py-3.5 px-4">Bottle Swap</th>
                      <th className="py-3.5 px-4 text-right">Total Invoiced</th>
                      <th className="py-3.5 px-4 text-right">Cash Paid</th>
                      <th className="py-3.5 px-4 text-right">Shop Debt</th>
                      <th className="py-3.5 px-4 text-center">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredSales.map((s) => {
                      const bottleMatch = s.notes?.match(
                        /\[BOTTLE:\s*([^\]]+)\]/,
                      );
                      const bInfo = bottleMatch ? bottleMatch[1] : null;

                      const total = parseFloat(
                        s.netAmount || s.totalAmount || "0",
                      );
                      const cash = parseFloat(s.paidAmount || "0");
                      const debt = parseFloat(s.outstandingAmount || "0");

                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-slate-800/40 transition"
                        >
                          {/* Invoice # & Date */}
                          <td
                            className="py-3.5 px-4 font-medium cursor-pointer group"
                            onClick={() => {
                              setSelectedSaleDetail(s);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            title="Click to view full receipt"
                          >
                            <div className="font-mono font-bold text-white group-hover:text-amber-400 transition">
                              {s.saleNumber}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {new Date(s.createdAt).toLocaleDateString()}{" "}
                              {new Date(s.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </td>

                          {/* Customer Name & Business */}
                          <td
                            className="py-3.5 px-4 cursor-pointer group"
                            onClick={() => handleOpenCustomerLedger(s)}
                            title={`Click to view all transactions for ${s.customerName}`}
                          >
                            <div className="font-bold text-white group-hover:text-amber-400 flex items-center gap-1.5 transition">
                              <span>
                                {s.customerName || "Walk-in Retailer"}
                              </span>
                              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 transition" />
                            </div>
                            {s.customerBusinessName && (
                              <div className="text-[10px] text-slate-400 group-hover:text-slate-300">
                                {s.customerBusinessName}
                              </div>
                            )}
                            <span className="inline-block text-[9px] text-amber-400/80 font-mono mt-0.5 hover:underline">
                              View customer ledger →
                            </span>
                          </td>

                          {/* Sales Channel & Staff (Driver vs Counter) */}
                          <td className="py-3.5 px-4">
                            {s.channel === "VEHICLE" ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                                  <Truck className="w-3 h-3" />
                                  <span>
                                    Route Truck (
                                    {s.vehiclePlateNumber ||
                                      s.vehicleCode ||
                                      "Delivery Truck"}
                                    )
                                  </span>
                                </span>
                                <div className="text-[11px] text-slate-300">
                                  Driver:{" "}
                                  <strong className="text-white">
                                    {s.driverName ||
                                      s.soldByUserName ||
                                      "Route Driver"}
                                  </strong>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                  <Store className="w-3 h-3" />
                                  <span>Depot Counter POS</span>
                                </span>
                                <div className="text-[11px] text-slate-300">
                                  Seller:{" "}
                                  <strong className="text-white">
                                    {s.soldByUserName || "Counter Sales Staff"}
                                  </strong>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Bottle Swap */}
                          <td className="py-3.5 px-4">
                            {bInfo ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                <Wine className="w-3 h-3" />
                                <span>{bInfo}</span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500 font-mono">
                                1-to-1 Swapped
                              </span>
                            )}
                          </td>

                          {/* Total */}
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-white">
                            ETB {total.toFixed(2)}
                          </td>

                          {/* Cash Paid */}
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                            ETB {cash.toFixed(2)}
                          </td>

                          {/* Shop Debt */}
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-400">
                            ETB {debt.toFixed(2)}
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                s.paymentStatus === "PAID"
                                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                  : s.paymentStatus === "PARTIAL"
                                    ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30"
                                    : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                              }`}
                            >
                              {s.paymentStatus || "PAID"}
                            </span>
                          </td>

                          {/* Receipt */}
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSaleDetail(s);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 ml-auto cursor-pointer border border-slate-700"
                              title="Inspect full invoice receipt"
                            >
                              <Receipt className="w-3.5 h-3.5 text-amber-400" />
                              <span>Receipt</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
