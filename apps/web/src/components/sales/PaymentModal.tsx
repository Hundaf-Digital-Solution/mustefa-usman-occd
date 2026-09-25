"use client";

import React, { useState } from "react";
import {
  X,
  CreditCard,
  AlertCircle,
  Phone,
} from "lucide-react";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@occd/config";
import { type CustomerDto, type PaymentDto } from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";
import { useToast } from "@/lib/toast-context";

interface PaymentModalProps {
  customer: CustomerDto | null;
  saleId?: string | null;
  isOpen: boolean;
  inline?: boolean;
  onClose: () => void;
  onSuccess: (payment: PaymentDto) => void;
  accessToken: string | null;
}

export function PaymentModal({
  customer,
  saleId,
  isOpen,
  inline = true,
  onClose,
  onSuccess,
  accessToken,
}: PaymentModalProps) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PAYMENT_METHODS.CASH);
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !customer) return null;

  const currentDebt = parseFloat(customer.currentCreditBalance || "0");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      const msg = "You must be logged in to record a payment.";
      setError(msg);
      toast.error(msg);
      return;
    }

    const payAmount = parseFloat(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      const msg = "Payment amount must be greater than zero.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        customerId: customer.id,
        saleId: saleId || undefined,
        amount: payAmount.toFixed(2),
        paymentMethod,
        transactionReference: transactionReference.trim() || undefined,
        notes: notes.trim() || undefined,
      };

      const res = await fetchApi<{ data: PaymentDto; message: string } | PaymentDto>(
        "/payments",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        accessToken
      );

      const created = "data" in res && res.data ? res.data : (res as PaymentDto);
      toast.success(`Payment of ETB ${payAmount.toFixed(2)} recorded for ${customer.name}.`);
      onSuccess(created);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record payment.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className={inline ? "bg-slate-900 border border-emerald-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-6 relative overflow-hidden transition-all duration-300 text-white" : "relative w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-8 text-white"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />}
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
          <CreditCard className="w-4 h-4 text-emerald-400" />
          <span>Record Customer Debt Repayment</span>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

        {/* Customer Debt Summary Banner */}
        <div className="p-5 bg-slate-800/40 border-b border-slate-800 space-y-2">
          <div className="flex items-start justify-between">
            <div>
              <div className="font-bold text-white text-sm">{customer.name}</div>
              {customer.businessName && (
                <div className="text-xs text-slate-400">{customer.businessName}</div>
              )}
              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                <Phone className="w-3 h-3" /> {customer.phone}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-400 font-medium">Outstanding Debt</div>
              <div className="text-lg font-black text-amber-400 font-mono">
                ETB {currentDebt.toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-slate-300 font-medium">
                Repayment Amount (ETB) <span className="text-red-400">*</span>
              </label>
              {currentDebt > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(currentDebt.toFixed(2))}
                  className="text-[10px] text-emerald-400 hover:underline font-bold"
                >
                  Pay Full Balance (ETB {currentDebt.toFixed(2)})
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                ETB
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl pl-12 pr-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1.5">
              Payment Method <span className="text-red-400">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: PAYMENT_METHODS.CASH, label: "Cash" },
                { id: PAYMENT_METHODS.MOBILE_TRANSFER, label: "Mobile (Telebirr/CBE)" },
                { id: PAYMENT_METHODS.BANK_TRANSFER, label: "Bank Transfer" },
              ].map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setPaymentMethod(m.id as PaymentMethod)}
                  className={`p-2.5 rounded-xl border text-center font-bold text-xs transition ${
                    paymentMethod === m.id
                      ? "bg-emerald-600/20 border-emerald-500 text-emerald-400"
                      : "bg-slate-800/50 border-slate-700 text-slate-400 hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Transaction Reference / Slip No
            </label>
            <input
              type="text"
              placeholder="e.g. TXN-TB-9823412 or Bank Slip #"
              value={transactionReference}
              onChange={(e) => setTransactionReference(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl px-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Payment Notes</label>
            <textarea
              rows={2}
              placeholder="Optional notes regarding this debt settlement..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-800/80 border border-slate-700/80 focus:border-emerald-500 rounded-xl p-3 text-xs text-white placeholder-slate-500 outline-none transition"
            />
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
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition shadow flex items-center gap-2"
            >
              {submitting ? "Issuing Receipt..." : "Record Payment Receipt"}
            </button>
          </div>
        </form>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      {content}
    </div>
  );
}
