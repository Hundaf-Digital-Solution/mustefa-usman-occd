"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Edit2,
  Package,
  Layers,
  CheckCircle2,
  XCircle,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/lib/toast-context";
import { seedOfficialBeverageCatalog } from "@/lib/beverage-catalog-presets";
import { SYSTEM_ROLES } from "@occd/config";
import {
  ProductDetailDto,
  PaginatedProductsDto,
  CategoryDto,
  BrandDto,
  VariantDto,
  PACKAGING_TYPES,
} from "@occd/contracts";

interface ProductListTableProps {
  onEditProduct?: (product: ProductDetailDto) => void;
  onAddVariant?: (productId: string) => void;
  onEditVariant?: (productId: string, variant: VariantDto) => void;
  refreshTrigger?: number;
}

export function ProductListTable({
  onEditProduct,
  onAddVariant,
  onEditVariant,
  refreshTrigger,
}: ProductListTableProps) {
  const { user, accessToken } = useAuth();
  const canManage = user?.role === SYSTEM_ROLES.SUPER_ADMIN;

  const [products, setProducts] = useState<ProductDetailDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [brands, setBrands] = useState<BrandDto[]>([]);

  // Expanded rows for inspecting variants
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(new Set());

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedPackaging, setSelectedPackaging] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<
    "all" | "active" | "inactive"
  >("all");

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const { showToast } = useToast();

  const handleSeedFromTable = async () => {
    if (!accessToken) return;
    setSeeding(true);
    try {
      const res = await seedOfficialBeverageCatalog(accessToken);
      showToast(
        `Official Catalog Loaded! ${res.productsCreated} products and ${res.variantsCreated} packaging variants created.`,
        "success",
      );
      loadProducts();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load catalog";
      showToast(msg, "error");
    } finally {
      setSeeding(false);
    }
  };

  // Load filter metadata (categories, brands)
  useEffect(() => {
    const loadMeta = async () => {
      try {
        const [cats, brs] = await Promise.all([
          fetchApi<CategoryDto[]>("/categories", {}, accessToken),
          fetchApi<BrandDto[]>("/brands", {}, accessToken),
        ]);
        setCategories(cats);
        setBrands(brs);
      } catch {
        // Ignored
      }
    };
    if (accessToken) {
      loadMeta();
    }
  }, [accessToken]);

  // Load Products list
  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", page.toString());
      params.set("limit", limit.toString());

      if (search.trim()) params.set("search", search.trim());
      if (selectedCategory) params.set("categoryId", selectedCategory);
      if (selectedBrand) params.set("brandId", selectedBrand);
      if (selectedPackaging) params.set("packagingType", selectedPackaging);
      if (selectedStatus === "active") params.set("isActive", "true");
      if (selectedStatus === "inactive") params.set("isActive", "false");

      const result = await fetchApi<PaginatedProductsDto>(
        `/products?${params.toString()}`,
        {},
        accessToken,
      );

      setProducts(result.items);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    search,
    selectedCategory,
    selectedBrand,
    selectedPackaging,
    selectedStatus,
    accessToken,
  ]);

  useEffect(() => {
    if (accessToken) {
      loadProducts();
    }
  }, [loadProducts, refreshTrigger, accessToken]);

  const toggleRow = (id: string) => {
    setExpandedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {/* Search & Filters Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
        <div className="flex flex-col lg:flex-row items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search beverage name or code (e.g. Coca-Cola, Fanta, Sprite, Ambo, CC_ORIG)..."
              className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-red-500"
            />
          </div>

          {/* Filters Group */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-red-500"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Brand Filter */}
            <select
              value={selectedBrand}
              onChange={(e) => {
                setSelectedBrand(e.target.value);
                setPage(1);
              }}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-red-500"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            {/* Packaging Type Filter */}
            <select
              value={selectedPackaging}
              onChange={(e) => {
                setSelectedPackaging(e.target.value);
                setPage(1);
              }}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-red-500"
            >
              <option value="">All Packaging</option>
              {Object.entries(PACKAGING_TYPES).map(([k, v]) => (
                <option key={k} value={v}>
                  {v}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(
                  e.target.value as "all" | "active" | "inactive",
                );
                setPage(1);
              }}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-red-500"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>

            {(search ||
              selectedCategory ||
              selectedBrand ||
              selectedPackaging ||
              selectedStatus !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("");
                  setSelectedBrand("");
                  setSelectedPackaging("");
                  setSelectedStatus("all");
                  setPage(1);
                }}
                className="px-2.5 py-1.5 border border-dashed border-slate-700 hover:border-slate-500 text-slate-400 hover:text-slate-200 rounded-xl text-xs font-medium transition cursor-pointer flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Beverage Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/60 text-xs">
          <span className="text-[11px] font-semibold text-slate-400 mr-1">
            Quick Select:
          </span>
          {[
            { label: "All Beverages", searchVal: "", packVal: "" },
            { label: "🔴 Coca-Cola", searchVal: "Coca-Cola", packVal: "" },
            { label: "🍊 Fanta", searchVal: "Fanta", packVal: "" },
            { label: "🍋 Sprite", searchVal: "Sprite", packVal: "" },
            { label: "💧 Ambo Wuha", searchVal: "Ambo", packVal: "" },
            { label: "🍾 RGB Glass", searchVal: "", packVal: "RGB" },
            { label: "🥤 PET Plastic", searchVal: "", packVal: "PET" },
          ].map((chip) => {
            const isActive =
              (chip.searchVal === "" &&
                chip.packVal === "" &&
                search === "" &&
                selectedPackaging === "") ||
              (chip.searchVal !== "" && search === chip.searchVal) ||
              (chip.packVal !== "" && selectedPackaging === chip.packVal);

            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  if (chip.searchVal !== "") {
                    setSearch(search === chip.searchVal ? "" : chip.searchVal);
                  } else if (chip.packVal !== "") {
                    setSelectedPackaging(
                      selectedPackaging === chip.packVal ? "" : chip.packVal,
                    );
                  } else {
                    setSearch("");
                    setSelectedPackaging("");
                    setSelectedCategory("");
                    setSelectedBrand("");
                  }
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition border ${
                  isActive
                    ? "bg-red-600 text-white border-red-500 shadow-sm shadow-red-900/40"
                    : "bg-slate-900/80 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400 font-bold border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4 w-10"></th>
                <th className="py-3.5 px-4">Code / Slug</th>
                <th className="py-3.5 px-4">Product Name</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Brand</th>
                <th className="py-3.5 px-4 text-center">Variants</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                {canManage && (
                  <th className="py-3.5 px-4 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td
                    colSpan={canManage ? 8 : 7}
                    className="py-12 text-center text-slate-400"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin text-red-500" />
                      <span>Loading master catalog...</span>
                    </div>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 8 : 7}
                    className="py-16 text-center text-slate-400"
                  >
                    <Package className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <div className="text-base font-bold text-slate-200">
                      No Beverage Products Found
                    </div>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto mb-5">
                      The catalog is currently empty. You can instantly populate
                      the official Coca-Cola & Ambo Mineral Water catalog with 1
                      click, or add products manually.
                    </p>
                    {canManage && (
                      <button
                        type="button"
                        onClick={handleSeedFromTable}
                        disabled={seeding}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white text-xs font-bold shadow-lg shadow-red-900/30 transition transform active:scale-95 disabled:opacity-50"
                      >
                        {seeding ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-amber-200" />
                        )}
                        <span>
                          {seeding
                            ? "Loading Master Catalog..."
                            : "⚡ Populate Coca-Cola & Ambo Catalog (1-Click)"}
                        </span>
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const isExpanded = expandedRowIds.has(product.id);
                  const variants = product.variants || [];

                  return (
                    <React.Fragment key={product.id}>
                      <tr
                        className={`hover:bg-slate-800/40 transition cursor-pointer ${
                          isExpanded ? "bg-slate-800/30" : ""
                        }`}
                        onClick={() => toggleRow(product.id)}
                      >
                        <td className="py-3 px-4 text-slate-400">
                          {variants.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRow(product.id);
                              }}
                              className="p-1 hover:bg-slate-700/50 rounded-lg transition"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-red-400" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                              )}
                            </button>
                          )}
                        </td>

                        <td className="py-3 px-4 font-mono font-bold text-slate-200">
                          {product.code}
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">
                            {product.name}
                          </div>
                          {product.description && (
                            <div className="text-[11px] text-slate-500 truncate max-w-xs">
                              {product.description}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                            {product.category?.name || "Unassigned"}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                            {product.brand?.name || "Unassigned"}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 bg-slate-800/60 px-2 py-0.5 rounded-md">
                            <Layers className="w-3 h-3 text-amber-400" />
                            {variants.length}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          {product.isActive ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                              <XCircle className="w-3.5 h-3.5" /> Inactive
                            </span>
                          )}
                        </td>

                        {canManage && (
                          <td className="py-3 px-4 text-right">
                            <div
                              className="flex items-center justify-end gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => onAddVariant?.(product.id)}
                                title="Add packaging variant (SKU)"
                                className="p-1.5 bg-slate-800 hover:bg-amber-600 hover:text-white text-slate-300 rounded-lg transition"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditProduct?.(product)}
                                title="Edit product specification"
                                className="p-1.5 bg-slate-800 hover:bg-red-600 hover:text-white text-slate-300 rounded-lg transition"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>

                      {/* Nested Variants Accordion */}
                      {isExpanded && variants.length > 0 && (
                        <tr className="bg-slate-950/40">
                          <td colSpan={canManage ? 8 : 7} className="p-4 pl-12">
                            <div className="border border-slate-800/80 rounded-xl overflow-hidden bg-slate-900/60">
                              <div className="px-4 py-2 bg-slate-950/80 border-b border-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                                <Layers className="w-3.5 h-3.5 text-amber-400" />
                                <span>
                                  Packaging Variants & SKUs ({product.name})
                                </span>
                              </div>
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-900 text-[10px] text-slate-400 uppercase border-b border-slate-800/50">
                                  <tr>
                                    <th className="py-2 px-3">
                                      SKU / Supplier Code
                                    </th>
                                    <th className="py-2 px-3">Variant Name</th>
                                    <th className="py-2 px-3">
                                      Type & Returnable
                                    </th>
                                    <th className="py-2 px-3">Size</th>
                                    <th className="py-2 px-3 text-center">
                                      Units / Crate
                                    </th>
                                    <th className="py-2 px-3 text-right">
                                      Price (ETB)
                                    </th>
                                    <th className="py-2 px-3 text-right">
                                      Deposit (Crate / Btl)
                                    </th>
                                    <th className="py-2 px-3 text-center">
                                      Status
                                    </th>
                                    {canManage && (
                                      <th className="py-2 px-3 text-right">
                                        Action
                                      </th>
                                    )}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/40">
                                  {variants.map((v) => (
                                    <tr
                                      key={v.id}
                                      className="hover:bg-slate-800/20"
                                    >
                                      <td className="py-2 px-3 font-mono">
                                        <div className="font-semibold text-amber-300">
                                          {v.sku}
                                        </div>
                                        {v.supplierProductCode && (
                                          <div className="text-[10px] text-slate-400 font-mono">
                                            Code:{" "}
                                            <span className="text-slate-300 font-semibold">
                                              {v.supplierProductCode}
                                            </span>
                                          </div>
                                        )}
                                      </td>
                                      <td className="py-2 px-3 text-slate-200">
                                        {v.name}
                                      </td>
                                      <td className="py-2 px-3">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 font-medium text-slate-300">
                                            {v.packagingType}
                                          </span>
                                          {v.isReturnable ? (
                                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/10 text-amber-300 border border-amber-500/20 font-medium">
                                              Returnable
                                            </span>
                                          ) : (
                                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-slate-800/80 text-slate-400 font-medium">
                                              One-Way
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="py-2 px-3 text-slate-300">
                                        {v.sizeVolume}
                                      </td>
                                      <td className="py-2 px-3 text-center font-bold text-slate-200">
                                        {v.unitsPerCrate}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-400">
                                        {parseFloat(v.unitPrice).toFixed(2)}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono text-xs">
                                        {v.isReturnable &&
                                        (parseFloat(
                                          v.crateDepositPrice || "0",
                                        ) > 0 ||
                                          parseFloat(
                                            v.bottleDepositPrice || "0",
                                          ) > 0) ? (
                                          <span className="text-amber-300/90 font-medium">
                                            {parseFloat(
                                              v.crateDepositPrice || "0",
                                            ).toFixed(0)}{" "}
                                            /{" "}
                                            {parseFloat(
                                              v.bottleDepositPrice || "0",
                                            ).toFixed(0)}{" "}
                                            ETB
                                          </span>
                                        ) : (
                                          <span className="text-slate-500">
                                            —
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-2 px-3 text-center">
                                        {v.isActive ? (
                                          <span className="text-[10px] text-emerald-400 font-medium">
                                            Active
                                          </span>
                                        ) : (
                                          <span className="text-[10px] text-slate-500 font-medium">
                                            Inactive
                                          </span>
                                        )}
                                      </td>
                                      {canManage && (
                                        <td className="py-2 px-3 text-right">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onEditVariant?.(product.id, v)
                                            }
                                            className="p-1 hover:bg-slate-700 text-slate-400 hover:text-white rounded transition"
                                            title="Edit variant"
                                          >
                                            <Edit2 className="w-3 h-3" />
                                          </button>
                                        </td>
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div>
            Showing{" "}
            <span className="text-white font-semibold">{products.length}</span>{" "}
            of <span className="text-white font-semibold">{total}</span> master
            products
          </div>

          <div className="flex items-center gap-2">
            <select
              value={limit}
              onChange={(e) => {
                setLimit(parseInt(e.target.value));
                setPage(1);
              }}
              className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200"
            >
              <option value={10}>10 per page</option>
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
            </select>

            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 disabled:opacity-40 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-2 font-medium">
              Page {page} of {Math.max(1, totalPages)}
            </span>

            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 disabled:opacity-40 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
