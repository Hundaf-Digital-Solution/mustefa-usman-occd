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
} from "lucide-react";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@occd/config";
import {
  type CustomerDto,
  type WarehouseBalanceDto,
  type SaleDto,
} from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";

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

  const [warehouseBalances, setWarehouseBalances] = useState<WarehouseBalanceDto[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(false);

  const [items, setItems] = useState<CounterSaleLineItem[]>([
    { variantId: "", crates: 1, looseUnits: 0, unitPrice: "" },
  ]);

  const [discountAmount, setDiscountAmount] = useState("0.00");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PAYMENT_METHODS.CASH);
  const [paidAmount, setPaidAmount] = useState("");
  const [userEditedPaid, setUserEditedPaid] = useState(false);
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");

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
            accessToken
          ),
          fetchApi<{ data: WarehouseBalanceDto[] } | WarehouseBalanceDto[]>(
            `/inventory/balances?branchId=${branchId}&limit=100`,
            {},
            accessToken
          ),
        ]);

        const custList = Array.isArray(custRes) ? custRes : "data" in custRes && Array.isArray(custRes.data) ? custRes.data : [];
        const balList = Array.isArray(balRes) ? balRes : "data" in balRes && Array.isArray(balRes.data) ? balRes.data : [];

        setCustomers(custList);
        setWarehouseBalances(balList);
        if (custList.length > 0 && !selectedCustomerId) {
          setSelectedCustomerId(custList[0].id);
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
    const available = warehouseBalances.find((b) => !items.some((i) => i.variantId === b.variantId));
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
  const handleUpdateItem = (index: number, patch: Partial<CounterSaleLineItem>) => {
    setItems(
      items.map((it, i) => {
        if (i !== index) return it;
        return { ...it, ...patch };
      })
    );
  };

  // Calculate line item total base units and subtotal
  const computedItems = items.map((item) => {
    const balance = getBalance(item.variantId);
    const unitsPerCrate = balance?.unitsPerCrate || 24;
    const totalUnits =
      (Math.max(0, item.crates) || 0) * unitsPerCrate + (Math.max(0, item.looseUnits) || 0);

    // If unitPrice not explicitly typed, fallback to 30.00 default estimate for POS preview
    const priceNum = parseFloat(item.unitPrice || "30.00") || 30.0;
    const subtotal = totalUnits * priceNum;

    const onHand = balance?.quantityOnHand || 0;
    const isExceeded = totalUnits > onHand;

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

  const grossTotal = computedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const discountNum = parseFloat(discountAmount || "0") || 0;
  const netPayable = Math.max(0, grossTotal - discountNum);

  // Auto-sync paid amount if user hasn't typed a custom amount
  useEffect(() => {
    if (!userEditedPaid) {
      setPaidAmount(netPayable.toFixed(2));
    }
  }, [netPayable, userEditedPaid]);

  const paidNum = parseFloat(paidAmount || "0") || 0;
  const outstandingNum = Math.max(0, netPayable - paidNum);

  // Credit calculation
  const customerDebt = parseFloat(selectedCustomer?.currentCreditBalance || "0");
  const customerLimit = parseFloat(selectedCustomer?.creditLimit || "0");
  const availableCredit = Math.max(0, customerLimit - customerDebt);
  const isCreditBreached = outstandingNum > availableCredit && customerLimit > 0;

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    if (!selectedCustomerId) {
      setError("Please select a customer for this transaction.");
      return;
    }

    if (items.length === 0 || items.some((i) => !i.variantId || (i.crates <= 0 && i.looseUnits <= 0))) {
      setError("Please specify at least one valid item with positive quantity.");
      return;
    }

    const hasExceeded = computedItems.some((i) => i.isExceeded);
    if (hasExceeded) {
      setError("One or more items exceed warehouse stock on hand.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        branchId,
        customerId: selectedCustomerId,
        items: computedItems.map((it) => ({
          variantId: it.variantId,
          quantity: it.totalUnits,
          unitPrice: it.unitPrice.trim() ? parseFloat(it.unitPrice).toFixed(2) : undefined,
        })),
        discountAmount: discountNum.toFixed(2),
        paidAmount: paidNum.toFixed(2),
        paymentMethod,
        transactionReference: transactionReference.trim() || undefined,
        notes: notes.trim() || undefined,
      };

      const res = await fetchApi<{ data: SaleDto; message: string } | SaleDto>(
        "/sales/counter",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        accessToken
      );

      const created = "data" in res && res.data ? res.data : (res as SaleDto);
      onSuccess(created);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to complete counter sale.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c.businessName && c.businessName.toLowerCase().includes(customerSearch.toLowerCase())) ||
      c.phone.includes(customerSearch)
  );

  if (!isOpen) return null;

  const content = (
    <div className={inline ? "bg-slate-900 border border-amber-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-6 relative overflow-hidden transition-all duration-300 text-white" : "relative w-full max-w-3xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-8 text-white"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />}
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
                    {c.name} {c.businessName ? `(${c.businessName})` : ""} - {c.phone}
                  </option>
                ))}
              </select>

              {selectedCustomer && (
                <div className="flex items-center justify-between bg-slate-800/60 px-3.5 py-2 rounded-xl border border-slate-700/50">
                  <div>
                    <div className="text-[10px] text-slate-400">Current Debt</div>
                    <div className="font-mono font-bold text-amber-400">
                      ETB {customerDebt.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Credit Limit</div>
                    <div className="font-mono font-bold text-slate-200">
                      ETB {customerLimit.toFixed(2)}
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
                        onChange={(e) => handleUpdateItem(idx, { variantId: e.target.value })}
                        className="w-full bg-slate-800 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none transition"
                      >
                        <option value="">Select Beverage Product...</option>
                        {warehouseBalances.map((b) => (
                          <option key={b.variantId} value={b.variantId}>
                            {b.productName} - {b.variantName} ({b.packagingType || "RGB"}) • Stock:{" "}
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
                            handleUpdateItem(idx, { crates: parseInt(e.target.value) || 0 })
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
                            handleUpdateItem(idx, { looseUnits: parseInt(e.target.value) || 0 })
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
                        Exceeds depot balance! Requested {item.totalUnits} units, but only{" "}
                        {item.balance?.quantityOnHand || 0} units are on hand.
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Payment & Settlement Details */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-4">
            <div className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>Payment & Settlement Breakdown</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Discount (ETB)</label>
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
                <label className="block text-slate-400 font-medium mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  <option value={PAYMENT_METHODS.CASH}>Cash</option>
                  <option value={PAYMENT_METHODS.MOBILE_TRANSFER}>Mobile (Telebirr/CBE)</option>
                  <option value={PAYMENT_METHODS.BANK_TRANSFER}>Bank Transfer</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-400 font-medium">Amount Paid (ETB)</label>
                  <button
                    type="button"
                    onClick={() => {
                      setPaidAmount(netPayable.toFixed(2));
                      setUserEditedPaid(false);
                    }}
                    className="text-[10px] text-emerald-400 font-bold hover:underline"
                  >
                    Full Payment
                  </button>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={paidAmount}
                  onChange={(e) => {
                    setPaidAmount(e.target.value);
                    setUserEditedPaid(true);
                  }}
                  className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Transaction Ref / Slip #</label>
                <input
                  type="text"
                  placeholder="Optional reference code"
                  value={transactionReference}
                  onChange={(e) => setTransactionReference(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-medium mb-1">Sale Notes</label>
                <input
                  type="text"
                  placeholder="Optional order notes..."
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

              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-xs">Balance Due (Credit):</span>
                <span
                  className={`font-mono font-black text-base ${
                    outstandingNum > 0 ? "text-amber-400" : "text-emerald-400"
                  }`}
                >
                  ETB {outstandingNum.toFixed(2)}
                </span>
              </div>
            </div>

            {isCreditBreached && (
              <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Credit Limit Warning: Outstanding debt of ETB {outstandingNum.toFixed(2)} will
                  exceed customer&apos;s available credit limit of ETB {availableCredit.toFixed(2)}.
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
              <span>{submitting ? "Processing POS Sale..." : "Complete Counter Sale"}</span>
            </button>
          </div>
        </form>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      {content}
    </div>
  );
}
