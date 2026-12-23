"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Boxes,
  AlertTriangle,
  SlidersHorizontal,
  PlusCircle,
  RefreshCw,
  Wine,
  X,
} from "lucide-react";
import { fetchApiWithResponse } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { type WarehouseBalanceDto, PACKAGING_TYPES } from "@occd/contracts";

interface WarehouseBalanceTableProps {
  branchId?: string;
  onAdjustStock?: (balance: WarehouseBalanceDto) => void;
  onInitializeOpeningBalance?: () => void;
  refreshTrigger?: number;
}

export function WarehouseBalanceTable({
  branchId,
  onAdjustStock,
  onInitializeOpeningBalance,
  refreshTrigger,
}: WarehouseBalanceTableProps) {
  const { accessToken } = useAuth();

  const [balances, setBalances] = useState<WarehouseBalanceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [packagingType, setPackagingType] = useState<string>("");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const limit = 15;
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadBalances = useCallback(async () => {
    if (!branchId || !accessToken) return;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("branchId", branchId);
      params.set("page", page.toString());
      params.set("limit", limit.toString());

      if (search.trim()) params.set("search", search.trim());
      if (packagingType) params.set("packagingType", packagingType);
      if (lowStockOnly) params.set("lowStockOnly", "true");

      const response = await fetchApiWithResponse<WarehouseBalanceDto[]>(
        `/inventory/balances?${params.toString()}`,
        {},
        accessToken,
      );

      setBalances(response.data || []);
      if (response.meta?.pagination) {
        setTotal(response.meta.pagination.total);
        setTotalPages(response.meta.pagination.totalPages);
      } else {
        setTotal((response.data || []).length);
        setTotalPages(1);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to load inventory balances";
      setError(msg);
      setBalances([]);
    } finally {
      setLoading(false);
    }
  }, [branchId, page, limit, search, packagingType, lowStockOnly, accessToken]);

  useEffect(() => {
    loadBalances();
  }, [loadBalances, refreshTrigger]);

  const handlePackagingChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPackagingType(e.target.value);
    setPage(1);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const toggleLowStock = () => {
    setLowStockOnly((prev) => !prev);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="bg-slate-900/60 border border-slate-800 backdrop-blur-md rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        {/* Search */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search by beverage name, SKU, or product code..."
            className="w-full bg-slate-950/60 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500/80 transition"
          />
        </div>

        {/* Filters and Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Packaging Type Filter */}
          <select
            value={packagingType}
            onChange={handlePackagingChange}
            className="bg-slate-950/60 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-red-500/80"
          >
            <option value="">All Packaging Types</option>
            {Object.values(PACKAGING_TYPES).map((type) => (
              <option key={type} value={type}>
                {type === "RGB"
                  ? "RGB (Returnable Glass)"
                  : type === "PET"
                    ? "PET (Plastic Bottle)"
                    : type}
              </option>
            ))}
          </select>

          {/* Low Stock Toggle */}
          <button
            type="button"
            onClick={toggleLowStock}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition border ${
              lowStockOnly
                ? "bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm shadow-amber-500/10"
                : "bg-slate-950/60 text-slate-400 border-slate-800 hover:text-white"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Low Stock</span>
          </button>

          {/* Reset Filters */}
          {(search || packagingType || lowStockOnly) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPackagingType("");
                setLowStockOnly(false);
                setPage(1);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition border border-dashed border-slate-700 hover:border-slate-500 text-slate-400 hover:text-white bg-slate-950/60"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          {/* Manual Refresh */}
          <button
            type="button"
            onClick={loadBalances}
            disabled={loading}
            className="p-2 bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl transition disabled:opacity-50"
            title="Refresh Balances"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin text-red-400" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={loadBalances}
            className="text-[11px] underline font-bold hover:text-red-300"
          >
            Retry
          </button>
        </div>
      )}

      {/* Balances Data Table */}
      <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3.5 px-4">Beverage Variant & SKU</th>
                <th className="py-3.5 px-4 text-center">
                  Packaging & Conversion
                </th>
                <th className="py-3.5 px-4 text-right">
                  Physical Breakdown (Crates)
                </th>
                <th className="py-3.5 px-4 text-right">On Hand (Base Units)</th>
                <th className="py-3.5 px-4 text-right">Reserved</th>
                <th className="py-3.5 px-4 text-right">Available</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <RefreshCw className="w-6 h-6 animate-spin text-red-500" />
                      <span className="text-xs font-medium">
                        Loading warehouse stock balances...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : balances.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
                      <div className="w-12 h-12 rounded-2xl bg-slate-800/80 flex items-center justify-center text-slate-500">
                        <Boxes className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-white">
                        No Inventory Records Found
                      </h4>
                      <p className="text-xs text-slate-500 text-center leading-relaxed">
                        {search || packagingType || lowStockOnly
                          ? "No items match your active search filters. Try clearing your filters."
                          : "This branch warehouse has no recorded inventory balances yet. Initialize starting inventory or record an inbound shipment receipt."}
                      </p>
                      {onInitializeOpeningBalance &&
                        !search &&
                        !packagingType && (
                          <button
                            type="button"
                            onClick={onInitializeOpeningBalance}
                            className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-red-600/20"
                          >
                            <PlusCircle className="w-4 h-4" />
                            <span>Initialize Opening Stock</span>
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ) : (
                balances.map((balance) => {
                  const isOutOfStock = balance.availableQuantity <= 0;
                  const isLowStock =
                    balance.availableQuantity > 0 &&
                    balance.availableQuantity < 50;
                  const packaging = balance.packagingType || "RGB";

                  return (
                    <tr
                      key={balance.id}
                      className="hover:bg-slate-800/30 transition group"
                    >
                      {/* Product Name & SKU */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-white group-hover:text-red-400 transition">
                            {balance.productName ||
                              balance.variantName ||
                              "Unnamed Beverage"}
                          </span>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] font-mono font-medium text-slate-400 bg-slate-800/80 px-1.5 py-0.5 rounded">
                              {balance.variantSku || "NO-SKU"}
                            </span>
                            {balance.variantName && balance.productName && (
                              <span className="text-[11px] text-slate-400">
                                {balance.variantName}
                              </span>
                            )}
                            {balance.sizeVolume && (
                              <span className="text-[10px] text-slate-500">
                                • {balance.sizeVolume}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Packaging Type & Conversion */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              packaging === "RGB"
                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                : packaging === "PET"
                                  ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                                  : "bg-purple-500/10 text-purple-400 border border-purple-500/20"
                            }`}
                          >
                            <Wine className="w-3 h-3" />
                            {packaging}
                          </span>
                          <span className="text-[10px] text-slate-500 mt-1 font-mono">
                            {balance.unitsPerCrate || 24} btl/crate
                          </span>
                        </div>
                      </td>

                      {/* Physical Breakdown (Crates & Loose Bottles) */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex flex-col items-end">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 font-bold text-xs tracking-tight">
                            <Boxes className="w-3.5 h-3.5 text-red-400" />
                            <span>
                              {balance.displayQuantity ||
                                `${balance.crates || 0} cr + ${balance.looseUnits || 0} pcs`}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 mt-0.5 font-mono">
                            {balance.crates || 0} full crates •{" "}
                            {balance.looseUnits || 0} loose
                          </span>
                        </div>
                      </td>

                      {/* Total On Hand (Base Units) */}
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-mono font-semibold text-slate-200">
                          {balance.quantityOnHand.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-slate-500 ml-1">
                          btl
                        </span>
                      </td>

                      {/* Reserved Quantity */}
                      <td className="py-3.5 px-4 text-right">
                        {balance.quantityReserved > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 font-mono font-semibold text-xs border border-amber-500/20">
                            {balance.quantityReserved.toLocaleString()}
                          </span>
                        ) : (
                          <span className="font-mono text-slate-500">0</span>
                        )}
                      </td>

                      {/* Available Quantity */}
                      <td className="py-3.5 px-4 text-right">
                        <span
                          className={`font-mono font-bold ${
                            isOutOfStock
                              ? "text-red-400"
                              : isLowStock
                                ? "text-amber-400"
                                : "text-emerald-400"
                          }`}
                        >
                          {balance.availableQuantity.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-slate-500 ml-1">
                          btl
                        </span>
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4 text-center">
                        {isOutOfStock ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/30">
                            Out of Stock
                          </span>
                        ) : isLowStock ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            Optimal
                          </span>
                        )}
                      </td>

                      {/* Quick Actions */}
                      <td className="py-3.5 px-4 text-center">
                        {onAdjustStock && (
                          <button
                            type="button"
                            onClick={() => onAdjustStock(balance)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                            title="Record Adjustment for this Item"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5 text-red-400" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Footer */}
        <div className="border-t border-slate-800 bg-slate-950/40 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            Showing{" "}
            <span className="font-semibold text-white">{balances.length}</span>{" "}
            of <span className="font-semibold text-white">{total}</span>{" "}
            inventory items
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-semibold text-slate-300">
              Page {page} of {totalPages || 1}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
