"use client";

import React from "react";
import {
  X,
  Printer,
  CheckCircle2,
  AlertCircle,
  Clock,
  Building,
  Phone,
  Truck,
  Receipt,
  Wine,
} from "lucide-react";
import { type SaleDto } from "@occd/contracts";

interface ReceiptModalProps {
  sale: SaleDto | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ReceiptModal({ sale, isOpen, onClose }: ReceiptModalProps) {
  if (!isOpen || !sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const isPaid = sale.paymentStatus === "PAID";
  const isPartial = sale.paymentStatus === "PARTIAL";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-8 text-white">
        {/* Modal Controls (Hidden in Print) */}
        <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-300">
            <Receipt className="w-4 h-4 text-emerald-400" />
            <span>Sales Receipt & Invoice</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Content */}
        <div className="p-6 sm:p-8 space-y-6 print:p-0 print:text-black print:bg-white bg-slate-900 text-white">
          {/* Header */}
          <div className="border-b border-slate-800 pb-6 text-center space-y-1">
            <div className="text-xl font-black tracking-tight text-white print:text-black">
              MUSTEFA USMAN OCCD
            </div>
            <div className="text-xs font-semibold text-emerald-400 print:text-gray-700 tracking-wider uppercase">
              Authorized Soft Drinks Distribution
            </div>
            <div className="text-xs text-slate-400 print:text-gray-600">
              {sale.branchName || "Regional Distribution Depot"} • Sales Receipt
            </div>
          </div>

          {/* Receipt Info Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs bg-slate-800/40 print:bg-gray-50 p-4 rounded-2xl border border-slate-700/60 print:border-gray-200">
            <div>
              <div className="text-slate-400 print:text-gray-500 font-medium">
                Receipt / Sale No:
              </div>
              <div className="font-mono font-bold text-sm text-white print:text-black">
                {sale.saleNumber}
              </div>
            </div>
            <div className="text-right">
              <div className="text-slate-400 print:text-gray-500 font-medium">
                Date & Time:
              </div>
              <div className="font-medium text-white print:text-black">
                {new Date(sale.createdAt).toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-slate-400 print:text-gray-500 font-medium">
                Customer:
              </div>
              <div className="font-bold text-white print:text-black">
                {sale.customerName || "Customer"}
              </div>
              {sale.customerBusinessName && (
                <div className="text-[11px] text-slate-400 print:text-gray-600">
                  {sale.customerBusinessName}
                </div>
              )}
              {sale.customerPhone && (
                <div className="text-[11px] text-slate-400 print:text-gray-600 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3 text-slate-500" />{" "}
                  {sale.customerPhone}
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-slate-400 print:text-gray-500 font-medium">
                Sales Channel:
              </div>
              <div className="inline-flex items-center gap-1 font-bold text-white print:text-black">
                {sale.channel === "VEHICLE" ? (
                  <>
                    <Truck className="w-3.5 h-3.5 text-blue-400 print:text-gray-700" />
                    <span>Route Vehicle ({sale.vehicleCode || "Mobile"})</span>
                  </>
                ) : (
                  <>
                    <Building className="w-3.5 h-3.5 text-amber-400 print:text-gray-700" />
                    <span>Branch Counter</span>
                  </>
                )}
              </div>
              {sale.soldByUserName && (
                <div className="text-[11px] text-slate-400 print:text-gray-600 mt-0.5">
                  Sold By: {sale.soldByUserName}
                </div>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-700/80 print:border-gray-300 text-slate-400 print:text-gray-600">
                  <th className="py-2 px-1 font-semibold">Item & Packaging</th>
                  <th className="py-2 px-1 font-semibold text-center">
                    Breakdown
                  </th>
                  <th className="py-2 px-1 font-semibold text-right">
                    Qty (Units)
                  </th>
                  <th className="py-2 px-1 font-semibold text-right">
                    Unit Price
                  </th>
                  <th className="py-2 px-1 font-semibold text-right">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 print:divide-gray-200">
                {sale.items && sale.items.length > 0 ? (
                  sale.items.map((item) => (
                    <tr
                      key={item.id}
                      className="text-slate-200 print:text-black"
                    >
                      <td className="py-2.5 px-1 font-medium">
                        <div>
                          {item.productName ||
                            item.variantName ||
                            "Beverage Item"}
                        </div>
                        <div className="text-[10px] text-slate-400 print:text-gray-500 font-mono">
                          {item.packagingType || "RGB"} •{" "}
                          {item.sizeVolume || ""}
                        </div>
                      </td>
                      <td className="py-2.5 px-1 text-center font-mono text-[11px] text-slate-300 print:text-gray-700">
                        {item.crateQuantityFormatted || "-"}
                      </td>
                      <td className="py-2.5 px-1 text-right font-bold">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-1 text-right font-mono">
                        ETB {parseFloat(item.unitPrice).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-1 text-right font-bold font-mono">
                        ETB {parseFloat(item.subtotal).toFixed(2)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-500">
                      No item details loaded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Financial Totals */}
          <div className="border-t border-slate-700/80 print:border-gray-300 pt-4 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400 print:text-gray-600">
              <span>Gross Total:</span>
              <span className="font-mono text-white print:text-black">
                ETB {parseFloat(sale.totalAmount).toFixed(2)}
              </span>
            </div>
            {parseFloat(sale.discountAmount) > 0 && (
              <div className="flex justify-between text-slate-400 print:text-gray-600">
                <span>Discount:</span>
                <span className="font-mono text-emerald-400 print:text-green-700">
                  - ETB {parseFloat(sale.discountAmount).toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-300 print:text-black font-semibold text-sm border-t border-slate-800 print:border-gray-200 pt-2">
              <span>Net Amount:</span>
              <span className="font-mono font-bold text-emerald-400 print:text-black">
                ETB {parseFloat(sale.netAmount).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-400 print:text-gray-600">
              <span>Amount Paid:</span>
              <span className="font-mono text-white print:text-black">
                ETB {parseFloat(sale.paidAmount).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between items-center text-sm border-t border-slate-800 print:border-gray-200 pt-2">
              <span className="font-bold text-slate-300 print:text-black">
                Balance Due / Credit:
              </span>
              <span
                className={`font-mono font-black ${
                  parseFloat(sale.outstandingAmount) > 0
                    ? "text-amber-400 print:text-amber-800"
                    : "text-emerald-400 print:text-green-700"
                }`}
              >
                ETB {parseFloat(sale.outstandingAmount).toFixed(2)}
              </span>
            </div>
          </div>

          {/* Bottle & Empties Return Status */}
          {(() => {
            const bottleMatch = sale.notes?.match(/\[BOTTLE:\s*([^\]]+)\]/);
            if (!bottleMatch) return null;
            const bInfo = bottleMatch[1];
            const isFull = bInfo.includes("FULL_EXCHANGE");
            const isCredit = bInfo.includes("BOTTLE_CREDIT");

            return (
              <div className="pt-2 border-t border-slate-800/80 print:border-gray-200">
                <div className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-800/40 print:bg-gray-100 border border-slate-700/60 print:border-gray-300">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-200 print:text-black">
                    <Wine className="w-3.5 h-3.5 text-cyan-400 print:text-gray-700" />
                    <span>Bottle Swap:</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isFull
                          ? "bg-emerald-500/20 text-emerald-400 print:text-green-800"
                          : isCredit
                            ? "bg-rose-500/20 text-rose-400 print:text-red-800"
                            : "bg-amber-500/20 text-amber-400 print:text-amber-800"
                      }`}
                    >
                      {isFull
                        ? "Full 1-to-1 Exchange"
                        : isCredit
                          ? "Bottle Credit (No Empties)"
                          : "Partial Exchange"}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-300 print:text-gray-700">
                    {bInfo.replace(
                      /^(FULL_EXCHANGE|PARTIAL|BOTTLE_CREDIT)\s*\|\s*/,
                      "",
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Payment Status Badge */}
          <div className="pt-2 flex items-center justify-between border-t border-slate-800/80 print:border-gray-200">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 print:text-gray-600 font-medium">
                Payment Status:
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                  isPaid
                    ? "bg-emerald-500/20 text-emerald-400 print:bg-green-100 print:text-green-800"
                    : isPartial
                      ? "bg-amber-500/20 text-amber-400 print:bg-amber-100 print:text-amber-800"
                      : "bg-red-500/20 text-red-400 print:bg-red-100 print:text-red-800"
                }`}
              >
                {isPaid ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : isPartial ? (
                  <Clock className="w-3.5 h-3.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                <span>{sale.paymentStatus}</span>
              </span>
            </div>
            {sale.notes && (
              <div className="text-[11px] text-slate-400 print:text-gray-500 italic max-w-xs truncate">
                Note:{" "}
                {sale.notes.replace(/\[BOTTLE:\s*([^\]]+)\]\s*(•\s*)?/, "")}
              </div>
            )}
          </div>

          {/* Footer Note */}
          <div className="text-center text-[10px] text-slate-500 print:text-gray-500 pt-4 border-t border-slate-800 print:border-gray-200">
            Thank you for your business! Empty crates and RGB glass bottles must
            be returned upon next delivery.
          </div>
        </div>
      </div>
    </div>
  );
}
