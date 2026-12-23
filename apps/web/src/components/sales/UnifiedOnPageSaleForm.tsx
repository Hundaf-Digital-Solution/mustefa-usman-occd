"use client";

import React, { useState, useEffect } from "react";
import {
  Truck,
  Store,
  User,
  Plus,
  Minus,
  AlertCircle,
  AlertTriangle,
  CreditCard,
  CheckCircle2,
  Wine,
  Boxes,
  Phone,
  Building,
  RefreshCw,
} from "lucide-react";
import { PAYMENT_METHODS, type PaymentMethod } from "@occd/config";
import { type CustomerDto, type SaleDto } from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";
import {
  getCustomerBottleDebt,
  recordCustomerBottleChange,
} from "@/lib/customer-bottle-debt";
import { useToast } from "@/lib/toast-context";

export interface AvailableStockItem {
  variantId: string;
  productName: string;
  variantName?: string;
  productCode?: string;
  packagingType?: string;
  unitsPerCrate: number;
  quantityOnHand: number;
  availableQuantity?: number;
  unitPrice?: number | string;
}

export interface UnifiedOnPageSaleFormProps {
  channel: "COUNTER" | "VEHICLE";
  stockSourceTitle: string; // e.g., "Truck TRK-01 Load" or "Bale Robe Central Warehouse"
  availableStock: AvailableStockItem[];
  branchId?: string | null;
  accessToken: string | null;
  onSuccess: (sale: SaleDto) => void;
  warehouseStaff?: { name: string; role: string; bay?: string; phone?: string };
}

interface CartItem {
  variantId: string;
  productName: string;
  variantName: string;
  packagingType: string;
  unitsPerCrate: number;
  maxUnits: number;
  crates: number;
  looseUnits: number;
  unitPrice: number;
}

export function UnifiedOnPageSaleForm({
  channel,
  stockSourceTitle,
  availableStock,
  branchId,
  accessToken,
  onSuccess,
  warehouseStaff,
}: UnifiedOnPageSaleFormProps) {
  const isDriver = channel === "VEHICLE";
  const toast = useToast();

  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [catalogPrices, setCatalogPrices] = useState<Record<string, number>>(
    {},
  );

  // Cart: variantId -> CartItem
  const [cart, setCart] = useState<Record<string, CartItem>>({});

  // Payment & Settlement:
  // "CASH" (Full cash paid)
  // "TRANSFER" (Full digital transfer CBE / Telebirr)
  // "SHOP_DEBT" (Add 100% to shop debt / pay later)
  // "PARTIAL" (Split payment: pay partial cash, rest to shop debt)
  const [settlementMode, setSettlementMode] = useState<
    "CASH" | "TRANSFER" | "SHOP_DEBT" | "PARTIAL"
  >("CASH");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PAYMENT_METHODS.CASH,
  );
  const [cashPaidInput, setCashPaidInput] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");

  // Bottle & Empties Return:
  // "FULL_EXCHANGE": 1-to-1 swap. Customer brings matching empties for all RGB crates.
  // "BOTTLE_DEBT": Customer borrows bottles without returning empties. Bottle debt increases.
  // "PARTIAL_EXCHANGE": Customer brings some empties, remainder becomes bottle debt.
  // "RETURN_PAST_DEBT": Customer brings extra empties to clear past bottle debt!
  const [bottleReturnMode, setBottleReturnMode] = useState<
    "FULL_EXCHANGE" | "BOTTLE_DEBT" | "PARTIAL_EXCHANGE" | "RETURN_PAST_DEBT"
  >("FULL_EXCHANGE");
  const [returnedEmptiesCrates, setReturnedEmptiesCrates] = useState<number>(0);
  const [extraPastEmptiesReturned, setExtraPastEmptiesReturned] =
    useState<number>(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load registered customers and product catalog baseline prices
  useEffect(() => {
    if (!accessToken) return;

    const loadData = async () => {
      setLoadingCustomers(true);
      try {
        // Fetch all customers (fallback to limit 100 so all registered shops appear)
        const custRes = await fetchApi<
          | { items: CustomerDto[]; total: number }
          | CustomerDto[]
          | { data: CustomerDto[] }
        >("/customers?limit=100", {}, accessToken);

        const list = Array.isArray(custRes)
          ? custRes
          : "items" in custRes &&
              Array.isArray((custRes as { items: CustomerDto[] }).items)
            ? (custRes as { items: CustomerDto[] }).items
            : "data" in custRes &&
                Array.isArray((custRes as { data: CustomerDto[] }).data)
              ? (custRes as { data: CustomerDto[] }).data
              : [];

        // If branchId is specified, sort branch customers first, but never hide registered customers!
        if (branchId) {
          list.sort((a, b) => {
            if (a.branchId === branchId && b.branchId !== branchId) return -1;
            if (a.branchId !== branchId && b.branchId === branchId) return 1;
            return a.name.localeCompare(b.name);
          });
        }

        setCustomers(list);
        if (list.length > 0 && !selectedCustomerId) {
          setSelectedCustomerId(list[0].id);
        }

        // Fetch products catalog prices
        const prodRes = await fetchApi<
          | { data?: Array<{ variants?: Array<{ id?: string; unitPrice?: string }> }>; items?: Array<{ variants?: Array<{ id?: string; unitPrice?: string }> }> }
          | Array<{ variants?: Array<{ id?: string; unitPrice?: string }> }>
        >("/products?limit=100", {}, accessToken).catch(() => null);
        if (prodRes) {
          const rawProds = Array.isArray(prodRes)
            ? prodRes
            : "data" in prodRes && Array.isArray(prodRes.data)
              ? prodRes.data
              : "items" in prodRes && Array.isArray(prodRes.items)
                ? prodRes.items
                : [];

          const priceMap: Record<string, number> = {};
          rawProds.forEach((p) => {
            if (p.variants && Array.isArray(p.variants)) {
              p.variants.forEach((v) => {
                if (v.id && v.unitPrice) {
                  priceMap[v.id] = parseFloat(v.unitPrice);
                }
              });
            }
          });
          setCatalogPrices(priceMap);
        }
      } catch (err: unknown) {
        console.error("Failed to load customer or product master data:", err);
      } finally {
        setLoadingCustomers(false);
      }
    };
    loadData();
  }, [accessToken, branchId]);

  // Active Selected Customer & Account Status
  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);
  const currentShopDebt = parseFloat(
    selectedCustomer?.currentCreditBalance || "0",
  );
  const debtAllowedLimit = parseFloat(selectedCustomer?.creditLimit || "0");
  const remainingDebtRoom = Math.max(0, debtAllowedLimit - currentShopDebt);
  const currentBottleDebt = selectedCustomer
    ? getCustomerBottleDebt(selectedCustomer.id)
    : 0;

  // Cart Calculations
  const cartItemsList = Object.values(cart);
  const totalCrates = cartItemsList.reduce((sum, it) => sum + it.crates, 0);
  const totalLooseUnits = cartItemsList.reduce(
    (sum, it) => sum + it.looseUnits,
    0,
  );
  const totalUnits = cartItemsList.reduce(
    (sum, it) => sum + it.crates * it.unitsPerCrate + it.looseUnits,
    0,
  );
  const grossSubtotal = cartItemsList.reduce((sum, it) => {
    const units = it.crates * it.unitsPerCrate + it.looseUnits;
    return sum + units * it.unitPrice;
  }, 0);

  const netPayable = grossSubtotal;

  // RGB Returnable glass bottle crate counting
  const totalRgbCratesDelivered = cartItemsList.reduce((sum, it) => {
    const isRgb =
      it.packagingType === "RGB" ||
      it.packagingType === "RGB_BOTTLE" ||
      !it.packagingType ||
      it.packagingType.toLowerCase().includes("bottle") ||
      it.packagingType.toLowerCase().includes("rgb");
    return isRgb ? sum + it.crates : sum;
  }, 0);

  // Synchronize payment inputs when total changes or mode changes
  useEffect(() => {
    if (settlementMode === "CASH") {
      setCashPaidInput(netPayable.toFixed(2));
      setPaymentMethod(PAYMENT_METHODS.CASH);
    } else if (settlementMode === "TRANSFER") {
      setCashPaidInput(netPayable.toFixed(2));
      setPaymentMethod(PAYMENT_METHODS.BANK_TRANSFER);
    } else if (settlementMode === "SHOP_DEBT") {
      setCashPaidInput("0.00");
      setPaymentMethod(PAYMENT_METHODS.CREDIT);
    } else if (settlementMode === "PARTIAL") {
      // Default to 50% cash if empty
      if (
        !cashPaidInput ||
        cashPaidInput === "0.00" ||
        parseFloat(cashPaidInput) > netPayable
      ) {
        setCashPaidInput((netPayable / 2).toFixed(2));
      }
      setPaymentMethod(PAYMENT_METHODS.CASH);
    }
  }, [settlementMode, netPayable]);

  // Adjust returned empties defaults when mode or cart changes
  useEffect(() => {
    if (bottleReturnMode === "FULL_EXCHANGE") {
      setReturnedEmptiesCrates(totalRgbCratesDelivered);
      setExtraPastEmptiesReturned(0);
    } else if (bottleReturnMode === "BOTTLE_DEBT") {
      setReturnedEmptiesCrates(0);
      setExtraPastEmptiesReturned(0);
    } else if (bottleReturnMode === "PARTIAL_EXCHANGE") {
      setReturnedEmptiesCrates(
        Math.max(0, Math.floor(totalRgbCratesDelivered / 2)),
      );
      setExtraPastEmptiesReturned(0);
    } else if (bottleReturnMode === "RETURN_PAST_DEBT") {
      setReturnedEmptiesCrates(totalRgbCratesDelivered);
      setExtraPastEmptiesReturned(Math.min(currentBottleDebt, 2));
    }
  }, [bottleReturnMode, totalRgbCratesDelivered, currentBottleDebt]);

  // Calculate live financial split
  const parsedCashPaid = Math.min(
    netPayable,
    Math.max(0, parseFloat(cashPaidInput) || 0),
  );
  const newDebtAdded = Math.max(0, netPayable - parsedCashPaid);
  const projectedTotalDebt = currentShopDebt + newDebtAdded;
  const isDebtLimitExceeded =
    debtAllowedLimit > 0 && projectedTotalDebt > debtAllowedLimit;

  // Calculate live bottle balance impact
  // Net bottle change: delivered RGB crates - total empties returned (including past debt cleared)
  const totalEmptiesReturnedToday =
    returnedEmptiesCrates + extraPastEmptiesReturned;
  const netBottleDebtDelta =
    totalRgbCratesDelivered - totalEmptiesReturnedToday;
  const projectedBottleDebt = Math.max(
    0,
    currentBottleDebt + netBottleDebtDelta,
  );

  // Cart helpers
  const handleUpdateCrates = (item: AvailableStockItem, delta: number) => {
    const vId = item.variantId;
    const unitsPerCrate = item.unitsPerCrate || 24;
    const maxUnits = item.availableQuantity ?? item.quantityOnHand ?? 0;
    const maxCrates = Math.floor(maxUnits / unitsPerCrate);
    const resolvedUnitPrice =
      catalogPrices[vId] ||
      (item.unitPrice ? parseFloat(String(item.unitPrice)) : 35.0);

    setCart((prev) => {
      const current = prev[vId] || {
        variantId: vId,
        productName: item.productName || "Beverage",
        variantName: item.variantName || "",
        packagingType: item.packagingType || "RGB",
        unitsPerCrate,
        maxUnits,
        crates: 0,
        looseUnits: 0,
        unitPrice: resolvedUnitPrice,
      };

      const newCrates = Math.max(
        0,
        Math.min(maxCrates, current.crates + delta),
      );
      if (newCrates === 0 && current.looseUnits === 0) {
        const next = { ...prev };
        delete next[vId];
        return next;
      }

      return {
        ...prev,
        [vId]: {
          ...current,
          crates: newCrates,
        },
      };
    });
  };

  const handleUpdateLoose = (item: AvailableStockItem, delta: number) => {
    const vId = item.variantId;
    const unitsPerCrate = item.unitsPerCrate || 24;
    const maxUnits = item.availableQuantity ?? item.quantityOnHand ?? 0;
    const resolvedUnitPrice =
      catalogPrices[vId] ||
      (item.unitPrice ? parseFloat(String(item.unitPrice)) : 35.0);

    setCart((prev) => {
      const current = prev[vId] || {
        variantId: vId,
        productName: item.productName || "Beverage",
        variantName: item.variantName || "",
        packagingType: item.packagingType || "RGB",
        unitsPerCrate,
        maxUnits,
        crates: 0,
        looseUnits: 0,
        unitPrice: resolvedUnitPrice,
      };

      const currentTotalUnits =
        current.crates * unitsPerCrate + current.looseUnits;
      const proposedTotal = currentTotalUnits + delta;
      if (proposedTotal < 0 || proposedTotal > maxUnits) return prev;

      const newLoose = Math.max(0, current.looseUnits + delta);
      if (current.crates === 0 && newLoose === 0) {
        const next = { ...prev };
        delete next[vId];
        return next;
      }

      return {
        ...prev,
        [vId]: {
          ...current,
          looseUnits: newLoose,
        },
      };
    });
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedCustomerId || cartItemsList.length === 0) {
      const msg = "Please select a customer and at least one beverage item.";
      setError(msg);
      toast.error(msg);
      return;
    }

    if (
      newDebtAdded > 0 &&
      debtAllowedLimit > 0 &&
      projectedTotalDebt > debtAllowedLimit
    ) {
      const msg = `Debt limit exceeded! Customer's Debt Allowed is ETB ${debtAllowedLimit.toFixed(2)}, but total debt would reach ETB ${projectedTotalDebt.toFixed(2)}.`;
      setError(msg);
      toast.error(msg);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const itemsPayload = cartItemsList.map((it) => ({
        variantId: it.variantId,
        quantity: it.crates * it.unitsPerCrate + it.looseUnits,
        unitPrice: it.unitPrice.toFixed(2),
      }));

      // Rich bottle audit tag in notes
      const bottleInfoTag = `[BOTTLE: ${bottleReturnMode} | Delivered: ${totalRgbCratesDelivered} crt | Returned Empties: ${totalEmptiesReturnedToday} crt | Bottle Debt Change: ${netBottleDebtDelta >= 0 ? `+${netBottleDebtDelta}` : netBottleDebtDelta} crt | New Bottle Debt: ${projectedBottleDebt} crt]`;
      const finalNotes = notes ? `${notes} • ${bottleInfoTag}` : bottleInfoTag;

      if (isDriver) {
        // Driver Route Sale
        const payload = {
          customerId: selectedCustomerId,
          items: itemsPayload,
          paidAmount: parsedCashPaid.toFixed(2),
          discountAmount: "0.00",
          paymentMethod,
          transactionReference: transactionReference || undefined,
          notes: finalNotes,
          applyAdvance: true,
        };

        const res = await fetchApi<{ sale: SaleDto } | SaleDto>(
          "/sales/route",
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
          accessToken,
        );

        const createdSale = "sale" in res ? res.sale : res;

        // Record customer bottle change locally
        recordCustomerBottleChange(selectedCustomerId, netBottleDebtDelta);

        // Reset cart and notify
        setCart({});
        toast.success(
          `Route sale ${createdSale.saleNumber || ""} processed successfully!`,
        );
        onSuccess(createdSale);
      } else {
        // Counter Sales
        const payload = {
          branchId: branchId || undefined,
          customerId: selectedCustomerId,
          items: itemsPayload,
          paidAmount: parsedCashPaid.toFixed(2),
          discountAmount: "0.00",
          paymentMethod,
          transactionReference: transactionReference || undefined,
          notes: finalNotes,
          applyAdvance: true,
        };

        const res = await fetchApi<{ sale: SaleDto } | SaleDto>(
          "/sales/counter",
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
          accessToken,
        );

        const createdSale = "sale" in res ? res.sale : res;

        // Record customer bottle change locally
        recordCustomerBottleChange(selectedCustomerId, netBottleDebtDelta);

        // Reset cart and notify
        setCart({});
        toast.success(
          `Counter sale ${createdSale.saleNumber || ""} processed successfully!`,
        );
        onSuccess(createdSale);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to record transaction.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 1. TOP HEADER: PERFORMER & DEPOT TELEMETRY */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div
              className={`p-3 rounded-2xl ${isDriver ? "bg-indigo-600/20 text-indigo-400 border border-indigo-500/30" : "bg-amber-600/20 text-amber-400 border border-amber-500/30"}`}
            >
              {isDriver ? (
                <Truck className="w-6 h-6" />
              ) : (
                <Store className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${isDriver ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20" : "bg-amber-500/10 text-amber-400 border border-amber-500/20"}`}
                >
                  {isDriver
                    ? "Route Delivery Sales"
                    : "Depot Counter POS Checkout"}
                </span>
                <span className="text-xs text-slate-400">
                  • Source:{" "}
                  <strong className="text-white">{stockSourceTitle}</strong>
                </span>
              </div>
              <h2 className="text-xl font-black text-white mt-1">
                {isDriver
                  ? "Truck Route Sale & Settlement"
                  : "Counter Sale & Walk-in Settlement"}
              </h2>
            </div>
          </div>

          {/* Warehouse Staff Card for Counter Sales */}
          {!isDriver && warehouseStaff && (
            <div className="flex items-center gap-3 bg-slate-950 px-4 py-2.5 rounded-2xl border border-slate-800 shrink-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-xs font-bold">
                <Building className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">
                  Warehouse Staff On-Duty
                </div>
                <div className="text-xs font-black text-white">
                  {warehouseStaff.name}
                </div>
                <div className="text-[10px] text-slate-500">
                  {warehouseStaff.role}{" "}
                  {warehouseStaff.bay ? `• ${warehouseStaff.bay}` : ""}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. CUSTOMER SELECTION & LIVE DEBT / BOTTLE POSITION */}
        <div className="space-y-3">
          <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <User className="w-4 h-4 text-emerald-400" />
              <span>Select Customer / Retail Shop</span>
            </span>
            {loadingCustomers && (
              <span className="text-[11px] text-slate-400">
                Loading shops...
              </span>
            )}
          </label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-2xl px-4 py-3 text-sm text-white font-medium outline-none transition cursor-pointer"
              >
                {customers.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    className="bg-slate-900 text-white"
                  >
                    {c.name} {c.businessName ? `(${c.businessName})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Customer Live Position Card */}
            {selectedCustomer && (
              <div className="md:col-span-2 bg-slate-950 p-4 rounded-2xl border border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">
                    Shop / Contact
                  </span>
                  <div className="text-xs font-bold text-white truncate mt-0.5">
                    {selectedCustomer.businessName || selectedCustomer.name}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3 text-slate-500" />{" "}
                    {selectedCustomer.phone}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">
                    Shop Debt Owed
                  </span>
                  <div className="text-sm font-black font-mono text-amber-400 mt-0.5">
                    ETB {currentShopDebt.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Limit: ETB {debtAllowedLimit.toFixed(2)} • Room: ETB{" "}
                    {remainingDebtRoom.toFixed(2)}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">
                    Bottles Owed (Past)
                  </span>
                  <div className="text-sm font-black font-mono text-amber-300 mt-0.5 flex items-center gap-1">
                    <Wine className="w-3.5 h-3.5 text-amber-400" />
                    <span>{currentBottleDebt} Crates Owed</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Unreturned glass crates
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">
                    Credit Standing
                  </span>
                  <div className="mt-1">
                    {isDebtLimitExceeded ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                        Over Debt Limit
                      </span>
                    ) : currentShopDebt > 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        Active Debt
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Zero Debt / Clean
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Contextual Notice for Past Shop Debt or Bottle Debt (Command 1) */}
          {selectedCustomer &&
            (currentShopDebt > 0 || currentBottleDebt > 0) && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 flex items-start gap-3 text-xs text-amber-300 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">
                    Outstanding Position for{" "}
                    {selectedCustomer.businessName || selectedCustomer.name}:
                  </div>
                  <div className="mt-0.5 text-slate-300">
                    {currentShopDebt > 0 && (
                      <span>
                        Shop owes{" "}
                        <strong>ETB {currentShopDebt.toFixed(2)}</strong> unpaid
                        debt (Credit room left: ETB{" "}
                        {remainingDebtRoom.toFixed(2)}).{" "}
                      </span>
                    )}
                    {currentBottleDebt > 0 && (
                      <span>
                        Shop owes{" "}
                        <strong>{currentBottleDebt} empty glass crates</strong>{" "}
                        from prior route deliveries.{" "}
                      </span>
                    )}
                    Select bottle exchange option below to either maintain,
                    increase, or pay down these balances.
                  </div>
                </div>
              </div>
            )}
        </div>
      </div>

      {/* 3. PRODUCT CATALOG & LIVE REMAINING STOCK */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <Boxes className="w-4 h-4 text-emerald-400" />
            <span>Select Beverages from {stockSourceTitle}</span>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {availableStock.length} Product Variants Available
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {availableStock.map((item) => {
            const vId = item.variantId;
            const unitsPerCrate = item.unitsPerCrate || 24;
            const totalStockUnits =
              item.availableQuantity ?? item.quantityOnHand ?? 0;
            const totalStockCrates = Math.floor(
              totalStockUnits / unitsPerCrate,
            );
            const inCart = cart[vId];
            const inCartCrates = inCart?.crates || 0;
            const inCartLoose = inCart?.looseUnits || 0;
            const inCartTotalUnits = inCartCrates * unitsPerCrate + inCartLoose;

            const remainingUnits = Math.max(
              0,
              totalStockUnits - inCartTotalUnits,
            );
            const remainingCrates = Math.floor(remainingUnits / unitsPerCrate);

            const resolvedUnitPrice =
              catalogPrices[vId] ||
              (item.unitPrice ? parseFloat(String(item.unitPrice)) : 35.0);
            const cratePrice = resolvedUnitPrice * unitsPerCrate;

            const isRgb =
              item.packagingType === "RGB" ||
              item.packagingType === "RGB_BOTTLE" ||
              !item.packagingType ||
              item.packagingType.toLowerCase().includes("bottle");

            return (
              <div
                key={vId}
                className={`p-4 rounded-2xl border transition space-y-3 ${
                  inCartTotalUnits > 0
                    ? "bg-slate-800/80 border-emerald-500/60 shadow-lg shadow-emerald-950/20"
                    : "bg-slate-950/80 border-slate-800/80 hover:border-slate-700"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-white">
                        {item.productName}
                      </h4>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${isRgb ? "bg-amber-500/15 text-amber-400 border border-amber-500/30" : "bg-blue-500/15 text-blue-400 border border-blue-500/30"}`}
                      >
                        {item.packagingType || "RGB"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {item.variantName || "Standard Glass"} • {unitsPerCrate}{" "}
                      btls/crt
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-black font-mono text-emerald-400">
                      ETB {cratePrice.toFixed(2)}/crt
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      ETB {resolvedUnitPrice.toFixed(2)}/btl
                    </div>
                  </div>
                </div>

                {/* Live Remaining Stock Indicator */}
                <div className="flex items-center justify-between text-[11px] bg-slate-900/90 px-3 py-1.5 rounded-xl border border-slate-800 font-mono">
                  <span className="text-slate-400">Remaining Live:</span>
                  <span
                    className={`font-bold ${remainingCrates > 0 ? "text-white" : "text-rose-400"}`}
                  >
                    {remainingCrates} of {totalStockCrates} crt (
                    {remainingUnits} btls)
                  </span>
                </div>

                {/* Crate Steppers */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleUpdateCrates(item, -1)}
                      disabled={inCartCrates === 0}
                      className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center font-bold text-xs transition cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-14 text-center font-mono font-bold text-xs text-white">
                      {inCartCrates} crt{" "}
                      {inCartLoose > 0 ? `+${inCartLoose}u` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleUpdateCrates(item, 1)}
                      disabled={remainingCrates === 0}
                      className="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center font-bold text-xs transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleUpdateLoose(item, 1)}
                      disabled={remainingUnits === 0}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-emerald-400 font-bold text-[10px] transition cursor-pointer"
                      title="Add 1 Loose Unit"
                    >
                      +1 u
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateCrates(item, 5)}
                      disabled={remainingCrates < 5}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-slate-300 font-bold text-[10px] transition cursor-pointer"
                    >
                      +5 crt
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. RETURNABLE GLASS BOTTLE (RGB) EXCHANGE PANEL */}
      {totalRgbCratesDelivered > 0 && (
        <div className="bg-slate-900/95 border border-amber-500/40 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wine className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-black text-white">
                Empty Bottle (RGB) Exchange & Debt Management
              </h3>
            </div>
            <div className="text-xs font-mono text-amber-300">
              Delivering{" "}
              <strong className="text-white">{totalRgbCratesDelivered}</strong>{" "}
              Full Glass Crates Today
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Mode 1: 1-to-1 Full Exchange */}
            <button
              type="button"
              onClick={() => setBottleReturnMode("FULL_EXCHANGE")}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer space-y-1 ${
                bottleReturnMode === "FULL_EXCHANGE"
                  ? "bg-emerald-500/15 border-emerald-500 text-white shadow-lg"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              <div className="text-xs font-bold text-emerald-400">
                1. Full 1-to-1 Exchange
              </div>
              <div className="text-[11px] text-slate-300">
                Shop returns all {totalRgbCratesDelivered} empty crates today.
              </div>
              <div className="text-[10px] text-emerald-400 font-mono mt-1">
                Bottle debt change: 0
              </div>
            </button>

            {/* Mode 2: Borrow Bottles (Bottle Debt) */}
            <button
              type="button"
              onClick={() => setBottleReturnMode("BOTTLE_DEBT")}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer space-y-1 ${
                bottleReturnMode === "BOTTLE_DEBT"
                  ? "bg-amber-500/15 border-amber-500 text-white shadow-lg"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              <div className="text-xs font-bold text-amber-400">
                2. Borrow Bottles (Bottle Debt)
              </div>
              <div className="text-[11px] text-slate-300">
                Shop gives 0 empties. Takes glass crates on credit.
              </div>
              <div className="text-[10px] text-amber-400 font-mono mt-1">
                +{totalRgbCratesDelivered} crates owed
              </div>
            </button>

            {/* Mode 3: Partial Empties Return */}
            <button
              type="button"
              onClick={() => setBottleReturnMode("PARTIAL_EXCHANGE")}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer space-y-1 ${
                bottleReturnMode === "PARTIAL_EXCHANGE"
                  ? "bg-blue-500/15 border-blue-500 text-white shadow-lg"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              <div className="text-xs font-bold text-blue-400">
                3. Partial Empties Exchange
              </div>
              <div className="text-[11px] text-slate-300">
                Shop returns some empties, remaining becomes debt.
              </div>
              <div className="text-[10px] text-blue-400 font-mono mt-1">
                Split bottle settlement
              </div>
            </button>

            {/* Mode 4: Return Past Owed Empties */}
            <button
              type="button"
              onClick={() => setBottleReturnMode("RETURN_PAST_DEBT")}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer space-y-1 ${
                bottleReturnMode === "RETURN_PAST_DEBT"
                  ? "bg-purple-500/15 border-purple-500 text-white shadow-lg"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              <div className="text-xs font-bold text-purple-400">
                4. Pay Down Past Bottle Debt
              </div>
              <div className="text-[11px] text-slate-300">
                Shop returns extra empties to clear past debt.
              </div>
              <div className="text-[10px] text-purple-400 font-mono mt-1">
                Clears past bottle debt
              </div>
            </button>
          </div>

          {/* Detailed Bottle Adjustment Inputs */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="text-slate-400 font-bold block mb-1">
                Empty Crates Returned Today
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setReturnedEmptiesCrates((v) => Math.max(0, v - 1))
                  }
                  className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center font-bold"
                >
                  -
                </button>
                <input
                  type="number"
                  min="0"
                  max={totalRgbCratesDelivered}
                  value={returnedEmptiesCrates}
                  onChange={(e) =>
                    setReturnedEmptiesCrates(
                      Math.max(0, parseInt(e.target.value) || 0),
                    )
                  }
                  className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-center font-mono font-bold text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setReturnedEmptiesCrates((v) =>
                      Math.min(totalRgbCratesDelivered, v + 1),
                    )
                  }
                  className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center font-bold"
                >
                  +
                </button>
                <span className="text-slate-500 text-[11px]">
                  of {totalRgbCratesDelivered}
                </span>
              </div>
            </div>

            {bottleReturnMode === "RETURN_PAST_DEBT" && (
              <div>
                <label className="text-purple-400 font-bold block mb-1">
                  Extra Empties Returned (Past Debt)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExtraPastEmptiesReturned((v) => Math.max(0, v - 1))
                    }
                    className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center font-bold"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="0"
                    max={currentBottleDebt}
                    value={extraPastEmptiesReturned}
                    onChange={(e) =>
                      setExtraPastEmptiesReturned(
                        Math.max(0, parseInt(e.target.value) || 0),
                      )
                    }
                    className="w-16 bg-slate-900 border border-purple-500/50 rounded-lg px-2 py-1 text-center font-mono font-bold text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setExtraPastEmptiesReturned((v) =>
                        Math.min(currentBottleDebt, v + 1),
                      )
                    }
                    className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center font-bold"
                  >
                    +
                  </button>
                  <span className="text-slate-500 text-[11px]">
                    max {currentBottleDebt}
                  </span>
                </div>
              </div>
            )}

            <div className="sm:col-span-1 bg-slate-900/60 p-3 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] uppercase font-bold">
                Projected Bottle Debt
              </span>
              <div className="text-sm font-black font-mono text-amber-400 mt-0.5">
                {projectedBottleDebt} Crates Owed
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Past: {currentBottleDebt} crt | Net Change:{" "}
                {netBottleDebtDelta >= 0
                  ? `+${netBottleDebtDelta}`
                  : netBottleDebtDelta}{" "}
                crt
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. FINANCIAL SETTLEMENT & CHECKOUT DESK */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-black text-white">
              Financial Settlement & Payment
            </h3>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-400">Total Order Amount:</span>
            <div className="text-xl font-black font-mono text-emerald-400">
              ETB {netPayable.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Settlement Mode Selection */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setSettlementMode("CASH")}
            className={`p-3 rounded-2xl border text-center font-bold text-xs transition cursor-pointer ${
              settlementMode === "CASH"
                ? "bg-emerald-600 text-white border-emerald-500 shadow-lg"
                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            1. Full Cash Paid
          </button>

          <button
            type="button"
            onClick={() => setSettlementMode("TRANSFER")}
            className={`p-3 rounded-2xl border text-center font-bold text-xs transition cursor-pointer ${
              settlementMode === "TRANSFER"
                ? "bg-blue-600 text-white border-blue-500 shadow-lg"
                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            2. Digital Transfer (CBE/Telebirr)
          </button>

          <button
            type="button"
            onClick={() => setSettlementMode("SHOP_DEBT")}
            className={`p-3 rounded-2xl border text-center font-bold text-xs transition cursor-pointer ${
              settlementMode === "SHOP_DEBT"
                ? "bg-amber-600 text-white border-amber-500 shadow-lg"
                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            3. Add to Shop Debt (Pay Later)
          </button>

          <button
            type="button"
            onClick={() => setSettlementMode("PARTIAL")}
            className={`p-3 rounded-2xl border text-center font-bold text-xs transition cursor-pointer ${
              settlementMode === "PARTIAL"
                ? "bg-purple-600 text-white border-purple-500 shadow-lg"
                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            4. Partial Cash + Shop Debt
          </button>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1">
              Cash Amount Paid Now (ETB)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={netPayable}
              value={cashPaidInput}
              onChange={(e) => setCashPaidInput(e.target.value)}
              disabled={settlementMode === "SHOP_DEBT"}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono font-bold outline-none"
              placeholder="0.00"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1">
              Transfer / Receipt Ref (Optional)
            </label>
            <input
              type="text"
              value={transactionReference}
              onChange={(e) => setTransactionReference(e.target.value)}
              placeholder="e.g. CBE-TX-9921 / Telebirr"
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1">
              Transaction Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Delivered to shop gate"
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
            />
          </div>
        </div>

        {/* Financial Split Summary Card */}
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800/90 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold">
              Total Invoiced
            </span>
            <div className="text-sm font-black font-mono text-white mt-0.5">
              ETB {netPayable.toFixed(2)}
            </div>
            <div className="text-[10px] text-slate-500">
              {totalCrates} crates{" "}
              {totalLooseUnits > 0 ? `+ ${totalLooseUnits} loose` : ""} •{" "}
              {totalUnits} units
            </div>
          </div>

          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold">
              Cash Received
            </span>
            <div className="text-sm font-black font-mono text-emerald-400 mt-0.5">
              ETB {parsedCashPaid.toFixed(2)}
            </div>
            <div className="text-[10px] text-emerald-500/80 font-bold">
              Immediate Settlement
            </div>
          </div>

          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold">
              Added to Shop Debt
            </span>
            <div className="text-sm font-black font-mono text-amber-400 mt-0.5">
              ETB {newDebtAdded.toFixed(2)}
            </div>
            <div className="text-[10px] text-slate-500">
              New Total Debt: ETB {projectedTotalDebt.toFixed(2)}
            </div>
          </div>

          <div>
            <span className="text-slate-400 text-[10px] uppercase font-bold">
              Allowed Debt Room
            </span>
            <div
              className={`text-sm font-black font-mono mt-0.5 ${isDebtLimitExceeded ? "text-rose-400" : "text-slate-300"}`}
            >
              ETB{" "}
              {Math.max(0, debtAllowedLimit - projectedTotalDebt).toFixed(2)}
            </div>
            <div className="text-[10px] text-slate-500">
              Limit: ETB {debtAllowedLimit.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Errors & Alerts */}
        {error && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isDebtLimitExceeded && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Warning: This sale pushes {selectedCustomer?.name} over their Debt
              Allowed ceiling of ETB {debtAllowedLimit.toFixed(2)}. Cashier or
              Admin approval required.
            </span>
          </div>
        )}

        {/* Submit Button */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting || cartItemsList.length === 0}
            className={`w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-xs transition shadow-xl flex items-center justify-center gap-2 cursor-pointer ${
              cartItemsList.length === 0 || submitting
                ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                : isDriver
                  ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30"
                  : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/30"
            }`}
          >
            {submitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Processing Transaction...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Confirm & Print {isDriver ? "Route Delivery" : "Counter"}{" "}
                  Receipt (ETB {netPayable.toFixed(2)})
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
