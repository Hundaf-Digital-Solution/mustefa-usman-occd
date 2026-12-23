"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Building,
  User,
  Plus,
  Trash2,
  AlertCircle,
  Boxes,
  Receipt,
  CreditCard,
  Search,
  CheckCircle2,
  Clock,
  Percent,
  Wine,
} from "lucide-react";
import { PAYMENT_METHODS, type PaymentMethod } from "@occd/config";
import {
  type CustomerDto,
  type WarehouseBalanceDto,
  type SaleDto,
} from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";
import { CustomerModal } from "./CustomerModal";

interface CounterSaleLineItem {
  variantId: string;
  crates: number;
  looseUnits: number;
  unitPrice: string;
}

interface CounterSaleModalProps {
  branchId: string;
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  onSuccess: (sale: SaleDto) => void;
  accessToken: string | null;
}

export function CounterSaleModal({
  branchId,
  isOpen,
  inline = true,
  onClose,
  onSuccess,
  accessToken,
}: CounterSaleModalProps) {
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [customerSearch, setCustomerSearch] = useState<string>("");
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);

  const [warehouseBalances, setWarehouseBalances] = useState<
    WarehouseBalanceDto[]
  >([]);
  const [loadingInitial, setLoadingInitial] = useState(false);

  const [items, setItems] = useState<CounterSaleLineItem[]>([
    { variantId: "", crates: 1, looseUnits: 0, unitPrice: "" },
  ]);

  const [discountAmount, setDiscountAmount] = useState("0.00");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PAYMENT_METHODS.CASH,
  );
  const [paidAmount, setPaidAmount] = useState("");
  const [settlementMode, setSettlementMode] = useState<
    "FULL_CASH" | "PARTIAL" | "CREDIT"
  >("FULL_CASH");
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");

  // Bottle & Empties Return: FULL_EXCHANGE | PARTIAL | BOTTLE_CREDIT
  const [bottleReturnMode, setBottleReturnMode] = useState<
    "FULL_EXCHANGE" | "PARTIAL" | "BOTTLE_CREDIT"
  >("FULL_EXCHANGE");
  const [returnedEmptiesCrates, setReturnedEmptiesCrates] = useState<number>(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load branch customers and warehouse inventory balances
  useEffect(() => {
    if (!isOpen || !accessToken || !branchId) return;

    const loadData = async () => {
      setLoadingInitial(true);
      setError(null);
      try {
        const [custRes, balRes] = await Promise.all([
          fetchApi<{ data: CustomerDto[] } | CustomerDto[]>(
            `/customers?branchId=${branchId}&limit=100`,
            {},
            accessToken,
          ),
          fetchApi<{ data: WarehouseBalanceDto[] } | WarehouseBalanceDto[]>(
            `/inventory/balances?branchId=${branchId}&limit=100`,
            {},
            accessToken,
          ),
        ]);

        const custList = Array.isArray(custRes)
          ? custRes
          : "items" in custRes &&
              Array.isArray((custRes as { items: CustomerDto[] }).items)
            ? (custRes as { items: CustomerDto[] }).items
            : "data" in custRes &&
                Array.isArray((custRes as { data: CustomerDto[] }).data)
              ? (custRes as { data: CustomerDto[] }).data
              : [];
        const balList = Array.isArray(balRes)
          ? balRes
          : "data" in balRes &&
              Array.isArray((balRes as { data: WarehouseBalanceDto[] }).data)
            ? (balRes as { data: WarehouseBalanceDto[] }).data
            : [];

        setCustomers(custList);
        setWarehouseBalances(balList);
        if (custList.length > 0 && !selectedCustomerId) {
          setSelectedCustomerId(custList[0].id);
        }
        if (balList.length > 0) {
          setItems((prev) => {
            if (prev.length === 1 && !prev[0].variantId) {
              const inStock =
                balList.find((b) => b.quantityOnHand > 0) || balList[0];
              return [
                {
                  variantId: inStock.variantId,
                  crates: 1,
                  looseUnits: 0,
                  unitPrice:
                    (inStock as unknown as { unitPrice?: string }).unitPrice ||
                    "",
                },
              ];
            }
            return prev;
          });
        }
      } catch (err: unknown) {
        console.error("Failed to load POS data:", err);
        setError("Failed to load branch stock and customers.");
      } finally {
        setLoadingInitial(false);
      }
    };

    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, accessToken, branchId]);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  // Variant helper
  const getBalance = (variantId: string) =>
    warehouseBalances.find((b) => b.variantId === variantId);

  // Add line item
  const handleAddItem = () => {
    const available = warehouseBalances.find(
      (b) => !items.some((i) => i.variantId === b.variantId),
    );
    setItems([
      ...items,
      {
        variantId: available ? available.variantId : "",
        crates: 1,
        looseUnits: 0,
        unitPrice: "",
      },
    ]);
  };

  // Remove line item
  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  // Update line item
  const handleUpdateItem = (
    index: number,
    patch: Partial<CounterSaleLineItem>,
  ) => {
    setItems(
      items.map((it, i) => {
        if (i !== index) return it;
        return { ...it, ...patch };
      }),
    );
  };

  // Calculate line item total base units and subtotal
  const computedItems = items.map((item) => {
    const balance = getBalance(item.variantId);
    const unitsPerCrate = balance?.unitsPerCrate || 24;
    const totalUnits =
      (Math.max(0, item.crates) || 0) * unitsPerCrate +
      (Math.max(0, item.looseUnits) || 0);

    const priceNum = item.variantId
      ? parseFloat(item.unitPrice || balance?.unitPrice || "50.00") || 0
      : 0;
    const subtotal = item.variantId ? totalUnits * priceNum : 0;

    const onHand = balance?.quantityOnHand || 0;
    const isExceeded = Boolean(item.variantId && totalUnits > onHand);

    return {
      ...item,
      balance,
      unitsPerCrate,
      totalUnits,
      priceNum,
      subtotal,
      isExceeded,
    };
  });

  const grossTotal = computedItems.reduce(
    (sum, item) => sum + item.subtotal,
    0,
  );
  const discountNum = parseFloat(discountAmount || "0") || 0;
  const netPayable = Math.max(0, grossTotal - discountNum);

  // Auto-sync paid amount according to settlement mode
  useEffect(() => {
    if (settlementMode === "FULL_CASH") {
      setPaidAmount(netPayable.toFixed(2));
      if (paymentMethod === PAYMENT_METHODS.CREDIT) {
        setPaymentMethod(PAYMENT_METHODS.CASH);
      }
    } else if (settlementMode === "CREDIT") {
      setPaidAmount("0.00");
      setPaymentMethod(PAYMENT_METHODS.CREDIT);
    }
  }, [netPayable, settlementMode, paymentMethod]);

  const paidNum = parseFloat(paidAmount || "0") || 0;
  const outstandingNum = Math.max(0, netPayable - paidNum);

  // Returnable Glass Bottle (RGB) Crates Calculation
  const totalRgbCrates = computedItems.reduce((sum, item) => {
    const isRgb =
      item.balance?.packagingType === "RGB" ||
      !item.balance?.packagingType ||
      item.balance?.packagingType?.toLowerCase().includes("bottle") ||
      item.balance?.packagingType?.toLowerCase().includes("glass");
    return isRgb ? sum + (item.crates || 0) : sum;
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
    mode: "FULL_CASH" | "PARTIAL" | "CREDIT",
  ) => {
    setSettlementMode(mode);
    if (mode === "FULL_CASH") {
      setPaidAmount(netPayable.toFixed(2));
      if (paymentMethod === PAYMENT_METHODS.CREDIT) {
        setPaymentMethod(PAYMENT_METHODS.CASH);
      }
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

  const handlePaymentMethodChange = (method: PaymentMethod) => {
    setPaymentMethod(method);
  };

  const handlePaidAmountChange = (val: string) => {
    setPaidAmount(val);
  };

  // Credit calculation
  const customerDebt = parseFloat(
    selectedCustomer?.currentCreditBalance || "0",
  );
  const customerLimit = parseFloat(selectedCustomer?.creditLimit || "0");
  const availableCredit = Math.max(0, customerLimit - customerDebt);
  const isCreditBreached =
    outstandingNum > availableCredit && customerLimit > 0;

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    if (!selectedCustomerId) {
      setError("Please select a customer for this transaction.");
      return;
    }

    if (
      items.length === 0 ||
      items.some((i) => !i.variantId || (i.crates <= 0 && i.looseUnits <= 0))
    ) {
      setError(
        "Please specify at least one valid item with positive quantity.",
      );
      return;
    }

    const hasExceeded = computedItems.some((i) => i.isExceeded);
    if (hasExceeded) {
      setError("One or more items exceed warehouse stock on hand.");
      return;
    }

    if (settlementMode === "PARTIAL") {
      if (paidNum <= 0) {
        setError(
          "For partial settlement, upfront payment must be greater than ETB 0.00. Switch to 100% Credit if no payment is collected now.",
        );
        return;
      }
      if (paidNum >= netPayable) {
        setError(
          `For partial settlement, upfront payment (ETB ${paidNum.toFixed(2)}) must be less than the net payable (ETB ${netPayable.toFixed(2)}). Switch to Full Payment (100%) mode if the order is fully settled.`,
        );
        return;
      }
    }

    if (isCreditBreached) {
      setError(
        `Credit limit exceeded! Customer's remaining credit ceiling is ETB ${availableCredit.toFixed(2)}, but this transaction leaves an outstanding credit balance of ETB ${outstandingNum.toFixed(2)}. Please increase upfront payment to at least ETB ${(netPayable - availableCredit).toFixed(2)}.`,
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
        branchId,
        customerId: selectedCustomerId,
        items: computedItems.map((it) => ({
          variantId: it.variantId,
          quantity: it.totalUnits,
          unitPrice: it.unitPrice.trim()
            ? parseFloat(it.unitPrice).toFixed(2)
            : undefined,
        })),
        discountAmount: discountNum.toFixed(2),
        paidAmount: settlementMode === "CREDIT" ? "0.00" : paidNum.toFixed(2),
        paymentMethod:
          settlementMode === "CREDIT" ? PAYMENT_METHODS.CREDIT : paymentMethod,
        transactionReference: transactionReference.trim() || undefined,
        notes: combinedNotes.trim() || undefined,
      };

      const res = await fetchApi<{ data: SaleDto; message: string } | SaleDto>(
        "/sales/counter",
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
        err instanceof Error ? err.message : "Failed to complete counter sale.";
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

  const content = (
    <div
      className={
        inline
          ? "bg-slate-900 border border-amber-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-6 relative overflow-hidden transition-all duration-300 text-white"
          : "relative w-full max-w-3xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-8 text-white"
      }
    >
      {inline && (
        <div className="absolute top-0 right-0 w-64 h-32 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />
      )}
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
          <Building className="w-4 h-4 text-amber-400" />
          <span>Depot Counter POS • New Cash / Credit Sale</span>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* POS Body Form */}
      <form onSubmit={handleSubmit} className="space-y-6 text-xs">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Customer Selection Card */}
        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <label className="text-slate-300 font-bold flex items-center gap-1.5">
              <User className="w-4 h-4 text-emerald-400" />
              <span>Customer Account</span>
            </label>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setShowNewCustomerModal(true)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 transition shrink-0"
                title="Register new customer for counter sale"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Customer</span>
              </button>
              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter customers..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-lg pl-8 pr-2 py-1 text-[11px] text-white placeholder-slate-500 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <select
              required
              value={selectedCustomerId}
              onChange={(e) => {
                setSelectedCustomerId(e.target.value);
              }}
              className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none transition font-medium"
            >
              <option value="">
                {loadingInitial ? "Loading customers..." : "Select customer..."}
              </option>
              {filteredCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.businessName ? `(${c.businessName})` : ""} -{" "}
                  {c.phone}
                </option>
              ))}
            </select>

            {selectedCustomer && (
              <div className="flex items-center justify-between bg-slate-800/60 px-3.5 py-2.5 rounded-xl border border-slate-700/50 text-xs">
                <div>
                  <div className="text-[10px] text-slate-400 font-medium">
                    Current Debt
                  </div>
                  <div className="font-mono font-bold text-amber-400">
                    ETB {customerDebt.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-medium">
                    Credit Ceiling
                  </div>
                  <div className="font-mono font-bold text-slate-200">
                    ETB {customerLimit.toFixed(2)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 font-medium">
                    Available Credit
                  </div>
                  <div
                    className={`font-mono font-bold ${availableCredit > 0 ? "text-emerald-400" : "text-rose-400"}`}
                  >
                    ETB {availableCredit.toFixed(2)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Itemized Products & Variants */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <Boxes className="w-4 h-4 text-amber-400" />
              <span>Warehouse Stock Items</span>
            </span>
            <button
              type="button"
              onClick={handleAddItem}
              className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Item</span>
            </button>
          </div>

          {/* Quick Add Chips for Cashiers */}
          {warehouseBalances.length > 0 && (
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-400 font-semibold mr-1">
                ⚡ Quick Tap (+1 crate):
              </span>
              {warehouseBalances.slice(0, 8).map((wb) => (
                <button
                  key={wb.variantId}
                  type="button"
                  onClick={() => {
                    const existingIdx = items.findIndex(
                      (i) => i.variantId === wb.variantId,
                    );
                    if (existingIdx >= 0) {
                      handleUpdateItem(existingIdx, {
                        crates: (items[existingIdx].crates || 0) + 1,
                      });
                    } else {
                      const hasEmptyFirstRow =
                        items.length === 1 && !items[0].variantId;
                      if (hasEmptyFirstRow) {
                        handleUpdateItem(0, {
                          variantId: wb.variantId,
                          crates: 1,
                          looseUnits: 0,
                          unitPrice: "",
                        });
                      } else {
                        setItems((prev) => [
                          ...prev,
                          {
                            variantId: wb.variantId,
                            crates: 1,
                            looseUnits: 0,
                            unitPrice: "",
                          },
                        ]);
                      }
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800/90 hover:bg-emerald-600 hover:text-white border border-slate-700/70 text-slate-200 transition transform active:scale-95"
                  title={`Add 1 crate of ${wb.productName} (${wb.variantName})`}
                >
                  <span className="text-emerald-400 font-black">+1cr</span>
                  <span>{wb.productName?.split(" ")[0]}</span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {wb.packagingType === "RGB" ? "🔴 Glass" : "🔵 PET"}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2.5">
            {computedItems.map((item, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-2xl border transition space-y-3 ${
                  item.isExceeded
                    ? "bg-red-500/10 border-red-500/40"
                    : "bg-slate-800/40 border-slate-700/60"
                }`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  {/* Variant Selector */}
                  <div className="sm:col-span-6">
                    <select
                      required
                      value={item.variantId}
                      onChange={(e) =>
                        handleUpdateItem(idx, { variantId: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none transition"
                    >
                      <option value="">Select Beverage Product...</option>
                      {warehouseBalances.map((b) => (
                        <option key={b.variantId} value={b.variantId}>
                          {b.productName} - {b.variantName} (
                          {b.packagingType || "RGB"}) • Stock:{" "}
                          {b.displayQuantity}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Crates */}
                  <div className="sm:col-span-2">
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        placeholder="Crates"
                        value={item.crates}
                        onChange={(e) =>
                          handleUpdateItem(idx, {
                            crates: parseInt(e.target.value) || 0,
                          })
                        }
                        className="w-full bg-slate-800 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white text-right outline-none font-bold"
                      />
                      <span className="text-[10px] text-slate-500 block text-right mt-0.5">
                        Crates ({item.unitsPerCrate} btl)
                      </span>
                    </div>
                  </div>

                  {/* Loose Bottles */}
                  <div className="sm:col-span-2">
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        placeholder="Loose"
                        value={item.looseUnits}
                        onChange={(e) =>
                          handleUpdateItem(idx, {
                            looseUnits: parseInt(e.target.value) || 0,
                          })
                        }
                        className="w-full bg-slate-800 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white text-right outline-none font-bold"
                      />
                      <span className="text-[10px] text-slate-500 block text-right mt-0.5">
                        Loose Units
                      </span>
                    </div>
                  </div>

                  {/* Unit Price & Remove */}
                  <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">Subtotal</div>
                      <div className="font-mono font-bold text-white text-xs">
                        ETB {item.subtotal.toFixed(2)}
                      </div>
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {item.isExceeded && (
                  <div className="text-[11px] text-red-400 flex items-center gap-1 font-bold">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>
                      Exceeds depot balance! Requested {item.totalUnits} units,
                      but only {item.balance?.quantityOnHand || 0} units are on
                      hand.
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Bottle & Empties Return Section (የጠርሙስ ቅበላ) */}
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
                    Empty bottle swap status for this customer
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
                    Empty crates returned right now:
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
                    +{bottleCreditCrates} crates added to Customer Bottle Credit
                  </span>
                </div>
              </div>
            )}

            {bottleReturnMode === "BOTTLE_CREDIT" && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>
                    Drinks taken without empty bottles. Entire order is on{" "}
                    <strong>Bottle Credit</strong>.
                  </span>
                </div>
                <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-rose-500/20">
                  +{totalRgbCrates} Crates Owed
                </span>
              </div>
            )}
          </div>
        )}

        {/* Payment & Settlement Details */}
        <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>Payment & Settlement Breakdown</span>
            </div>
            <span className="text-[11px] text-slate-400">
              Choose settlement policy
            </span>
          </div>

          {/* 3-Way Interactive Settlement Mode Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-slate-900/90 rounded-2xl border border-slate-700/80">
            <button
              type="button"
              onClick={() => handleSelectSettlementMode("FULL_CASH")}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                settlementMode === "FULL_CASH"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-900/40"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Full Payment (100%)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectSettlementMode("PARTIAL")}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                settlementMode === "PARTIAL"
                  ? "bg-amber-600 text-white shadow-md shadow-amber-900/40"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <Percent className="w-3.5 h-3.5" />
              <span>Partial (Split Cash & Credit)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectSettlementMode("CREDIT")}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                settlementMode === "CREDIT"
                  ? "bg-rose-600 text-white shadow-md shadow-rose-900/40"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>100% Credit (On Account)</span>
            </button>
          </div>

          {/* Explanatory Policy Banner */}
          <div className="text-xs p-3 rounded-xl border flex items-center gap-2">
            {settlementMode === "FULL_CASH" && (
              <div className="flex items-center gap-2 text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  <strong>100% Immediate Settlement:</strong> The entire amount
                  of ETB {netPayable.toFixed(2)} is collected upfront at the
                  checkout counter via{" "}
                  <strong className="underline">
                    {paymentMethod === PAYMENT_METHODS.CASH
                      ? "Cash"
                      : paymentMethod === PAYMENT_METHODS.MOBILE_TRANSFER
                        ? "Mobile (Telebirr/CBE)"
                        : "Bank Transfer"}
                  </strong>
                  .
                </span>
              </div>
            )}
            {settlementMode === "PARTIAL" && (
              <div className="flex items-center gap-2 text-amber-400">
                <Percent className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Partial Settlement:</strong> ETB {paidNum.toFixed(2)}{" "}
                  collected upfront via{" "}
                  <strong className="underline">
                    {paymentMethod === PAYMENT_METHODS.CASH
                      ? "Cash"
                      : paymentMethod === PAYMENT_METHODS.MOBILE_TRANSFER
                        ? "Mobile (Telebirr/CBE)"
                        : "Bank Transfer"}
                  </strong>
                  ; the remaining balance of{" "}
                  <strong>ETB {outstandingNum.toFixed(2)}</strong> will be
                  charged to {selectedCustomer?.name || "the retailer"}&apos;s
                  credit account.
                </span>
              </div>
            )}
            {settlementMode === "CREDIT" && (
              <div className="flex items-center gap-2 text-rose-400">
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  <strong>100% On-Account Credit:</strong> No payment collected
                  now (ETB 0.00). The total order of{" "}
                  <strong>ETB {netPayable.toFixed(2)}</strong> will be booked as
                  accounts receivable against{" "}
                  {selectedCustomer?.name || "the customer"}.
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-400 font-medium mb-1">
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
              <label className="block text-slate-400 font-medium mb-1">
                {settlementMode === "PARTIAL"
                  ? "Upfront Payment Method"
                  : settlementMode === "CREDIT"
                    ? "Settlement Mode"
                    : "Payment Method"}
              </label>
              {settlementMode === "CREDIT" ? (
                <div className="w-full bg-slate-900 border border-rose-500/30 rounded-xl px-3 py-2 text-xs text-rose-400 font-bold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Customer Account Credit (On Account)</span>
                </div>
              ) : (
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    handlePaymentMethodChange(e.target.value as PaymentMethod)
                  }
                  className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-medium"
                >
                  <option value={PAYMENT_METHODS.CASH}>Cash</option>
                  <option value={PAYMENT_METHODS.MOBILE_TRANSFER}>
                    Mobile (Telebirr/CBE)
                  </option>
                  <option value={PAYMENT_METHODS.BANK_TRANSFER}>
                    Bank Transfer
                  </option>
                </select>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-400 font-medium">
                  Amount Paid Upfront (ETB)
                </label>
                {settlementMode === "PARTIAL" ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setPaidAmount((netPayable * 0.25).toFixed(2))
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-400 font-bold border border-slate-700 transition"
                      title="25% upfront"
                    >
                      25%
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPaidAmount((netPayable * 0.5).toFixed(2))
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-400 font-bold border border-slate-700 transition"
                      title="50% upfront"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPaidAmount((netPayable * 0.75).toFixed(2))
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-400 font-bold border border-slate-700 transition"
                      title="75% upfront"
                    >
                      75%
                    </button>
                  </div>
                ) : settlementMode === "FULL_CASH" ? (
                  <span className="text-[10px] text-emerald-400 font-bold">
                    100% Full
                  </span>
                ) : (
                  <span className="text-[10px] text-rose-400 font-bold">
                    0.00 (Credit)
                  </span>
                )}
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                max={netPayable}
                value={settlementMode === "CREDIT" ? "0.00" : paidAmount}
                onChange={(e) => handlePaidAmountChange(e.target.value)}
                disabled={settlementMode === "CREDIT"}
                placeholder="0.00"
                className={`w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-mono font-bold ${
                  settlementMode === "CREDIT"
                    ? "opacity-60 cursor-not-allowed bg-slate-900 text-slate-500"
                    : ""
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-slate-400 font-medium mb-1">
                Transaction Ref / Slip #
              </label>
              <input
                type="text"
                placeholder="e.g. CBE-TX-98432 or Telebirr Ref"
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">
                Sale Notes
              </label>
              <input
                type="text"
                placeholder="e.g. Counter pickup of Coca-Cola & Ambo crates"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
            </div>
          </div>

          {/* Financial Summary Calculation Banner */}
          <div className="pt-3 border-t border-slate-700/60 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-slate-400 text-xs">Total Net Payable:</span>
              <span className="font-mono font-black text-white text-base ml-2">
                ETB {netPayable.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div>
                <span className="text-slate-400 text-xs">Settled Now:</span>
                <span className="font-mono font-bold text-emerald-400 text-sm ml-1.5">
                  ETB {paidNum.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 text-xs">
                  Balance Due (Credit):
                </span>
                <span
                  className={`font-mono font-black text-base ml-1.5 ${
                    outstandingNum > 0 ? "text-amber-400" : "text-emerald-400"
                  }`}
                >
                  ETB {outstandingNum.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Customer Credit Impact Detail */}
          {selectedCustomer && outstandingNum > 0 && (
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="text-slate-400">
                Credit Limit:{" "}
                <span className="font-mono text-white font-semibold">
                  ETB {customerLimit.toFixed(2)}
                </span>
              </div>
              <div className="text-slate-400">
                Customer Debt:{" "}
                <span className="font-mono text-amber-400 font-semibold">
                  ETB {customerDebt.toFixed(2)}
                </span>{" "}
                ➔{" "}
                <span className="font-mono text-amber-300 font-bold">
                  ETB {(customerDebt + outstandingNum).toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 mr-1.5">
                  Available After Sale:
                </span>
                <span
                  className={`font-mono font-bold ${
                    availableCredit - outstandingNum >= 0
                      ? "text-emerald-400"
                      : "text-red-400"
                  }`}
                >
                  ETB {(availableCredit - outstandingNum).toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {isCreditBreached && (
            <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Credit Limit Warning: Outstanding debt of ETB{" "}
                {outstandingNum.toFixed(2)} will exceed customer&apos;s
                available credit limit of ETB {availableCredit.toFixed(2)}.
                Please collect at least ETB{" "}
                {(netPayable - availableCredit).toFixed(2)} upfront.
              </span>
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold transition shadow flex items-center gap-2 text-xs"
          >
            <Receipt className="w-4 h-4" />
            <span>
              {submitting ? "Processing POS Sale..." : "Complete Counter Sale"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );

  return (
    <>
      {inline ? (
        content
      ) : (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          {content}
        </div>
      )}
      {showNewCustomerModal && (
        <CustomerModal
          isOpen={showNewCustomerModal}
          inline={false}
          branchId={branchId}
          accessToken={accessToken}
          onClose={() => setShowNewCustomerModal(false)}
          onSuccess={(newCustomer) => {
            setCustomers((prev) => [newCustomer, ...prev]);
            setSelectedCustomerId(newCustomer.id);
            setShowNewCustomerModal(false);
          }}
        />
      )}
    </>
  );
}
