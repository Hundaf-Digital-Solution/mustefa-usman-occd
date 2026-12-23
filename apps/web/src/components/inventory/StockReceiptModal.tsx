"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  PackageCheck,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
  Boxes,
  Truck,
  Building,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  RecordStockReceiptInput,
  StockReceiptResultDto,
  ProductDetailDto,
} from "@occd/contracts";
import { STANDARD_BEVERAGE_SUPPLIERS } from "@/lib/beverage-catalog-presets";

interface StockReceiptModalProps {
  isOpen: boolean;
  inline?: boolean;
  branchId: string;
  branches?: { id: string; name: string; code: string }[];
  canChangeBranch?: boolean;
  onClose: () => void;
  onSuccess: (result: StockReceiptResultDto) => void;
}

interface VariantOption {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  packagingType: string;
  unitsPerCrate: number;
}

interface LineItemRow {
  variantId: string;
  crates: number | "";
  looseUnits: number | "";
  batchNumber: string;
}

export function StockReceiptModal({
  isOpen,
  inline = true,
  branchId: initialBranchId,
  branches = [],
  canChangeBranch = false,
  onClose,
  onSuccess,
}: StockReceiptModalProps) {
  const { accessToken } = useAuth();

  const [targetBranchId, setTargetBranchId] = useState(initialBranchId);
  const [selectedSupplier, setSelectedSupplier] = useState<string>(
    STANDARD_BEVERAGE_SUPPLIERS[0],
  );
  const [supplierReference, setSupplierReference] = useState("EABSC-ADDIS-WB-");
  const [notes, setNotes] = useState("");

  const [availableVariants, setAvailableVariants] = useState<VariantOption[]>(
    [],
  );
  const [loadingVariants, setLoadingVariants] = useState(false);

  const [lineItems, setLineItems] = useState<LineItemRow[]>([
    { variantId: "", crates: "", looseUnits: 0, batchNumber: "" },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectSupplier = (supplier: string) => {
    setSelectedSupplier(supplier);
    if (supplier.includes("Addis")) {
      setSupplierReference("EABSC-ADDIS-WB-");
    } else if (supplier.includes("Dire Dawa")) {
      setSupplierReference("EABSC-DD-WB-");
    } else if (supplier.includes("Ambo")) {
      setSupplierReference("AMBO-WB-");
    }
  };

  useEffect(() => {
    setTargetBranchId(initialBranchId);
  }, [initialBranchId]);

  // Load catalog variants
  useEffect(() => {
    const fetchCatalog = async () => {
      if (!isOpen || !accessToken) return;
      setLoadingVariants(true);
      try {
        const response = await fetchApi<{ items: ProductDetailDto[] }>(
          "/products?limit=100",
          {},
          accessToken,
        );
        const options: VariantOption[] = [];
        for (const prod of response.items || []) {
          for (const v of prod.variants || []) {
            options.push({
              variantId: v.id,
              productName: prod.name,
              variantName: v.name,
              sku: v.sku,
              packagingType: v.packagingType,
              unitsPerCrate: v.unitsPerCrate,
            });
          }
        }
        setAvailableVariants(options);

        // Populate initial row variant if empty
        if (options.length > 0) {
          setLineItems((prev) =>
            prev.map((row) =>
              !row.variantId
                ? { ...row, variantId: options[0].variantId }
                : row,
            ),
          );
        }
      } catch {
        // Ignored
      } finally {
        setLoadingVariants(false);
      }
    };

    fetchCatalog();
  }, [isOpen, accessToken]);

  if (!isOpen) return null;

  const handleAddRow = () => {
    const defaultVariant = availableVariants[0]?.variantId || "";
    setLineItems((prev) => [
      ...prev,
      { variantId: defaultVariant, crates: "", looseUnits: 0, batchNumber: "" },
    ]);
  };

  const handleRemoveRow = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRowChange = (
    index: number,
    field: keyof LineItemRow,
    value: unknown,
  ) => {
    setLineItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  // Real-time totals computation
  let totalCrates = 0;
  let totalLoose = 0;
  let totalBaseUnits = 0;

  for (const item of lineItems) {
    const variant = availableVariants.find(
      (v) => v.variantId === item.variantId,
    );
    const upc = variant?.unitsPerCrate || 24;
    const c = Number(item.crates) || 0;
    const l = Number(item.looseUnits) || 0;
    totalCrates += c;
    totalLoose += l;
    totalBaseUnits += c * upc + l;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBranchId) {
      setError("Please select a target warehouse branch.");
      return;
    }

    if (lineItems.length === 0) {
      setError("Receipt must include at least one beverage line item.");
      return;
    }

    // Validate rows
    const itemsPayload = [];
    for (let i = 0; i < lineItems.length; i++) {
      const row = lineItems[i];
      if (!row.variantId) {
        setError(`Line #${i + 1}: Please select a beverage variant.`);
        return;
      }
      const c = Number(row.crates) || 0;
      const l = Number(row.looseUnits) || 0;
      if (c <= 0 && l <= 0) {
        setError(`Line #${i + 1}: Quantity must be greater than zero.`);
        return;
      }
      itemsPayload.push({
        variantId: row.variantId,
        crates: c,
        looseUnits: l,
        batchNumber: row.batchNumber.trim() || undefined,
      });
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload: RecordStockReceiptInput = {
        branchId: targetBranchId,
        supplierReference: supplierReference.trim() || undefined,
        notes: notes.trim() || undefined,
        items: itemsPayload,
      };

      const result = await fetchApi<StockReceiptResultDto>(
        "/inventory/receipts",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      onSuccess(result);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to record stock receipt";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div
      className={
        inline
          ? "bg-slate-900 border border-emerald-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300"
          : "bg-slate-900 border border-slate-700/70 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
      }
    >
      {inline && (
        <div className="absolute top-0 right-0 w-64 h-32 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
      )}
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/40 rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 border border-emerald-500/20">
            <PackageCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">
              Receive Brewery / Factory Stock
            </h3>
            <p className="text-xs text-slate-400">
              Inbound shipment receiving manifest into warehouse depot
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded-lg transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Content */}
      <form
        onSubmit={handleSubmit}
        className="p-6 overflow-y-auto space-y-5 flex-1"
      >
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Target Branch and Supplier Bottling Plant */}
        <div className="space-y-4">
          <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-emerald-500/20 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-emerald-400 mb-1.5">
                  🏭 Supplier Bottling Plant
                </label>
                <select
                  value={selectedSupplier}
                  onChange={(e) => handleSelectSupplier(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                >
                  {STANDARD_BEVERAGE_SUPPLIERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  <option value="CUSTOM">
                    Other / Custom Supplier Plant...
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Supplier Waybill / Invoice #
                </label>
                <div className="relative">
                  <Truck className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={supplierReference}
                    onChange={(e) => setSupplierReference(e.target.value)}
                    placeholder="e.g. EABSC-ADDIS-WB-2026-0042 or AMBO-INV-9901"
                    className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Receiving Depot Warehouse
            </label>
            {canChangeBranch && branches.length > 0 ? (
              <select
                value={targetBranchId}
                onChange={(e) => setTargetBranchId(e.target.value)}
                className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500/80"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            ) : (
              <div className="px-3.5 py-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-xs text-slate-200 flex items-center gap-2">
                <Building className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {branches.find((b) => b.id === targetBranchId)?.name ||
                    "Assigned Depot"}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Line items table */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-slate-300">
              Inbound Line Items Manifest
            </label>
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Add Item</span>
            </button>
          </div>

          {/* Quick Inbound Product Add Chips */}
          {availableVariants.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
              <span className="text-[10px] text-slate-400 font-semibold mr-1">
                Quick Add Line:
              </span>
              {availableVariants.slice(0, 6).map((v) => (
                <button
                  key={v.variantId}
                  type="button"
                  onClick={() => {
                    const hasEmptyFirstRow =
                      lineItems.length === 1 && !lineItems[0].variantId;
                    if (hasEmptyFirstRow) {
                      handleRowChange(0, "variantId", v.variantId);
                    } else {
                      setLineItems((prev) => [
                        ...prev,
                        {
                          variantId: v.variantId,
                          crates: "",
                          looseUnits: 0,
                          batchNumber: "",
                        },
                      ]);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800/90 hover:bg-emerald-600 hover:text-white border border-slate-700/80 text-slate-300 transition transform active:scale-95"
                  title={`Add line for ${v.productName} (${v.variantName})`}
                >
                  <Plus className="w-3 h-3 text-emerald-400" />
                  <span>{v.productName.split(" ")[0]}</span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {v.packagingType === "RGB" ? "🔴 Glass" : "🔵 PET"}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/40">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Beverage Variant</th>
                  <th className="py-2.5 px-2 text-right w-24">Crates</th>
                  <th className="py-2.5 px-2 text-right w-24">Loose (pcs)</th>
                  <th className="py-2.5 px-3 w-32">Batch #</th>
                  <th className="py-2.5 px-2 text-right w-28">Total Bottles</th>
                  <th className="py-2.5 px-2 text-center w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {lineItems.map((row, idx) => {
                  const variant = availableVariants.find(
                    (v) => v.variantId === row.variantId,
                  );
                  const upc = variant?.unitsPerCrate || 24;
                  const c = Number(row.crates) || 0;
                  const l = Number(row.looseUnits) || 0;
                  const rowUnits = c * upc + l;

                  return (
                    <tr key={idx} className="hover:bg-slate-800/20">
                      {/* Variant */}
                      <td className="py-2.5 px-3">
                        <select
                          value={row.variantId}
                          onChange={(e) =>
                            handleRowChange(idx, "variantId", e.target.value)
                          }
                          disabled={loadingVariants}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                        >
                          {availableVariants.map((v) => (
                            <option key={v.variantId} value={v.variantId}>
                              {v.productName} — {v.variantName} (
                              {v.packagingType}, {v.unitsPerCrate} btl/cr)
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Crates */}
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          value={row.crates}
                          onChange={(e) =>
                            handleRowChange(
                              idx,
                              "crates",
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0),
                            )
                          }
                          placeholder="0"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white text-right font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </td>

                      {/* Loose */}
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          value={row.looseUnits}
                          onChange={(e) =>
                            handleRowChange(
                              idx,
                              "looseUnits",
                              e.target.value === ""
                                ? ""
                                : Math.max(0, parseInt(e.target.value) || 0),
                            )
                          }
                          placeholder="0"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white text-right font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </td>

                      {/* Batch Number */}
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={row.batchNumber}
                          onChange={(e) =>
                            handleRowChange(idx, "batchNumber", e.target.value)
                          }
                          placeholder="Batch #"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                      </td>

                      {/* Total Line Bottles */}
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-400">
                        {rowUnits.toLocaleString()}
                      </td>

                      {/* Remove Action */}
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          disabled={lineItems.length <= 1}
                          onClick={() => handleRemoveRow(idx)}
                          className="p-1 rounded text-slate-500 hover:text-red-400 disabled:opacity-30 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Shipment Totals Summary Card */}
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-300 font-semibold">
            <Boxes className="w-4 h-4 text-emerald-400" />
            <span>Manifest Summary ({lineItems.length} items):</span>
          </div>
          <div className="flex items-center gap-4 text-right">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold block">
                Total Crates
              </span>
              <span className="text-sm font-mono font-bold text-white">
                {totalCrates.toLocaleString()} cr
                {totalLoose > 0 && ` + ${totalLoose} pcs`}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold block">
                Total Bottles
              </span>
              <span className="text-sm font-mono font-black text-emerald-400">
                +{totalBaseUnits.toLocaleString()} btl
              </span>
            </div>
          </div>
        </div>

        {/* General Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Receipt Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Factory delivery inspected and verified by gate warehouse crew"
            className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </form>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/40 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || totalBaseUnits <= 0}
          className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-50 shadow-lg shadow-emerald-600/20"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Accept Inbound Shipment</span>
        </button>
      </div>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      {content}
    </div>
  );
}
