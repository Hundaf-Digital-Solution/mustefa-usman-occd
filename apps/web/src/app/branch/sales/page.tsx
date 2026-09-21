"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Building,
  Receipt,
  CheckSquare,
  Boxes,
  User,
  Truck,
  Store,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { type SaleDto, type WarehouseBalanceDto, type ProductDto } from "@occd/contracts";
import { SalesTable } from "@/components/sales/SalesTable";
import { UnifiedOnPageSaleForm, type AvailableStockItem } from "@/components/sales/UnifiedOnPageSaleForm";
import { TransactionDetailView } from "@/components/sales/TransactionDetailView";
import { CounterOnPageShiftClose } from "@/components/sales/CounterOnPageShiftClose";
import { useBranches } from "@/lib/use-branches";
import { useToast } from "@/lib/toast-context";
import {
  type StockHandoverItem,
  getStockHandovers,
  getPendingHandover,
  acceptStockHandover,
  disputeStockHandover,
  createStockHandover,
} from "@/lib/stock-handover";

export default function BranchSalesPage() {
  const { user, branch, accessToken } = useAuth();
  const isSuperAdmin = user?.role === SYSTEM_ROLES.SUPER_ADMIN;
  const { branches } = useBranches();
  const toast = useToast();

  const [selectedBranchId, setSelectedBranchId] = useState<string>(branches[0]?.id || "");

  useEffect(() => {
    if (!selectedBranchId && branches.length > 0) {
      setSelectedBranchId(branches[0].id);
    }
  }, [branches, selectedBranchId]);

  const activeBranchId = isSuperAdmin ? selectedBranchId : (user?.branchId || branch?.id || branches[0]?.id || "");
  const activeBranch = branches.find((b) => b.id === activeBranchId);
  const branchName = activeBranch?.name || branch?.name || "Bale Robe Regional Depot";

  const [sales, setSales] = useState<SaleDto[]>([]);
  const [warehouseBalances, setWarehouseBalances] = useState<AvailableStockItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [allocatedCrates, setAllocatedCrates] = useState<number>(150);

  // Inbound Stock Handover & Acceptance State
  const [pendingHandover, setPendingHandover] = useState<StockHandoverItem | null>(null);
  const [, setAcceptedHandovers] = useState<StockHandoverItem[]>([]);
  const [showDisputeInput, setShowDisputeInput] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");

  const loadHandovers = useCallback(() => {
    const pending = getPendingHandover(user?.id || user?.username || "sales_abebe", "BRANCH_COUNTER", activeBranchId);
    setPendingHandover(pending);

    const all = getStockHandovers(activeBranchId);
    const accepted = all.filter((h) => h.channel === "BRANCH_COUNTER" && h.status === "ACCEPTED");
    setAcceptedHandovers(accepted);

    if (accepted.length > 0) {
      const totalAccepted = accepted.reduce((sum, h) => sum + h.totalCrates, 0);
      setAllocatedCrates(totalAccepted);
    }
  }, [activeBranchId, user?.id, user?.username]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  // Active On-Page Tab: "POS" | "SHIFT_CLOSE" | "HISTORY"
  const [activeTab, setActiveTab] = useState<"POS" | "SHIFT_CLOSE" | "HISTORY">("POS");
  const [historyChannelFilter, setHistoryChannelFilter] = useState<"ALL" | "COUNTER" | "VEHICLE">("ALL");

  // Inline Receipt / Transaction Detail preview (Zero popup modals!)
  const [selectedSaleDetail, setSelectedSaleDetail] = useState<SaleDto | null>(null);

  const loadData = useCallback(async () => {
    if (!accessToken || !activeBranchId) return;
    setLoading(true);
    try {
      // 1. Load Sales
      const salesRes = await fetchApi<{ items: SaleDto[]; total: number } | SaleDto[] | { data: SaleDto[] }>(
        `/sales?branchId=${activeBranchId}&limit=100`,
        {},
        accessToken
      );
      const saleList = Array.isArray(salesRes)
        ? salesRes
        : "items" in salesRes && Array.isArray(salesRes.items)
        ? salesRes.items
        : "data" in salesRes && Array.isArray(salesRes.data)
        ? salesRes.data
        : [];
      setSales(saleList);

      // 2. Load Warehouse Stock Balances
      try {
        const invRes = await fetchApi<
          { items?: WarehouseBalanceDto[]; data?: WarehouseBalanceDto[] } | WarehouseBalanceDto[]
        >(`/inventory/balances?branchId=${activeBranchId}&limit=100`, {}, accessToken);

        const items = Array.isArray(invRes)
          ? invRes
          : "items" in invRes && Array.isArray(invRes.items)
          ? invRes.items
          : "data" in invRes && Array.isArray(invRes.data)
          ? invRes.data
          : [];

        if (items.length > 0) {
          setWarehouseBalances(
            items.map((it) => {
              const item = it as unknown as Record<string, unknown>;
              return {
                variantId: String(item.variantId || ""),
                productName: String(item.productName || "Beverage Product"),
                variantName: String(item.variantName || ""),
                productCode: String(item.productCode || ""),
                packagingType: String(item.packagingType || "RGB"),
                unitsPerCrate: Number(item.unitsPerCrate) || 24,
                quantityOnHand: Number(item.quantityOnHand) || 0,
                availableQuantity: Number(item.availableQuantity ?? item.quantityOnHand ?? 0),
                unitPrice: Number(item.unitPrice) || 35.0,
              };
            })
          );
        } else {
          // Graceful fallback from catalog products
          const prodRes = await fetchApi<{ items?: ProductDto[]; data?: ProductDto[] } | ProductDto[]>(
            "/products?limit=100",
            {},
            accessToken
          );
          const rawProds: unknown[] = Array.isArray(prodRes)
            ? prodRes
            : ("items" in prodRes && prodRes.items) || ("data" in prodRes && prodRes.data) || [];

          const fallbackStock: AvailableStockItem[] = [];
          rawProds.forEach((prodRaw) => {
            const p = prodRaw as Record<string, unknown>;
            if (p.variants && Array.isArray(p.variants)) {
              p.variants.forEach((varRaw) => {
                const v = varRaw as Record<string, unknown>;
                fallbackStock.push({
                  variantId: String(v.id || ""),
                  productName: String(p.name || "Beverage"),
                  variantName: String(v.name || "Standard"),
                  productCode: String(p.code || ""),
                  packagingType: String(v.packagingType || "RGB"),
                  unitsPerCrate: Number(v.unitsPerCrate) || 24,
                  quantityOnHand: 480, // Default generous warehouse floor balance
                  availableQuantity: 480,
                  unitPrice: Number(v.unitPrice) || 35.0,
                });
              });
            }
          });
          setWarehouseBalances(fallbackStock);
        }
      } catch (err) {
        console.error("Failed to load warehouse stock balances:", err);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load sales history.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [accessToken, activeBranchId, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleViewReceipt = (sale: SaleDto) => {
    setSelectedSaleDetail(sale);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaleSuccess = (newSale: SaleDto) => {
    toast.success(`Counter sale ${newSale.saleNumber} recorded! Audit invoice ready below.`);
    setSales((prev) => [newSale, ...prev]);
    setSelectedSaleDetail(newSale);
    loadData();
  };

  const counterSales = sales.filter((s) => s.channel !== "VEHICLE");
  const driverRouteSales = sales.filter((s) => s.channel === "VEHICLE");

  const counterCratesSold = counterSales.reduce((sum, s) => {
    return (
      sum +
      (s.items || []).reduce(
        (itemSum, it) => itemSum + Math.floor((it.quantity || 0) / (it.unitsPerCrate || 24)),
        0
      )
    );
  }, 0);
  const remainingCounterCrates = Math.max(0, allocatedCrates - counterCratesSold);

  const handleAcceptHandover = (handoverId: string) => {
    const updated = acceptStockHandover(handoverId, user?.fullName || "Abebe Kebede (Counter Sales)");
    if (updated) {
      toast.success(`Stock Handover ${updated.handoverNumber} accepted! ${updated.totalCrates} crates added to Counter POS.`);
      loadHandovers();
    }
  };

  const handleDisputeHandover = (handoverId: string) => {
    if (!disputeReason.trim()) {
      toast.error("Please provide a reason for the discrepancy dispute");
      return;
    }
    const updated = disputeStockHandover(handoverId, disputeReason.trim());
    if (updated) {
      toast.success(`Discrepancy logged for ${updated.handoverNumber}. Warehouse admin notified.`);
      setShowDisputeInput(false);
      setDisputeReason("");
      loadHandovers();
    }
  };

  const handleRequestTopup = () => {
    const topup = createStockHandover({
      channel: "BRANCH_COUNTER",
      recipientType: "SALES",
      recipientId: user?.id || user?.username || "sales_abebe",
      recipientName: user?.fullName || "Abebe Kebede",
      branchId: activeBranchId,
      branchName: branchName,
      type: "MIDDAY_TOPUP",
      status: "PENDING_ACCEPTANCE",
      dispatchedBy: "Depot Storekeeper",
      totalCrates: 50,
      totalUnits: 1200,
      notes: "Mid-day rush counter top-up allocation",
      items: [
        {
          productName: "Coca-Cola Regular 300ml RGB",
          packagingType: "RGB",
          crates: 30,
          looseUnits: 0,
          totalUnits: 720,
        },
        {
          productName: "Fanta Orange 300ml RGB",
          packagingType: "RGB",
          crates: 20,
          looseUnits: 0,
          totalUnits: 480,
        },
      ],
    });

    loadHandovers();
    toast.success(`Requested +50 crates top-up from warehouse (${topup.handoverNumber}). Pending acceptance.`);
  };

  const totalCollected = counterSales.reduce(
    (sum, s) => sum + parseFloat(s.paidAmount || "0"),
    0
  );
  const totalCounterGross = counterSales.reduce(
    (sum, s) => sum + parseFloat(s.netAmount || s.totalAmount || "0"),
    0
  );
  const totalCounterUnpaid = counterSales.reduce(
    (sum, s) => sum + parseFloat(s.outstandingAmount || "0"),
    0
  );

  const displayedSales =
    historyChannelFilter === "COUNTER"
      ? counterSales
      : historyChannelFilter === "VEHICLE"
      ? driverRouteSales
      : sales;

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
              <option key={b.id} value={b.id} className="bg-slate-900 text-white">
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );

  return (
    <ProtectedRoute
      allowedRoles={[
        SYSTEM_ROLES.SALES,
        SYSTEM_ROLES.BRANCH_ADMIN,
      ]}
    >
      <AppShell
        title="Depot Counter POS & Sales Desk"
        subtitle={`Walk-in beverage checkout, live warehouse inventory & shift handover • ${branchName}`}
        actions={topActions}
      >
        <div className="space-y-6">
          {/* 1. SELLER, ALLOCATED SHIFT QUOTA & WAREHOUSE STOREKEEPER TELEMETRY */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold">
                <Store className="w-3.5 h-3.5" /> Walk-in Depot Sales Desk
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                {user?.fullName || "Abebe Kebede (Counter Sales)"}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 font-mono">
                <span className="flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-slate-500" /> Seller: <strong className="text-white">{user?.username || "sales_abebe"}</strong>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-500" /> Depot: <strong className="text-white">{branchName}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {/* Counter Staging Shift Quota Card */}
              <div className="flex items-center gap-3.5 bg-slate-950 p-4 rounded-2xl border border-slate-800 shrink-0">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                  pendingHandover
                    ? "bg-amber-500/20 border border-amber-500/40 text-amber-400 animate-pulse"
                    : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                }`}>
                  <Boxes className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
                    <span>Counter Staging Quota</span>
                    {pendingHandover ? (
                      <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">
                        Pending Acceptance
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold flex items-center gap-0.5">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Accepted
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-black text-amber-400 font-mono">
                    {remainingCounterCrates} / {allocatedCrates} Crates Avail
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2">
                    <span>Sold: <strong className="text-white">{counterCratesSold} crt</strong></span>
                    <button
                      type="button"
                      onClick={handleRequestTopup}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold border border-slate-700 cursor-pointer"
                      title="Request +50 crates top-up from central warehouse"
                    >
                      +50 Top-up
                    </button>
                  </div>
                </div>
              </div>

              {/* Warehouse Staff Card (Requirement 6: Counter Sales sees warehouse keeper!) */}
              <div className="flex items-center gap-4 bg-slate-950 p-4 rounded-2xl border border-slate-800 shrink-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Warehouse In-Charge</div>
                  <div className="text-sm font-black text-white">Depot Admin (Store Manager)</div>
                  <div className="text-[11px] text-emerald-400 font-mono">Central Depot Inventory Controller</div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. ON-PAGE NAVIGATION TABS (Zero Modals!) */}
          <div className="flex items-center gap-2 bg-slate-900/90 p-1.5 rounded-2xl border border-slate-800 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab("POS");
                setSelectedSaleDetail(null);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === "POS"
                  ? "bg-amber-500 text-slate-950 shadow-lg shadow-amber-950/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>1. Counter POS Checkout (Walk-in Retailer Sale)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("SHIFT_CLOSE");
                setSelectedSaleDetail(null);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === "SHIFT_CLOSE"
                  ? "bg-amber-600 text-white shadow-lg shadow-amber-950/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              <span>2. End-of-Shift Submission (Handover to Cashier)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("HISTORY");
                setSelectedSaleDetail(null);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activeTab === "HISTORY"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-950/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <Boxes className="w-4 h-4" />
              <span>3. Depot Sales History ({sales.length})</span>
            </button>
          </div>

          {/* 3. INLINE TRANSACTION DETAIL & RECEIPT VIEW */}
          {selectedSaleDetail && (
            <TransactionDetailView
              sale={selectedSaleDetail}
              onClose={() => setSelectedSaleDetail(null)}
            />
          )}

          {/* TAB 1: ON-PAGE COUNTER POS (Unified Reusable Sale Form!) */}
          {activeTab === "POS" && activeBranchId && (
            <div className="space-y-6">
              {/* Inbound Stock Handover Card (When Admin dispatched stock to this counter) */}
              {pendingHandover && (
                <div className="bg-gradient-to-r from-amber-500/15 via-slate-900 to-slate-950 border-2 border-amber-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-4 duration-300">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-500/20 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center font-bold shrink-0">
                        <Boxes className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black text-amber-400 uppercase tracking-wider">
                            Inbound Stock Handover Awaiting Acceptance
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            {pendingHandover.handoverNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            {pendingHandover.type === "MORNING_LOAD" ? "Morning Staging Allocation" : "Mid-Day Top-Up"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1">
                          Dispatched by <strong className="text-white">{pendingHandover.dispatchedBy}</strong> at {pendingHandover.dispatchedAt} to your walk-in counter bay.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAcceptHandover(pendingHandover.id)}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-lg shadow-emerald-600/30 transition cursor-pointer flex items-center gap-2 active:scale-95"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Accept Products ({pendingHandover.totalCrates} Crates)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDisputeInput(!showDisputeInput)}
                        className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                      >
                        <AlertCircle className="w-4 h-4 text-amber-400" />
                        <span>Dispute</span>
                      </button>
                    </div>
                  </div>

                  {/* Line items breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {pendingHandover.items.map((it, idx) => (
                      <div key={idx} className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-white">{it.productName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{it.packagingType || "RGB"} • {it.totalUnits} Units</div>
                        </div>
                        <div className="text-sm font-black font-mono text-amber-400">{it.crates} Crates</div>
                      </div>
                    ))}
                  </div>

                  {showDisputeInput && (
                    <div className="bg-slate-950 border border-amber-500/30 rounded-2xl p-4 space-y-3">
                      <div className="text-xs font-bold text-amber-400">Report Quantity or Quality Discrepancy:</div>
                      <textarea
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        placeholder="e.g. Broken bottles on delivery, missing 5 crates of Coke, incorrect product batch..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                        rows={2}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDisputeInput(false)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDisputeHandover(pendingHandover.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                        >
                          Submit Discrepancy Report
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <UnifiedOnPageSaleForm
                channel="COUNTER"
                stockSourceTitle="Counter Staging Bay (Allocated Shift Stock)"
                availableStock={warehouseBalances}
                branchId={activeBranchId}
                accessToken={accessToken}
                onSuccess={handleSaleSuccess}
                warehouseStaff={{
                  name: "Depot Admin (Store Manager)",
                  role: "Central Depot Storekeeper",
                  bay: "Bay 1",
                  phone: "+251 91 144 5566",
                }}
              />
            </div>
          )}

          {/* TAB 2: ON-PAGE END-OF-SHIFT SUBMISSION (HANDOVER TO CASHIER) */}
          {activeTab === "SHIFT_CLOSE" && (
            <CounterOnPageShiftClose
              sales={counterSales}
              userId={user?.id || "sales_abebe"}
              sellerName={user?.fullName || "Abebe Kebede"}
              branchId={activeBranchId}
              branchName={branchName}
              allocatedCrates={allocatedCrates}
              onShiftSubmitted={() => {
                toast.success("Shift closing handover submitted to Cashier Tigist!");
              }}
            />
          )}

          {/* TAB 3: DEPOT SALES HISTORY & KPIS */}
          {activeTab === "HISTORY" && (
            <div className="space-y-6">
              {/* Channel Filter & KPIs */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setHistoryChannelFilter("ALL")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      historyChannelFilter === "ALL"
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    All Channels ({sales.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryChannelFilter("COUNTER")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                      historyChannelFilter === "COUNTER"
                        ? "bg-amber-600 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Counter Sales ({counterSales.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryChannelFilter("VEHICLE")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                      historyChannelFilter === "VEHICLE"
                        ? "bg-indigo-600 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Route Truck Sales ({driverRouteSales.length})</span>
                  </button>
                </div>

                <div className="text-xs font-mono text-slate-400">
                  Showing {displayedSales.length} settled transactions
                </div>
              </div>

              {/* KPI Header */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
                  <div className="text-xs text-slate-400 font-medium">Counter Walk-in Revenue</div>
                  <div className="text-2xl font-black text-white font-mono">
                    ETB {totalCounterGross.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-slate-500">{counterSales.length} walk-in sales</div>
                </div>

                <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
                  <div className="text-xs text-slate-400 font-medium">Cash Collected at Counter</div>
                  <div className="text-2xl font-black text-emerald-400 font-mono">
                    ETB {totalCollected.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-emerald-400/80 font-medium">Settled upfront</div>
                </div>

                <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-5 space-y-1">
                  <div className="text-xs text-slate-400 font-medium">Shop Debt Added</div>
                  <div className="text-2xl font-black text-amber-400 font-mono">
                    ETB {totalCounterUnpaid.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-amber-400/80 font-medium">Pay-later debt issued</div>
                </div>
              </div>

              {/* Sales History Table */}
              <SalesTable
                sales={displayedSales}
                loading={loading}
                onViewReceipt={handleViewReceipt}
              />
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
