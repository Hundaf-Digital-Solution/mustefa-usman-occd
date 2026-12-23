import React, { useState, useEffect } from "react";
import {
  Receipt,
  Printer,
  X,
  CheckCircle2,
  Truck,
  Store,
  User,
  Wine,
  Boxes,
  CreditCard,
  ShieldCheck,
  Calendar,
  Phone,
  MapPin,
} from "lucide-react";
import { type SaleDto, type CustomerDto } from "@occd/contracts";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

interface TransactionDetailViewProps {
  sale: SaleDto;
  onClose?: () => void;
  onVerify?: (sale: SaleDto) => void;
  isVerified?: boolean;
  verifiedAt?: string;
  verifiedBy?: string;
}

export function TransactionDetailView({
  sale,
  onClose,
  onVerify,
  isVerified = false,
  verifiedAt,
  verifiedBy,
}: TransactionDetailViewProps) {
  const { accessToken } = useAuth();
  const [customer, setCustomer] = useState<CustomerDto | null>(null);

  useEffect(() => {
    if (!sale.customerId || !accessToken) return;
    fetchApi<CustomerDto | { data: CustomerDto }>(
      `/customers/${sale.customerId}`,
      {},
      accessToken,
    )
      .then((res) => {
        const data =
          "data" in res && res.data ? res.data : (res as CustomerDto);
        setCustomer(data);
      })
      .catch(() => {});
  }, [sale.customerId, accessToken]);
  const isDriver = sale.channel === "VEHICLE";
  const items = sale.items || [];

  const totalCrates = items.reduce((acc, it) => {
    const upc = it.unitsPerCrate || 24;
    return acc + Math.floor(it.quantity / upc);
  }, 0);

  const totalUnits = items.reduce((acc, it) => acc + it.quantity, 0);

  const grossAmount = parseFloat(sale.totalAmount || "0");
  const discountAmount = parseFloat(sale.discountAmount || "0");
  const netAmount = parseFloat(sale.netAmount || sale.totalAmount || "0");
  const paidAmount = parseFloat(sale.paidAmount || "0");
  const unpaidDebt = parseFloat(sale.outstandingAmount || "0");

  const formattedDate = sale.createdAt
    ? new Date(sale.createdAt).toLocaleDateString("en-US", {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Today";

  const formattedTime = sale.createdAt
    ? new Date(sale.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 text-white animate-fadeIn">
      {/* 1. HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className={`p-3.5 rounded-2xl ${
              isDriver
                ? "bg-indigo-600/20 text-indigo-400 border border-indigo-500/30"
                : "bg-amber-600/20 text-amber-400 border border-amber-500/30"
            }`}
          >
            <Receipt className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-slate-400">
                Invoice #{sale.saleNumber}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  sale.paymentStatus === "PAID"
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                }`}
              >
                {sale.paymentStatus}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-0.5">
              Official Beverage Sales Audit Record
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono mt-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {formattedDate} {formattedTime && `at ${formattedTime}`}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 self-end sm:self-center">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Invoice</span>
          </button>

          {onVerify && !isVerified && (
            <button
              type="button"
              onClick={() => onVerify(sale)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-lg shadow-emerald-900/30 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Accept & Verify</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. PERFORMER & CUSTOMER CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Sales Staff / Channel */}
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
          <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center justify-between">
            <span>Sales Channel & Staff</span>
            <span
              className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                isDriver
                  ? "bg-indigo-500/15 text-indigo-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {isDriver ? "Route Delivery Truck" : "Depot Counter POS"}
            </span>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300 font-bold">
              {isDriver ? (
                <Truck className="w-4 h-4" />
              ) : (
                <Store className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                {isDriver
                  ? sale.driverName || sale.soldByUserName || "Route Driver"
                  : sale.soldByUserName || "Counter Sales Staff"}
              </div>
              <div className="text-xs text-slate-400">
                Depot: {sale.branchName || "Branch Depot"}
              </div>
            </div>
          </div>
        </div>

        {/* Customer Details */}
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
          <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center justify-between">
            <span>Customer / Retail Store Details</span>
            <span className="text-emerald-400 text-[10px] font-mono font-bold">
              Registered Account
            </span>
          </div>

          <div className="flex items-start gap-3 pt-1">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
              <User className="w-4 h-4" />
            </div>
            <div className="space-y-1 text-xs">
              <div className="text-sm font-bold text-white">
                {customer?.name || sale.customerName || "Walk-in Retailer"}
              </div>
              {customer?.businessName && (
                <div className="text-slate-300 font-medium text-[11px]">
                  Shop: {customer.businessName}
                </div>
              )}
              <div className="text-slate-400 flex flex-wrap items-center gap-3 text-[11px] font-mono">
                {customer?.phone && (
                  <span className="flex items-center gap-1 text-slate-300">
                    <Phone className="w-3 h-3 text-emerald-400" />{" "}
                    {customer.phone}
                  </span>
                )}
                {customer?.address && (
                  <span className="flex items-center gap-1 text-slate-300 font-sans">
                    <MapPin className="w-3 h-3 text-amber-400" />{" "}
                    {customer.address}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. PRODUCTS BREAKDOWN TABLE */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
          <Boxes className="w-4 h-4 text-emerald-400" />
          <span>Beverage Products Breakdown ({items.length} lines)</span>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-semibold">
                <th className="py-2.5 px-4">Beverage Product</th>
                <th className="py-2.5 px-3">Packaging</th>
                <th className="py-2.5 px-3 text-center">Crates</th>
                <th className="py-2.5 px-3 text-center">Total Units</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-4 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No item lines recorded for this transaction.
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => {
                  const upc = it.unitsPerCrate || 24;
                  const crates = Math.floor(it.quantity / upc);
                  const loose = it.quantity % upc;
                  return (
                    <tr key={it.id || idx} className="hover:bg-slate-900/30">
                      <td className="py-2.5 px-4 font-sans font-medium text-white">
                        {it.productName || it.variantName || "Beverage Item"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                          {it.packagingType || "RGB"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-white font-bold">
                        {crates} crt {loose > 0 ? `+ ${loose} btls` : ""}
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-300">
                        {it.quantity} units
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-400">
                        ETB {parseFloat(it.unitPrice).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-400">
                        ETB {parseFloat(it.subtotal || "0").toFixed(2)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. FINANCIAL SETTLEMENT & BOTTLE AUDIT GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Financial Settlement */}
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
          <div className="text-xs font-bold text-slate-300 flex items-center justify-between border-b border-slate-800/80 pb-2">
            <span className="flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>Financial Settlement</span>
            </span>
            <span className="text-[10px] uppercase font-bold text-slate-400">
              Method:{" "}
              {(sale as { paymentMethod?: string }).paymentMethod || "CASH"}
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Gross Invoice Amount:</span>
              <span className="text-white">ETB {grossAmount.toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-rose-400">
                <span>Discount Allowed:</span>
                <span>- ETB {discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold border-t border-slate-800/60 pt-1.5 text-white">
              <span>Net Invoiced Payable:</span>
              <span className="text-base text-emerald-400">
                ETB {netAmount.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-400 pt-1">
              <span>Cash / Payment Received:</span>
              <span>ETB {paidAmount.toFixed(2)}</span>
            </div>
            {unpaidDebt > 0 && (
              <div className="flex justify-between text-amber-400 font-bold bg-amber-500/10 p-2 rounded-xl border border-amber-500/20">
                <span>Added to Shop Debt:</span>
                <span>ETB {unpaidDebt.toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Empty Bottle Yard & RGB Audit */}
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
          <div className="text-xs font-bold text-slate-300 flex items-center justify-between border-b border-slate-800/80 pb-2">
            <span className="flex items-center gap-1.5">
              <Wine className="w-4 h-4 text-amber-400" />
              <span>Glass Bottle (RGB) Audit</span>
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              Crates Circulation
            </span>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Total Crates Delivered:</span>
              <span className="text-white font-bold">
                {totalCrates} Crates ({totalUnits} Units)
              </span>
            </div>
            <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-[11px] font-sans text-slate-300">
              <div className="font-bold text-amber-400 mb-1">
                Exchange Audit Notes:
              </div>
              <div>
                {sale.notes ||
                  "1-to-1 standard bottle exchange performed on site."}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. CASHIER AUDIT & APPROVAL SIGN-OFF BADGE */}
      <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-xl ${
              isVerified
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-black text-white">
              {isVerified
                ? `Cashier Verification Confirmed: ${verifiedBy || "Tigist Haile"}`
                : "Cashier Verification Status: Pending Cash Desk Matching"}
            </div>
            <div className="text-[11px] text-slate-400">
              {isVerified
                ? `Signed off at ${verifiedAt || formattedTime} • Cash Accepted and Recorded`
                : "Staff shift handover awaiting Cashier Tigist sign-off at Cashier Desk"}
            </div>
          </div>
        </div>

        <div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              isVerified
                ? "bg-emerald-600 text-white"
                : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
            }`}
          >
            {isVerified ? "VERIFIED & SETTLED" : "AWAITING CASHIER MATCH"}
          </span>
        </div>
      </div>
    </div>
  );
}
