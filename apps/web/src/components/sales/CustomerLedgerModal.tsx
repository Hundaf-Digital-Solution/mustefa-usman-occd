"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  User,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Truck,
  Store,
  DollarSign,
  Receipt,
  FileText,
  RefreshCw,
} from "lucide-react";
import {
  type CustomerDto,
  type SaleDto,
  type PaymentDto,
} from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";
import { ReceiptModal } from "./ReceiptModal";

interface CustomerLedgerModalProps {
  customer: CustomerDto | null;
  isOpen: boolean;
  onClose: () => void;
  onSettleDebt?: (customer: CustomerDto) => void;
  accessToken: string | null;
}

export function CustomerLedgerModal({
  customer,
  isOpen,
  onClose,
  onSettleDebt,
  accessToken,
}: CustomerLedgerModalProps) {
  const [activeTab, setActiveTab] = useState<"SALES" | "PAYMENTS">("SALES");
  const [sales, setSales] = useState<SaleDto[]>([]);
  const [payments, setPayments] = useState<PaymentDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Receipt modal for inspecting a specific past sale
  const [selectedSale, setSelectedSale] = useState<SaleDto | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  const loadLedgerData = useCallback(async () => {
    if (!customer?.id || !accessToken) return;
    setLoading(true);
    setError(null);

    try {
      const [salesRes, paymentsRes] = await Promise.all([
        fetchApi<
          { items: SaleDto[]; total: number } | SaleDto[] | { data: SaleDto[] }
        >(`/sales?customerId=${customer.id}&limit=50`, {}, accessToken).catch(
          () => [],
        ),
        fetchApi<
          | { items: PaymentDto[]; total: number }
          | PaymentDto[]
          | { data: PaymentDto[] }
        >(
          `/payments?customerId=${customer.id}&limit=50`,
          {},
          accessToken,
        ).catch(() => []),
      ]);

      const salesList = Array.isArray(salesRes)
        ? salesRes
        : "items" in salesRes &&
            Array.isArray((salesRes as { items: SaleDto[] }).items)
          ? (salesRes as { items: SaleDto[] }).items
          : "data" in salesRes &&
              Array.isArray((salesRes as { data: SaleDto[] }).data)
            ? (salesRes as { data: SaleDto[] }).data
            : [];

      const paymentsList = Array.isArray(paymentsRes)
        ? paymentsRes
        : "items" in paymentsRes &&
            Array.isArray((paymentsRes as { items: PaymentDto[] }).items)
          ? (paymentsRes as { items: PaymentDto[] }).items
          : "data" in paymentsRes &&
              Array.isArray((paymentsRes as { data: PaymentDto[] }).data)
            ? (paymentsRes as { data: PaymentDto[] }).data
            : [];

      setSales(salesList);
      setPayments(paymentsList);
    } catch (err: unknown) {
      console.error("Failed to load customer statement:", err);
      setError("Failed to load customer transactions.");
    } finally {
      setLoading(false);
    }
  }, [customer?.id, accessToken]);

  useEffect(() => {
    if (isOpen && customer?.id) {
      loadLedgerData();
    }
  }, [isOpen, customer?.id, loadLedgerData]);

  if (!isOpen || !customer) return null;

  const creditLimit = parseFloat(customer.creditLimit || "0");
  const currentDebt = parseFloat(customer.currentCreditBalance || "0");
  const availableCredit = Math.max(0, creditLimit - currentDebt);
  const isOverLimit = currentDebt > creditLimit && creditLimit > 0;

  const totalPurchases = sales.reduce(
    (sum, s) => sum + parseFloat(s.netAmount || "0"),
    0,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <User className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-white">
                  {customer.name}
                </h2>
                {customer.businessName && (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-medium text-xs">
                    {customer.businessName}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-1">
                <span className="flex items-center gap-1 font-mono">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />{" "}
                  {customer.phone}
                </span>
                {customer.address && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-500" />{" "}
                    {customer.address}
                  </span>
                )}
                {customer.branchName && (
                  <span className="flex items-center gap-1 text-slate-400">
                    <Store className="w-3.5 h-3.5 text-slate-500" />{" "}
                    {customer.branchName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadLedgerData}
              disabled={loading}
              title="Refresh ledger"
              className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Financial Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-950/40 border-b border-slate-800/80">
          <div className="p-3 bg-slate-800/40 border border-slate-800 rounded-2xl">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Credit Limit
            </span>
            <div className="text-sm font-black font-mono text-white mt-0.5">
              ETB {creditLimit.toFixed(2)}
            </div>
          </div>

          <div className="p-3 bg-slate-800/40 border border-slate-800 rounded-2xl">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Current Debt Due
            </span>
            <div
              className={`text-sm font-black font-mono mt-0.5 ${currentDebt > 0 ? "text-amber-400" : "text-emerald-400"}`}
            >
              ETB {currentDebt.toFixed(2)}
            </div>
          </div>

          <div className="p-3 bg-slate-800/40 border border-slate-800 rounded-2xl">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Available Credit
            </span>
            <div className="text-sm font-black font-mono text-emerald-400 mt-0.5">
              ETB {availableCredit.toFixed(2)}
            </div>
          </div>

          <div className="p-3 bg-slate-800/40 border border-slate-800 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Account Health
              </span>
              <div className="text-xs font-bold mt-0.5">
                {currentDebt === 0 ? (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Clear
                  </span>
                ) : isOverLimit ? (
                  <span className="text-rose-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Over Limit
                  </span>
                ) : (
                  <span className="text-cyan-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Active Debt
                  </span>
                )}
              </div>
            </div>

            {currentDebt > 0 && onSettleDebt && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSettleDebt(customer);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow flex items-center gap-1 shrink-0"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Settle</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 px-6 pt-4 border-b border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab("SALES")}
            className={`pb-3 text-xs font-bold transition flex items-center gap-2 border-b-2 ${
              activeTab === "SALES"
                ? "border-emerald-500 text-emerald-400"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Sales & Delivery Invoices ({sales.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("PAYMENTS")}
            className={`pb-3 text-xs font-bold transition flex items-center gap-2 border-b-2 ${
              activeTab === "PAYMENTS"
                ? "border-emerald-500 text-emerald-400"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Debt Settlement Receipts ({payments.length})</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTab === "SALES" && (
            <div>
              {loading && sales.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Loading sales history...
                </div>
              ) : sales.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  No sales recorded for this customer yet. Sales created by
                  route drivers or counter sales will appear here immediately.
                </div>
              ) : (
                <div className="border border-slate-800 rounded-2xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold">
                        <th className="py-3 px-3.5">Sale # / Date</th>
                        <th className="py-3 px-3.5">Channel / Source</th>
                        <th className="py-3 px-3.5 text-right">Total Amount</th>
                        <th className="py-3 px-3.5 text-right">Paid Upfront</th>
                        <th className="py-3 px-3.5 text-right">Balance Due</th>
                        <th className="py-3 px-3.5 text-center">Status</th>
                        <th className="py-3 px-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {sales.map((s) => {
                        const net = parseFloat(s.netAmount || "0");
                        const paid = parseFloat(s.paidAmount || "0");
                        const outstanding = parseFloat(
                          s.outstandingAmount || "0",
                        );

                        return (
                          <tr
                            key={s.id}
                            className="hover:bg-slate-800/30 transition text-slate-200"
                          >
                            <td className="py-3 px-3.5">
                              <div className="font-mono font-bold text-white text-xs">
                                {s.saleNumber}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {new Date(s.createdAt).toLocaleDateString()}{" "}
                                {new Date(s.createdAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </div>
                            </td>

                            <td className="py-3 px-3.5">
                              {s.channel === "VEHICLE" ? (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/20">
                                    <Truck className="w-3 h-3" />
                                    Route Truck (
                                    {s.vehiclePlateNumber ||
                                      s.vehicleCode ||
                                      "Mobile Truck"}
                                    )
                                  </span>
                                  <div className="text-[11px] text-slate-300 font-medium">
                                    <span className="text-slate-500 text-[10px]">
                                      Driver:{" "}
                                    </span>
                                    <strong className="text-white font-semibold">
                                      {s.driverName || "Route Driver"}
                                    </strong>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/20">
                                    <Store className="w-3 h-3" />
                                    Walk-in Counter POS
                                  </span>
                                  <div className="text-[11px] text-slate-300 font-medium">
                                    <span className="text-slate-500 text-[10px]">
                                      Sales Staff:{" "}
                                    </span>
                                    <strong className="text-white font-semibold">
                                      {s.soldByUserName ||
                                        "Counter Sales Staff"}
                                    </strong>
                                  </div>
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3.5 text-right font-mono font-bold text-white">
                              ETB {net.toFixed(2)}
                            </td>

                            <td className="py-3 px-3.5 text-right font-mono text-emerald-400 font-semibold">
                              ETB {paid.toFixed(2)}
                            </td>

                            <td className="py-3 px-3.5 text-right font-mono font-black">
                              <span
                                className={
                                  outstanding > 0
                                    ? "text-amber-400"
                                    : "text-slate-400"
                                }
                              >
                                ETB {outstanding.toFixed(2)}
                              </span>
                            </td>

                            <td className="py-3 px-3.5 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                  s.paymentStatus === "PAID"
                                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                    : s.paymentStatus === "PARTIAL"
                                      ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                                      : "bg-rose-500/10 text-rose-400 border border-rose-500/30"
                                }`}
                              >
                                {s.paymentStatus}
                              </span>
                            </td>

                            <td className="py-3 px-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSale(s);
                                  setIsReceiptOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold transition flex items-center gap-1 ml-auto"
                              >
                                <Receipt className="w-3 h-3 text-emerald-400" />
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
          )}

          {activeTab === "PAYMENTS" && (
            <div>
              {loading && payments.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Loading payments ledger...
                </div>
              ) : payments.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  No debt settlement payments recorded for this customer yet.
                </div>
              ) : (
                <div className="border border-slate-800 rounded-2xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold">
                        <th className="py-3 px-3.5">Receipt #</th>
                        <th className="py-3 px-3.5">Date & Time</th>
                        <th className="py-3 px-3.5">Payment Method</th>
                        <th className="py-3 px-3.5">Reference / Slip</th>
                        <th className="py-3 px-3.5 text-right">
                          Amount Received
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {payments.map((p) => (
                        <tr
                          key={p.id}
                          className="hover:bg-slate-800/30 transition text-slate-200"
                        >
                          <td className="py-3 px-3.5 font-mono font-bold text-white">
                            {p.paymentNumber}
                          </td>
                          <td className="py-3 px-3.5 text-slate-300">
                            {new Date(p.createdAt).toLocaleDateString()}{" "}
                            {new Date(p.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium text-[11px]">
                              {p.paymentMethod}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-slate-400 font-mono">
                            {p.transactionReference || "—"}
                          </td>
                          <td className="py-3 px-3.5 text-right font-mono font-black text-emerald-400 text-xs">
                            ETB {parseFloat(p.amount || "0").toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div>
            Total Lifetime Invoiced:{" "}
            <strong className="font-mono text-white font-bold">
              ETB {totalPurchases.toFixed(2)}
            </strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold transition"
          >
            Close
          </button>
        </div>
      </div>

      {/* Sub-Modal: Printable Receipt */}
      {isReceiptOpen && selectedSale && (
        <ReceiptModal
          sale={selectedSale}
          isOpen={isReceiptOpen}
          onClose={() => {
            setIsReceiptOpen(false);
            setSelectedSale(null);
          }}
        />
      )}
    </div>
  );
}
