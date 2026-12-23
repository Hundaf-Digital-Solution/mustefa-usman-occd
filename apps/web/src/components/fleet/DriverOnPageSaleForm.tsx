"use client";

import React, { useState, useEffect } from "react";
import {
  Truck,
  User,
  Plus,
  Minus,
  AlertCircle,
  CreditCard,
  CheckCircle2,
  Clock,
  Wine,
} from "lucide-react";
import { PAYMENT_METHODS, type PaymentMethod } from "@occd/config";
import {
  type CustomerDto,
  type VehicleBalanceDto,
  type SaleDto,
} from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";

interface DriverOnPageSaleFormProps {
  vehicleBalances: VehicleBalanceDto[];
  accessToken: string | null;
  branchId?: string | null;
  onSuccess: (sale: SaleDto) => void;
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

export function DriverOnPageSaleForm({
  vehicleBalances,
  accessToken,
  branchId,
  onSuccess,
}: DriverOnPageSaleFormProps) {
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [catalogPrices, setCatalogPrices] = useState<Record<string, number>>(
    {},
  );

  // Cart
  const [cart, setCart] = useState<Record<string, CartItem>>({});

  // Payment & Settlement Modes: Cash, Transfer (Telebirr/CBE), Credit, Partial
  const [settlementMode, setSettlementMode] = useState<
    "CASH" | "TRANSFER" | "CREDIT" | "PARTIAL"
  >("CASH");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PAYMENT_METHODS.CASH,
  );
  const [paidAmount, setPaidAmount] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");

  // Bottle & Empties Return: FULL_EXCHANGE | PARTIAL | BOTTLE_CREDIT
  const [bottleReturnMode, setBottleReturnMode] = useState<
    "FULL_EXCHANGE" | "PARTIAL" | "BOTTLE_CREDIT"
  >("FULL_EXCHANGE");
  const [returnedEmptiesCrates, setReturnedEmptiesCrates] = useState<number>(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load customers & product catalog baseline prices
  useEffect(() => {
    if (!accessToken) return;

    const loadData = async () => {
      setLoadingCustomers(true);
      try {
        const query = branchId
          ? `?branchId=${branchId}&limit=100`
          : "?limit=100";
        const [custRes, prodRes] = await Promise.all([
          fetchApi<
            | { items: CustomerDto[]; total: number }
            | CustomerDto[]
            | { data: CustomerDto[] }
          >(`/customers${query}`, {}, accessToken),
          fetchApi<
            | { data?: Array<{ variants?: Array<{ id?: string; unitPrice?: string }> }>; items?: Array<{ variants?: Array<{ id?: string; unitPrice?: string }> }> }
            | Array<{ variants?: Array<{ id?: string; unitPrice?: string }> }>
          >("/products?limit=100", {}, accessToken).catch(() => null),
        ]);

        const list = Array.isArray(custRes)
          ? custRes
          : "items" in custRes &&
              Array.isArray((custRes as { items: CustomerDto[] }).items)
            ? (custRes as { items: CustomerDto[] }).items
            : "data" in custRes &&
                Array.isArray((custRes as { data: CustomerDto[] }).data)
              ? (custRes as { data: CustomerDto[] }).data
              : [];
        setCustomers(list);
        if (list.length > 0 && !selectedCustomerId) {
          setSelectedCustomerId(list[0].id);
        }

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
        console.error("Failed to load customers for route:", err);
      } finally {
        setLoadingCustomers(false);
      }
    };
    loadData();
  }, [accessToken, branchId]);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  // Add / remove crate helpers
  const handleUpdateCrates = (balance: VehicleBalanceDto, delta: number) => {
    const vId = balance.variantId;
    const unitsPerCrate = balance.unitsPerCrate || 24;
    const maxCrates = Math.floor((balance.quantityOnHand || 0) / unitsPerCrate);
    const resolvedUnitPrice =
      catalogPrices[vId] ||
      (balance.unitPrice ? parseFloat(balance.unitPrice) : 35.0);

    setCart((prev) => {
      const current = prev[vId] || {
        variantId: vId,
        productName: balance.productName || "Beverage",
        variantName: balance.variantName || "",
        packagingType: balance.packagingType || "RGB",
        unitsPerCrate,
        maxUnits: balance.quantityOnHand || 0,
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

  // Cart Subtotals
  const cartItemsList = Object.values(cart);
  const totalQuantityUnits = cartItemsList.reduce(
    (sum, it) => sum + it.crates * it.unitsPerCrate + it.looseUnits,
    0,
  );
  const totalCrates = cartItemsList.reduce((sum, it) => sum + it.crates, 0);
  const grossSubtotal = cartItemsList.reduce((sum, it) => {
    const units = it.crates * it.unitsPerCrate + it.looseUnits;
    return sum + units * it.unitPrice;
  }, 0);

  const netPayable = grossSubtotal;

  // Auto-fill paid amount based on settlement
  useEffect(() => {
    if (settlementMode === "CASH") {
      setPaidAmount(netPayable.toFixed(2));
      setPaymentMethod(PAYMENT_METHODS.CASH);
    } else if (settlementMode === "TRANSFER") {
      setPaidAmount(netPayable.toFixed(2));
      setPaymentMethod(PAYMENT_METHODS.BANK_TRANSFER);
    } else if (settlementMode === "CREDIT") {
      setPaidAmount("0.00");
      setPaymentMethod(PAYMENT_METHODS.CREDIT);
    }
  }, [settlementMode, netPayable]);

  // Bottle returns calculation
  const totalRgbCratesDelivered = cartItemsList.reduce((sum, it) => {
    const isRgb =
      it.packagingType === "RGB" ||
      it.packagingType === "RGB_BOTTLE" ||
      !it.packagingType ||
      it.packagingType.toLowerCase().includes("bottle");
    return isRgb ? sum + it.crates : sum;
  }, 0);

  const bottleCreditDebtCrates =
    bottleReturnMode === "FULL_EXCHANGE"
      ? 0
      : bottleReturnMode === "BOTTLE_CREDIT"
        ? totalRgbCratesDelivered
        : Math.max(0, totalRgbCratesDelivered - returnedEmptiesCrates);

  const emptiesSwappedCrates =
    bottleReturnMode === "FULL_EXCHANGE"
      ? totalRgbCratesDelivered
      : bottleReturnMode === "BOTTLE_CREDIT"
        ? 0
        : returnedEmptiesCrates;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedCustomerId || cartItemsList.length === 0)
      return;

    setError(null);
    setSubmitting(true);

    try {
      const itemsPayload = cartItemsList.map((it) => ({
        variantId: it.variantId,
        quantity: it.crates * it.unitsPerCrate + it.looseUnits,
        unitPrice: it.unitPrice.toFixed(2),
      }));

      const paid = parseFloat(paidAmount) || 0;

      const bottleInfoTag = `[BOTTLE: ${bottleReturnMode} | Returned: ${emptiesSwappedCrates} crt | Bottle Credit: ${bottleCreditDebtCrates} crt]`;
      const finalNotes = notes ? `${notes} • ${bottleInfoTag}` : bottleInfoTag;

      const payload = {
        customerId: selectedCustomerId,
        items: itemsPayload,
        paidAmount: paid.toFixed(2),
        discountAmount: "0.00",
        paymentMethod,
        transactionReference: transactionReference || undefined,
        notes: finalNotes,
      };

      const res = await fetchApi<{ data?: SaleDto } | SaleDto>(
        "/sales/route",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      const created = "data" in res && res.data ? res.data : (res as SaleDto);
      setCart({});
      setNotes("");
      setTransactionReference("");
      setReturnedEmptiesCrates(0);
      setBottleReturnMode("FULL_EXCHANGE");
      onSuccess(created);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to record route sale";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <span>Quick Route Sale Entry (On-Page POS)</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold">
                Live Isuzu NPR Truck Stock
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Select customer, tap beverage crates, choose payment, and record
              sale immediately with zero popups
            </p>
          </div>
        </div>

        {selectedCustomer && (
          <div className="flex items-center gap-3 text-xs bg-slate-950/80 border border-slate-800 px-3 py-1.5 rounded-xl">
            <div className="text-slate-400">
              Credit Ceiling:{" "}
              <strong className="text-white font-mono">
                ETB{" "}
                {parseFloat(
                  selectedCustomer.creditLimit || "25000",
                ).toLocaleString()}
              </strong>
            </div>
            <div className="h-3 w-px bg-slate-800" />
            <div className="text-slate-400">
              Debt:{" "}
              <strong className="text-amber-400 font-mono">
                ETB{" "}
                {parseFloat(
                  selectedCustomer.currentCreditBalance || "0",
                ).toLocaleString()}
              </strong>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. Retailer / Shop Selection */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-emerald-400" />
            <span>1. Select Retailer / Shop</span>
          </label>
          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            disabled={loadingCustomers || customers.length === 0}
            className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm font-bold text-white outline-none focus:border-emerald-500 transition"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.businessName ? `(${c.businessName})` : ""} • 📞{" "}
                {c.phone}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Beverage Crate Picker (Directly from Loaded Truck) */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Wine className="w-3.5 h-3.5 text-cyan-400" />
              <span>2. Tap to Add Crates from Truck Payload</span>
            </span>
            <span className="text-slate-500 font-normal">
              {totalCrates} crates in order ({totalQuantityUnits} bottles)
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {vehicleBalances.map((b) => {
              const unitsPerCrate = b.unitsPerCrate || 24;
              const maxCrates = Math.floor(
                (b.quantityOnHand || 0) / unitsPerCrate,
              );
              const inCart = cart[b.variantId]?.crates || 0;
              const unitPrice =
                catalogPrices[b.variantId] ||
                (b.unitPrice ? parseFloat(b.unitPrice) : 35.0);
              const cratePrice = unitPrice * unitsPerCrate;

              return (
                <div
                  key={b.variantId}
                  className={`p-3.5 rounded-2xl border transition flex flex-col justify-between gap-2.5 ${
                    inCart > 0
                      ? "bg-slate-950 border-emerald-500/50 shadow-md shadow-emerald-950/30"
                      : "bg-slate-950/60 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-white">
                        {b.productName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {b.variantName}
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                      Max: {maxCrates} crt
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between text-xs pt-1 border-t border-slate-800/60">
                    <span className="text-slate-400 font-mono">
                      ETB {cratePrice.toFixed(0)}{" "}
                      <span className="text-[10px]">/crt</span>
                    </span>
                    <strong className="text-emerald-400 font-mono font-bold">
                      {inCart > 0 ? `${inCart} crt selected` : ""}
                    </strong>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleUpdateCrates(b, -1)}
                      disabled={inCart === 0}
                      className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-white flex items-center justify-center font-bold transition cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="text-base font-black font-mono text-white text-center w-8">
                      {inCart}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUpdateCrates(b, 1)}
                      disabled={inCart >= maxCrates}
                      className="w-9 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 text-white flex items-center justify-center font-bold shadow transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Payment & Settlement Selector */}
        <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-amber-400" />
              <span>3. Settlement & Payment Policy</span>
            </label>
            <div className="text-sm font-black font-mono text-emerald-400">
              Total: ETB {netPayable.toFixed(2)}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setSettlementMode("CASH")}
              className={`p-2.5 rounded-xl text-xs font-bold border transition cursor-pointer text-center ${
                settlementMode === "CASH"
                  ? "bg-emerald-600 border-emerald-500 text-white shadow"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              💵 Cash (100%)
            </button>
            <button
              type="button"
              onClick={() => setSettlementMode("TRANSFER")}
              className={`p-2.5 rounded-xl text-xs font-bold border transition cursor-pointer text-center ${
                settlementMode === "TRANSFER"
                  ? "bg-cyan-600 border-cyan-500 text-white shadow"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              📱 Digital Transfer
            </button>
            <button
              type="button"
              onClick={() => setSettlementMode("CREDIT")}
              className={`p-2.5 rounded-xl text-xs font-bold border transition cursor-pointer text-center ${
                settlementMode === "CREDIT"
                  ? "bg-amber-600 border-amber-500 text-white shadow"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              📋 Credit (Debt)
            </button>
            <button
              type="button"
              onClick={() => setSettlementMode("PARTIAL")}
              className={`p-2.5 rounded-xl text-xs font-bold border transition cursor-pointer text-center ${
                settlementMode === "PARTIAL"
                  ? "bg-purple-600 border-purple-500 text-white shadow"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              ⚖️ Split / Partial
            </button>
          </div>

          {settlementMode === "TRANSFER" && (
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">
                Telebirr / CBE Transaction Reference:
              </label>
              <input
                type="text"
                placeholder="e.g. TXN-TB-918237"
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white font-mono outline-none focus:border-cyan-500"
              />
            </div>
          )}

          {settlementMode === "PARTIAL" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">
                  Cash Collected Today (ETB):
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={netPayable}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white font-mono outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">
                  Remaining Charged to Credit (ETB):
                </label>
                <div className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-amber-400 font-mono font-bold">
                  ETB{" "}
                  {Math.max(
                    0,
                    netPayable - (parseFloat(paidAmount) || 0),
                  ).toFixed(2)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4. Bottle Return & Empty Crates Protocol */}
        <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Wine className="w-3.5 h-3.5 text-cyan-400" />
              <span>4. Returnable Glass Bottle (RGB) Swap</span>
            </span>
            <span className="text-slate-500 font-normal">
              {totalRgbCratesDelivered} returnable crates in order
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setBottleReturnMode("FULL_EXCHANGE");
                setReturnedEmptiesCrates(totalRgbCratesDelivered);
              }}
              className={`p-3 rounded-xl border text-xs font-bold text-left transition cursor-pointer space-y-1 ${
                bottleReturnMode === "FULL_EXCHANGE"
                  ? "bg-emerald-600/20 border-emerald-500 text-white"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              <div className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Full Exchange (1-to-1)</span>
              </div>
              <p className="text-[10px] text-slate-400">
                Driver brings back {totalRgbCratesDelivered} empty crates
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setBottleReturnMode("PARTIAL");
                setReturnedEmptiesCrates(
                  Math.floor(totalRgbCratesDelivered / 2),
                );
              }}
              className={`p-3 rounded-xl border text-xs font-bold text-left transition cursor-pointer space-y-1 ${
                bottleReturnMode === "PARTIAL"
                  ? "bg-amber-600/20 border-amber-500 text-white"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              <div className="flex items-center gap-1.5 text-amber-400">
                <Clock className="w-3.5 h-3.5" />
                <span>Partial Exchange</span>
              </div>
              <p className="text-[10px] text-slate-400">
                Shop returns some empties, owes rest
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setBottleReturnMode("BOTTLE_CREDIT");
                setReturnedEmptiesCrates(0);
              }}
              className={`p-3 rounded-xl border text-xs font-bold text-left transition cursor-pointer space-y-1 ${
                bottleReturnMode === "BOTTLE_CREDIT"
                  ? "bg-rose-600/20 border-rose-500 text-white"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              <div className="flex items-center gap-1.5 text-rose-400">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Bottle Credit (0 Empties)</span>
              </div>
              <p className="text-[10px] text-slate-400">
                Shop keeps all bottles as bottle credit debt
              </p>
            </button>
          </div>

          {bottleReturnMode === "PARTIAL" && (
            <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  Empties Returned by Shop (Crates):
                </label>
                <input
                  type="number"
                  min="0"
                  max={totalRgbCratesDelivered}
                  value={returnedEmptiesCrates}
                  onChange={(e) =>
                    setReturnedEmptiesCrates(parseInt(e.target.value) || 0)
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono font-bold text-white outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-rose-400 block mb-1">
                  Customer Bottle Credit Debt Owed:
                </label>
                <div className="bg-slate-900 border border-rose-500/30 rounded-xl px-3 py-2 font-mono font-bold text-rose-400">
                  {Math.max(0, totalRgbCratesDelivered - returnedEmptiesCrates)}{" "}
                  Crates
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 5. Complete Sale Action Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting || cartItemsList.length === 0}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-40 text-white font-black text-sm shadow-xl shadow-emerald-950/50 transition cursor-pointer active:scale-98 flex items-center justify-center gap-2"
          >
            <span>
              {submitting
                ? "Processing Route Sale..."
                : `Confirm Route Sale • ETB ${netPayable.toFixed(2)}`}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
