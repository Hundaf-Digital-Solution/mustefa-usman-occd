"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Truck,
  User,
  Plus,
  Minus,
  AlertCircle,
  CreditCard,
  CheckCircle2,
  Percent,
  Clock,
  Search,
  Receipt,
  Wine,
} from "lucide-react";
import { PAYMENT_METHODS, type PaymentMethod } from "@occd/config";
import {
  type CustomerDto,
  type VehicleBalanceDto,
  type SaleDto,
} from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";
import { CustomerModal } from "./CustomerModal";

interface DriverSaleModalProps {
  vehicleBalances: VehicleBalanceDto[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (sale: SaleDto) => void;
  accessToken: string | null;
  branchId?: string | null;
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

export function DriverSaleModal({
  vehicleBalances,
  isOpen,
  onClose,
  onSuccess,
  accessToken,
  branchId,
}: DriverSaleModalProps) {
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [catalogPrices, setCatalogPrices] = useState<Record<string, number>>(
    {},
  );
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);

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
  const [discountAmount, setDiscountAmount] = useState("0.00");
  const [notes, setNotes] = useState("");

  // Bottle & Empties Return: FULL_EXCHANGE | PARTIAL | BOTTLE_CREDIT
  const [bottleReturnMode, setBottleReturnMode] = useState<
    "FULL_EXCHANGE" | "PARTIAL" | "BOTTLE_CREDIT"
  >("FULL_EXCHANGE");
  const [returnedEmptiesCrates, setReturnedEmptiesCrates] = useState<number>(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load customers & product catalog baseline prices for the route branch
  useEffect(() => {
    if (!isOpen || !accessToken) return;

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
            if (Array.isArray(p.variants)) {
              p.variants.forEach((v) => {
                if (v.id && v.unitPrice) {
                  priceMap[v.id] = parseFloat(v.unitPrice) || 0;
                }
              });
            }
          });
          setCatalogPrices(priceMap);
        }
      } catch (err: unknown) {
        console.error("Failed to load POS data for route:", err);
      } finally {
        setLoadingCustomers(false);
      }
    };

    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, accessToken, branchId]);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  // Cart helpers
  const handleUpdateItem = (
    balance: VehicleBalanceDto,
    cratesDelta: number,
    looseDelta: number,
  ) => {
    const effectivePrice = balance.unitPrice
      ? parseFloat(balance.unitPrice)
      : catalogPrices[balance.variantId] || 50.0;

    const existing = cart[balance.variantId] || {
      variantId: balance.variantId,
      productName: balance.productName,
      variantName: balance.variantName,
      packagingType: balance.packagingType || "RGB",
      unitsPerCrate: balance.unitsPerCrate || 24,
      maxUnits: balance.quantityOnHand,
      crates: 0,
      looseUnits: 0,
      unitPrice: effectivePrice,
    };
    existing.unitPrice = effectivePrice;

    const newCrates = Math.max(0, existing.crates + cratesDelta);
    const newLoose = Math.max(0, existing.looseUnits + looseDelta);
    const totalUnits = newCrates * existing.unitsPerCrate + newLoose;

    if (totalUnits > existing.maxUnits) {
      setError(
        `Cannot exceed available truck stock (${existing.maxUnits} units on hand).`,
      );
      return;
    }

    setError(null);
    if (totalUnits === 0) {
      const nextCart = { ...cart };
      delete nextCart[balance.variantId];
      setCart(nextCart);
    } else {
      setCart({
        ...cart,
        [balance.variantId]: {
          ...existing,
          crates: newCrates,
          looseUnits: newLoose,
        },
      });
    }
  };

  const cartList = Object.values(cart);
  const grossTotal = cartList.reduce((sum, it) => {
    const units = it.crates * it.unitsPerCrate + it.looseUnits;
    return sum + units * it.unitPrice;
  }, 0);

  const discountNum = parseFloat(discountAmount || "0") || 0;
  const netPayable = Math.max(0, grossTotal - discountNum);

  // Auto-sync paid amount according to settlement mode
  useEffect(() => {
    if (settlementMode === "CASH") {
      setPaidAmount(netPayable.toFixed(2));
      if (paymentMethod !== PAYMENT_METHODS.CASH) {
        setPaymentMethod(PAYMENT_METHODS.CASH);
      }
    } else if (settlementMode === "TRANSFER") {
      setPaidAmount(netPayable.toFixed(2));
      if (
        paymentMethod !== PAYMENT_METHODS.MOBILE_TRANSFER &&
        paymentMethod !== PAYMENT_METHODS.BANK_TRANSFER
      ) {
        setPaymentMethod(PAYMENT_METHODS.MOBILE_TRANSFER);
      }
    } else if (settlementMode === "CREDIT") {
      setPaidAmount("0.00");
      setPaymentMethod(PAYMENT_METHODS.CREDIT);
    } else if (settlementMode === "PARTIAL") {
      if (paymentMethod === PAYMENT_METHODS.CREDIT) {
        setPaymentMethod(PAYMENT_METHODS.CASH);
      }
    }
  }, [netPayable, settlementMode, paymentMethod]);

  const paidNum = parseFloat(paidAmount || "0") || 0;
  const outstandingNum = Math.max(0, netPayable - paidNum);

  // Returnable Glass Bottle (RGB) Crates Calculation
  const totalRgbCrates = cartList.reduce((sum, it) => {
    const isRgb =
      it.packagingType === "RGB" ||
      !it.packagingType ||
      it.packagingType?.toLowerCase().includes("bottle") ||
      it.packagingType?.toLowerCase().includes("glass");
    return isRgb ? sum + (it.crates || 0) : sum;
  }, 0);

  const effectiveReturnedCrates =
    bottleReturnMode === "FULL_EXCHANGE"
      ? totalRgbCrates
      : bottleReturnMode === "BOTTLE_CREDIT"
        ? 0
        : Math.min(totalRgbCrates, Math.max(0, returnedEmptiesCrates));

  const bottleCreditCrates = Math.max(
    0,
    totalRgbCrates - effectiveReturnedCrates,
  );

  const handleSelectSettlementMode = (
    mode: "CASH" | "TRANSFER" | "CREDIT" | "PARTIAL",
  ) => {
    setSettlementMode(mode);
    setError(null);
    if (mode === "CASH") {
      setPaidAmount(netPayable.toFixed(2));
      setPaymentMethod(PAYMENT_METHODS.CASH);
    } else if (mode === "TRANSFER") {
      setPaidAmount(netPayable.toFixed(2));
      setPaymentMethod(PAYMENT_METHODS.MOBILE_TRANSFER);
    } else if (mode === "CREDIT") {
      setPaidAmount("0.00");
      setPaymentMethod(PAYMENT_METHODS.CREDIT);
    } else if (mode === "PARTIAL") {
      if (paymentMethod === PAYMENT_METHODS.CREDIT) {
        setPaymentMethod(PAYMENT_METHODS.CASH);
      }
      if (
        !paidAmount ||
        parseFloat(paidAmount) >= netPayable ||
        parseFloat(paidAmount) <= 0
      ) {
        setPaidAmount((netPayable / 2).toFixed(2));
      }
    }
  };

  // Customer credit validation
  const customerDebt = parseFloat(
    selectedCustomer?.currentCreditBalance || "0",
  );
  const customerLimit = parseFloat(selectedCustomer?.creditLimit || "0");
  const availableCredit = Math.max(0, customerLimit - customerDebt);
  const isCreditBreached =
    outstandingNum > availableCredit && customerLimit > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    if (!selectedCustomerId) {
      setError("Please select a customer for this delivery.");
      return;
    }

    if (cartList.length === 0) {
      setError("Please add at least one product from your loaded truck.");
      return;
    }

    if (settlementMode === "PARTIAL") {
      if (paidNum <= 0) {
        setError(
          "For partial settlement, upfront payment must be greater than ETB 0.00. Switch to Credit mode if no cash is collected.",
        );
        return;
      }
      if (paidNum >= netPayable) {
        setError(
          `For partial settlement, upfront payment (ETB ${paidNum.toFixed(2)}) must be less than net payable (ETB ${netPayable.toFixed(2)}). Select Cash or Transfer for full settlement.`,
        );
        return;
      }
    }

    if (isCreditBreached) {
      setError(
        `Credit limit exceeded! Customer's remaining credit line is ETB ${availableCredit.toFixed(2)}, but this sale leaves an outstanding balance of ETB ${outstandingNum.toFixed(2)}. Please collect at least ETB ${(netPayable - availableCredit).toFixed(2)} upfront.`,
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    const bottleTag =
      totalRgbCrates > 0
        ? `[BOTTLE: ${bottleReturnMode} | Returned: ${effectiveReturnedCrates} crt | Bottle Credit: ${bottleCreditCrates} crt]`
        : "";
    const combinedNotes = [bottleTag, notes.trim()].filter(Boolean).join(" • ");

    try {
      const payload = {
        customerId: selectedCustomerId,
        items: cartList.map((it) => ({
          variantId: it.variantId,
          quantity: it.crates * it.unitsPerCrate + it.looseUnits,
        })),
        discountAmount: discountNum.toFixed(2),
        paidAmount: settlementMode === "CREDIT" ? "0.00" : paidNum.toFixed(2),
        paymentMethod:
          settlementMode === "CREDIT" ? PAYMENT_METHODS.CREDIT : paymentMethod,
        transactionReference: transactionReference.trim() || undefined,
        notes: combinedNotes.trim() || undefined,
      };

      const res = await fetchApi<{ data: SaleDto; message: string } | SaleDto>(
        "/sales/route",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      const created = "data" in res && res.data ? res.data : (res as SaleDto);
      onSuccess(created);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to process route sale.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c.businessName &&
        c.businessName.toLowerCase().includes(customerSearch.toLowerCase())) ||
      c.phone.includes(customerSearch),
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-4 text-white flex flex-col max-h-[92vh]">
        {/* Touch Header */}
        <div className="p-4 sm:p-5 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center text-white font-bold">
              <Truck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white">
                Route Sales Terminal
              </div>
              <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
                Touch-First Delivery Sale
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs"
        >
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-2xl text-red-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Customer Selector */}
          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-slate-200 font-bold flex items-center gap-1.5 text-xs">
                <User className="w-4 h-4 text-emerald-400" />
                <span>Select Route Customer</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewCustomerModal(true)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 transition"
                  title="Register new customer on route"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Customer</span>
                </button>
                <div className="relative w-44">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filter shop or name..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-lg pl-8 pr-2 py-1 text-[11px] text-white outline-none"
                  />
                </div>
              </div>
            </div>

            <select
              required
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-xs text-white outline-none font-medium"
            >
              <option value="">
                {loadingCustomers
                  ? "Loading customers..."
                  : "Select customer..."}
              </option>
              {filteredCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.businessName ? `(${c.businessName})` : ""} • Debt:
                  ETB {parseFloat(c.currentCreditBalance || "0").toFixed(0)} /
                  Limit: ETB {parseFloat(c.creditLimit || "0").toFixed(0)}
                </option>
              ))}
            </select>

            {selectedCustomer && (
              <div className="flex items-center justify-between text-[11px] bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/40">
                <span className="text-slate-400">
                  Shop:{" "}
                  <strong className="text-white">
                    {selectedCustomer.businessName || "Retail"}
                  </strong>
                </span>
                <span className="text-slate-400">
                  Available Credit:{" "}
                  <strong className="text-emerald-400 font-mono">
                    ETB {availableCredit.toFixed(2)}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* 2. Touch Product Picker from Truck Stock */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200 flex items-center gap-1.5 text-xs">
                <Wine className="w-4 h-4 text-emerald-400" />
                <span>Loaded Truck Products ({vehicleBalances.length})</span>
              </span>
              <span className="text-[10px] text-slate-400">
                Tap buttons to adjust crates
              </span>
            </div>

            {vehicleBalances.length === 0 ? (
              <div className="p-6 bg-slate-800/30 border border-slate-700/40 rounded-2xl text-center text-slate-400">
                No stock loaded on truck.
              </div>
            ) : (
              <div className="space-y-2.5">
                {vehicleBalances.map((b) => {
                  const cartItem = cart[b.variantId];
                  const inCartCrates = cartItem?.crates || 0;
                  const inCartLoose = cartItem?.looseUnits || 0;
                  const effectivePrice = b.unitPrice
                    ? parseFloat(b.unitPrice)
                    : catalogPrices[b.variantId] || 50.0;
                  const unitsPerCrate = b.unitsPerCrate || 24;
                  const cratePrice = effectivePrice * unitsPerCrate;
                  const itemTotalUnits =
                    inCartCrates * unitsPerCrate + inCartLoose;
                  const itemSubtotal = itemTotalUnits * effectivePrice;

                  return (
                    <div
                      key={b.variantId}
                      className={`p-3.5 rounded-2xl border transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                        inCartCrates > 0 || inCartLoose > 0
                          ? "bg-emerald-950/20 border-emerald-500/50"
                          : "bg-slate-800/40 border-slate-700/60"
                      }`}
                    >
                      <div>
                        <div className="font-bold text-white text-xs">
                          {b.productName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {b.variantName} • {b.packagingType || "RGB"} (
                          {unitsPerCrate} btl/crate)
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px]">
                          <span className="text-slate-400">
                            Truck Stock:{" "}
                            <strong className="text-emerald-400 font-mono">
                              {b.displayQuantity}
                            </strong>
                          </span>
                          <span className="text-slate-600">•</span>
                          <span className="text-cyan-300 font-mono font-bold">
                            ETB {effectivePrice.toFixed(2)}/unit (ETB{" "}
                            {cratePrice.toFixed(2)}/crt)
                          </span>
                        </div>
                        {(inCartCrates > 0 || inCartLoose > 0) && (
                          <div className="text-[11px] text-amber-300 font-mono font-bold mt-1">
                            Selected: {inCartCrates} crt{" "}
                            {inCartLoose > 0 ? `+ ${inCartLoose} loose ` : ""}(
                            {itemTotalUnits} units) = ETB{" "}
                            {itemSubtotal.toFixed(2)}
                          </div>
                        )}
                      </div>

                      {/* Touch Controls */}
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <div className="flex items-center bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleUpdateItem(b, -1, 0)}
                            disabled={inCartCrates <= 0}
                            className="w-8 h-8 flex items-center justify-center text-slate-300 hover:bg-slate-700 disabled:opacity-30 active:bg-slate-600 transition"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <div className="px-3 text-center font-mono font-bold text-white text-xs min-w-12">
                            {inCartCrates} Crt
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUpdateItem(b, 1, 0)}
                            className="w-8 h-8 flex items-center justify-center text-emerald-400 hover:bg-slate-700 active:bg-slate-600 transition"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Quick Add Buttons */}
                        <div className="hidden sm:flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleUpdateItem(b, 5, 0)}
                            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 border border-slate-700"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateItem(b, 10, 0)}
                            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 border border-slate-700"
                          >
                            +10
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2.5 Bottle & Empties Return Section (የጠርሙስ ቅበላ) */}
          {totalRgbCrates > 0 && (
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold">
                    <Wine className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <span>Bottle & Crate Return</span>
                      <span className="text-[10px] text-cyan-400 font-mono font-normal">
                        ({totalRgbCrates} Crates Glass Bottles)
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Empty bottle swap status for this customer stop
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <span className="text-[10px] text-slate-400 block">
                    Empties Expected:
                  </span>
                  <span className="text-xs font-bold text-cyan-300">
                    {totalRgbCrates} Crates
                  </span>
                </div>
              </div>

              {/* 3-Way Bottle Return Mode Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-slate-900/90 rounded-2xl border border-slate-700/80">
                <button
                  type="button"
                  onClick={() => {
                    setBottleReturnMode("FULL_EXCHANGE");
                    setReturnedEmptiesCrates(totalRgbCrates);
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    bottleReturnMode === "FULL_EXCHANGE"
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-950/40"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Full Exchange (1-to-1)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBottleReturnMode("PARTIAL");
                    if (
                      returnedEmptiesCrates === 0 ||
                      returnedEmptiesCrates >= totalRgbCrates
                    ) {
                      setReturnedEmptiesCrates(Math.floor(totalRgbCrates / 2));
                    }
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    bottleReturnMode === "PARTIAL"
                      ? "bg-amber-600 text-white shadow-md shadow-amber-950/40"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                  }`}
                >
                  <Percent className="w-3.5 h-3.5" />
                  <span>Partial Exchange</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBottleReturnMode("BOTTLE_CREDIT");
                    setReturnedEmptiesCrates(0);
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    bottleReturnMode === "BOTTLE_CREDIT"
                      ? "bg-rose-600 text-white shadow-md shadow-rose-950/40"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Bottle Credit (No Empties)</span>
                </button>
              </div>

              {/* Dynamic Status / Input */}
              {bottleReturnMode === "FULL_EXCHANGE" && (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      Customer swapped all{" "}
                      <strong>{totalRgbCrates} empty crates</strong>. 0 bottle
                      debt.
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-emerald-500/20">
                    100% Swapped
                  </span>
                </div>
              )}

              {bottleReturnMode === "PARTIAL" && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-2">
                  <div className="flex items-center justify-between gap-4">
                    <label className="text-xs text-amber-300 font-medium">
                      Empty crates collected on route:
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max={totalRgbCrates}
                        value={returnedEmptiesCrates}
                        onChange={(e) =>
                          setReturnedEmptiesCrates(
                            Math.max(
                              0,
                              Math.min(
                                totalRgbCrates,
                                parseInt(e.target.value) || 0,
                              ),
                            ),
                          )
                        }
                        className="w-20 bg-slate-900 border border-amber-500/50 focus:border-amber-400 rounded-lg px-2.5 py-1 text-right text-xs font-mono font-bold text-white outline-none"
                      />
                      <span className="text-xs text-slate-400">
                        / {totalRgbCrates} Crt
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] text-amber-400/90 flex items-center justify-between border-t border-amber-500/20 pt-1.5">
                    <span>Owed by customer:</span>
                    <span className="font-mono font-bold text-rose-400">
                      +{bottleCreditCrates} crates added to Customer Bottle
                      Credit
                    </span>
                  </div>
                </div>
              )}

              {bottleReturnMode === "BOTTLE_CREDIT" && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>
                      Drinks delivered without empty bottles. Entire delivery is
                      on <strong>Bottle Credit</strong>.
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-rose-500/20">
                    +{totalRgbCrates} Crates Owed
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 3. Payment & Settlement Breakdown */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                <span>Payment & Settlement</span>
              </span>
              <div className="text-right">
                <span className="text-[10px] text-slate-400">
                  Total Payable:
                </span>
                <span className="font-mono font-black text-emerald-400 text-sm ml-2">
                  ETB {netPayable.toFixed(2)}
                </span>
              </div>
            </div>

            {/* 4 Settlement Options: Cash, Transfer (Telebirr/CBE), Credit, Partial */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => handleSelectSettlementMode("CASH")}
                className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1 ${
                  settlementMode === "CASH"
                    ? "bg-emerald-600/25 border-emerald-500 text-emerald-400 shadow-md shadow-emerald-950/40"
                    : "bg-slate-800/60 border-slate-700/70 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Cash</span>
                </div>
                <span className="text-[10px] opacity-75 font-medium">
                  100% Paid
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectSettlementMode("TRANSFER")}
                className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1 ${
                  settlementMode === "TRANSFER"
                    ? "bg-cyan-600/25 border-cyan-500 text-cyan-300 shadow-md shadow-cyan-950/40"
                    : "bg-slate-800/60 border-slate-700/70 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Transfer</span>
                </div>
                <span className="text-[10px] opacity-75 font-medium">
                  Telebirr / CBE
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectSettlementMode("CREDIT")}
                className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1 ${
                  settlementMode === "CREDIT"
                    ? "bg-rose-600/25 border-rose-500 text-rose-300 shadow-md shadow-rose-950/40"
                    : "bg-slate-800/60 border-slate-700/70 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Credit</span>
                </div>
                <span className="text-[10px] opacity-75 font-medium">
                  100% On-Account
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectSettlementMode("PARTIAL")}
                className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1 ${
                  settlementMode === "PARTIAL"
                    ? "bg-amber-600/25 border-amber-500 text-amber-300 shadow-md shadow-amber-950/40"
                    : "bg-slate-800/60 border-slate-700/70 text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Percent className="w-3.5 h-3.5" />
                  <span>Partial</span>
                </div>
                <span className="text-[10px] opacity-75 font-medium">
                  Split Payment
                </span>
              </button>
            </div>

            {/* Informational Policy Banner */}
            <div className="text-[11px] p-2.5 rounded-xl border flex items-center gap-2 bg-slate-900/60 border-slate-700/60">
              {settlementMode === "CASH" && (
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Cash Settlement:</strong> Driver collects full
                    payment of <strong>ETB {netPayable.toFixed(2)}</strong> in
                    physical cash upon delivery.
                  </span>
                </div>
              )}
              {settlementMode === "TRANSFER" && (
                <div className="flex items-center gap-2 text-cyan-300">
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Digital Transfer:</strong> Customer transfers full
                    payment of <strong>ETB {netPayable.toFixed(2)}</strong> via
                    Telebirr or CBE bank transfer.
                  </span>
                </div>
              )}
              {settlementMode === "CREDIT" && (
                <div className="flex items-center gap-2 text-rose-300">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>100% On-Account Credit:</strong> No payment
                    collected now (ETB 0.00). Entire order of{" "}
                    <strong>ETB {netPayable.toFixed(2)}</strong> charged to{" "}
                    {selectedCustomer?.name || "customer"}&apos;s credit
                    account.
                  </span>
                </div>
              )}
              {settlementMode === "PARTIAL" && (
                <div className="flex items-center gap-2 text-amber-300">
                  <Percent className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Partial Settlement:</strong> ETB{" "}
                    {paidNum.toFixed(2)} paid upfront; balance of{" "}
                    <strong>ETB {outstandingNum.toFixed(2)}</strong> charged to{" "}
                    {selectedCustomer?.name || "customer"}&apos;s credit
                    account.
                  </span>
                </div>
              )}
            </div>

            {/* Transfer Details (When Transfer is selected) */}
            {settlementMode === "TRANSFER" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900/40 p-3 rounded-xl border border-slate-700/50">
                <div>
                  <label className="block text-[11px] text-slate-300 font-medium mb-1">
                    Transfer Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full bg-slate-800 border border-slate-700 focus:border-cyan-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-medium"
                  >
                    <option value={PAYMENT_METHODS.MOBILE_TRANSFER}>
                      Telebirr (Mobile Transfer)
                    </option>
                    <option value={PAYMENT_METHODS.BANK_TRANSFER}>
                      Bank Transfer (CBE / Other)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-300 font-medium mb-1">
                    Txn Reference / Confirmation #
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Telebirr Txn ID or CBE Ref #"
                    value={transactionReference}
                    onChange={(e) => setTransactionReference(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 focus:border-cyan-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              </div>
            )}

            {/* Partial Settlement Upfront Details */}
            {settlementMode === "PARTIAL" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900/40 p-3 rounded-xl border border-slate-700/50">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-slate-300 font-medium">
                      Upfront Payment (ETB)
                    </label>
                    <div className="flex items-center gap-1">
                      {[0.25, 0.5, 0.75].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() =>
                            setPaidAmount((netPayable * pct).toFixed(2))
                          }
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-400 font-bold border border-slate-700 transition"
                        >
                          {pct * 100}%
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={netPayable}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-300 font-medium mb-1">
                    Upfront Paid Via
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full bg-slate-800 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-medium"
                  >
                    <option value={PAYMENT_METHODS.CASH}>Cash</option>
                    <option value={PAYMENT_METHODS.MOBILE_TRANSFER}>
                      Telebirr (Mobile Transfer)
                    </option>
                    <option value={PAYMENT_METHODS.BANK_TRANSFER}>
                      Bank Transfer (CBE / Other)
                    </option>
                  </select>
                </div>
                {paymentMethod !== PAYMENT_METHODS.CASH && (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-300 font-medium mb-1">
                      Txn Reference / Confirmation # (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Telebirr Txn ID or CBE Ref #"
                      value={transactionReference}
                      onChange={(e) => setTransactionReference(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Financial Summary Calculation Banner */}
            <div className="pt-2 border-t border-slate-700/60 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] text-slate-400">
                  Total Net Payable:
                </span>
                <span className="font-mono font-black text-white text-xs ml-1.5">
                  ETB {netPayable.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <span className="text-[11px] text-slate-400">Paid Now:</span>
                  <span className="font-mono font-bold text-emerald-400 text-xs ml-1.5">
                    ETB{" "}
                    {settlementMode === "CREDIT" ? "0.00" : paidNum.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">
                    Balance Due (Credit):
                  </span>
                  <span
                    className={`font-mono font-black text-xs ml-1.5 ${
                      outstandingNum > 0 ? "text-amber-400" : "text-emerald-400"
                    }`}
                  >
                    ETB {outstandingNum.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Customer Credit Status Breakdown when there is credit/outstanding */}
            {selectedCustomer &&
              (settlementMode === "CREDIT" || outstandingNum > 0) && (
                <div className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800 space-y-1 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-400">
                      Credit Limit:{" "}
                      <strong className="font-mono text-white">
                        {customerLimit > 0
                          ? `ETB ${customerLimit.toFixed(2)}`
                          : "No limit / Prepaid"}
                      </strong>
                    </span>
                    <span className="text-slate-400">
                      Available:{" "}
                      <strong className="font-mono text-emerald-400">
                        ETB {availableCredit.toFixed(2)}
                      </strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400 pt-0.5">
                    <span>
                      Current Debt:{" "}
                      <strong className="font-mono text-amber-400">
                        ETB {customerDebt.toFixed(2)}
                      </strong>
                    </span>
                    <span>
                      New Debt:{" "}
                      <strong className="font-mono text-amber-300">
                        ETB {(customerDebt + outstandingNum).toFixed(2)}
                      </strong>
                    </span>
                  </div>
                </div>
              )}

            {/* Discount & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-slate-400 font-medium mb-1">
                  Discount (ETB)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 font-medium mb-1">
                  Delivery Notes
                </label>
                <input
                  type="text"
                  placeholder="Optional notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>
            </div>

            {isCreditBreached && (
              <div className="p-2.5 bg-red-500/15 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-1.5 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Credit limit exceeded! Customer&apos;s remaining credit
                  ceiling is ETB {availableCredit.toFixed(2)}. Please collect at
                  least ETB {(netPayable - availableCredit).toFixed(2)} upfront.
                </span>
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || cartList.length === 0}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold transition shadow flex items-center gap-2 text-xs"
            >
              <Receipt className="w-4 h-4" />
              <span>
                {submitting
                  ? "Processing Delivery Sale..."
                  : "Confirm & Print Receipt"}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Quick Customer Onboarding Modal */}
      {showNewCustomerModal && (
        <CustomerModal
          isOpen={showNewCustomerModal}
          inline={false}
          branchId={branchId || undefined}
          accessToken={accessToken}
          onClose={() => setShowNewCustomerModal(false)}
          onSuccess={(newCustomer) => {
            setCustomers((prev) => [newCustomer, ...prev]);
            setSelectedCustomerId(newCustomer.id);
            setShowNewCustomerModal(false);
          }}
        />
      )}
    </div>
  );
}
