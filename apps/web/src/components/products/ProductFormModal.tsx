"use client";

import React, { useState, useEffect, useCallback } from "react";
import { X, PackagePlus, AlertCircle, Loader2, Plus, Layers } from "lucide-react";
import { fetchApi, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  ProductDetailDto,
  CategoryDto,
  BrandDto,
  PACKAGING_TYPES,
} from "@occd/contracts";
import {
  CANONICAL_PRODUCTS,
  STANDARD_VARIANT_PRESETS,
} from "@/lib/beverage-catalog-presets";
import { CategoryBrandModal } from "./CategoryBrandModal";

interface ProductFormModalProps {
  isOpen: boolean;
  inline?: boolean;
  productToEdit?: ProductDetailDto | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function ProductFormModal({
  isOpen,
  inline = true,
  productToEdit,
  onClose,
  onSuccess,
}: ProductFormModalProps) {
  const { accessToken } = useAuth();

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [brands, setBrands] = useState<BrandDto[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(false);

  // Preset state
  const [selectedProductPreset, setSelectedProductPreset] = useState("CUSTOM");

  // Form states
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Initial Variant state (create only)
  const [includeInitialVariant, setIncludeInitialVariant] = useState(false);
  const [variantSku, setVariantSku] = useState("");
  const [variantName, setVariantName] = useState("");
  const [variantSize, setVariantSize] = useState("300ml");
  const [variantPackaging, setVariantPackaging] = useState<string>("RGB");
  const [variantUnitsPerCrate, setVariantUnitsPerCrate] = useState(24);
  const [variantPrice, setVariantPrice] = useState("45.00");
  const [variantSupplierCode, setVariantSupplierCode] = useState("1030");
  const [variantVolumeMl, setVariantVolumeMl] = useState<number | string>(300);
  const [variantIsReturnable, setVariantIsReturnable] = useState(true);
  const [variantCrateDeposit, setVariantCrateDeposit] = useState("300.00");
  const [variantBottleDeposit, setVariantBottleDeposit] = useState("10.00");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Category/Brand quick add modals
  const [catBrandModal, setCatBrandModal] = useState<"category" | "brand" | null>(null);

  const isEditing = Boolean(productToEdit);

  const loadCategoriesAndBrands = useCallback(async () => {
    try {
      setLoadingMeta(true);
      const [cats, brs] = await Promise.all([
        fetchApi<CategoryDto[]>("/categories?isActive=true", {}, accessToken),
        fetchApi<BrandDto[]>("/brands?isActive=true", {}, accessToken),
      ]);
      setCategories(cats);
      setBrands(brs);

      if (!productToEdit) {
        if (cats.length > 0 && !categoryId) setCategoryId(cats[0].id);
        if (brs.length > 0 && !brandId) setBrandId(brs[0].id);
      }
    } catch {
      // Ignored for now
    } finally {
      setLoadingMeta(false);
    }
  }, [accessToken, categoryId, brandId, productToEdit]);

  useEffect(() => {
    if (isOpen) {
      loadCategoriesAndBrands();
    }
  }, [isOpen, loadCategoriesAndBrands]);

  useEffect(() => {
    if (productToEdit) {
      setCode(productToEdit.code);
      setName(productToEdit.name);
      setDescription(productToEdit.description || "");
      setCategoryId(productToEdit.categoryId);
      setBrandId(productToEdit.brandId);
      setIsActive(productToEdit.isActive);
      setIncludeInitialVariant(false);
    } else {
      setSelectedProductPreset("CUSTOM");
      setCode("");
      setName("");
      setDescription("");
      setIsActive(true);
      setIncludeInitialVariant(true);
      setVariantSku("CC-RGB-300");
      setVariantName("300ml Returnable Glass Bottle (24 btl/crate)");
      setVariantSize("300ml");
      setVariantPackaging("RGB");
      setVariantUnitsPerCrate(24);
      setVariantPrice("45.00");
      setVariantSupplierCode("1030");
      setVariantVolumeMl(300);
      setVariantIsReturnable(true);
      setVariantCrateDeposit("300.00");
      setVariantBottleDeposit("10.00");
    }
    setError(null);
  }, [productToEdit, isOpen]);

  const handleSelectProductPreset = (presetCode: string) => {
    setSelectedProductPreset(presetCode);
    if (presetCode === "CUSTOM") return;
    const preset = CANONICAL_PRODUCTS.find((p) => p.code === presetCode);
    if (!preset) return;

    setCode(preset.code);
    setName(preset.name);
    setDescription(preset.description);

    // Auto-match category
    const cat = categories.find(
      (c) =>
        c.code.toUpperCase() === preset.categoryCode.toUpperCase() ||
        c.name.toLowerCase().includes(preset.categoryCode.toLowerCase())
    );
    if (cat) setCategoryId(cat.id);

    // Auto-match brand
    const br = brands.find(
      (b) =>
        b.code.toUpperCase() === preset.brandCode.toUpperCase() ||
        b.name.toLowerCase().includes(preset.brandCode.toLowerCase())
    );
    if (br) setBrandId(br.id);

    // Auto-set initial variant from first preset variant
    if (preset.variants.length > 0) {
      const v = preset.variants[0];
      setIncludeInitialVariant(true);
      const prefix = preset.code.split("_")[0];
      setVariantSku(`${prefix}-${v.skuSuffix}`);
      setVariantName(v.name);
      setVariantPackaging(v.packagingType);
      setVariantSize(v.sizeVolume);
      setVariantUnitsPerCrate(v.unitsPerCrate);
      setVariantPrice(v.unitPrice);
      setVariantSupplierCode(v.supplierProductCode || "1030");
      setVariantVolumeMl(v.containerVolumeMl || 300);
      setVariantIsReturnable(v.isReturnable ?? (v.packagingType === "RGB"));
      setVariantCrateDeposit(v.crateDepositPrice || (v.packagingType === "RGB" ? "300.00" : "0.00"));
      setVariantBottleDeposit(v.bottleDepositPrice || (v.packagingType === "RGB" ? "10.00" : "0.00"));
    }
  };

  const handleSelectVariantPreset = (presetId: string) => {
    if (presetId === "CUSTOM") return;
    const preset = STANDARD_VARIANT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    setVariantPackaging(preset.packagingType);
    setVariantSize(preset.sizeVolume);
    setVariantUnitsPerCrate(preset.unitsPerCrate);
    setVariantPrice(preset.unitPrice);
    setVariantSupplierCode(preset.supplierProductCode || "");
    setVariantVolumeMl(preset.containerVolumeMl || 300);
    setVariantIsReturnable(preset.isReturnable);
    setVariantCrateDeposit(preset.crateDepositPrice);
    setVariantBottleDeposit(preset.bottleDepositPrice);
    const prefix = code ? code.split("_")[0] : "CC";
    setVariantSku(`${prefix}-${preset.skuCode}`);
    setVariantName(
      `${preset.sizeVolume} ${
        preset.packagingType === "RGB" ? "Returnable Glass Bottle" : "PET Plastic"
      } (${preset.unitsPerCrate} btl/crate)`
    );
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (isEditing && productToEdit) {
        await fetchApi(
          `/products/${productToEdit.id}`,
          {
            method: "PUT",
            body: JSON.stringify({
              name: name.trim(),
              description: description.trim() || undefined,
              categoryId,
              brandId,
              isActive,
            }),
          },
          accessToken
        );
      } else {
        const variantsPayload = includeInitialVariant && variantSku
          ? [
              {
                sku: variantSku.trim().toUpperCase(),
                name: variantName.trim() || `${name} ${variantSize}`,
                sizeVolume: variantSize.trim(),
                packagingType: variantPackaging.trim(),
                unitsPerCrate: Number(variantUnitsPerCrate),
                unitPrice: variantPrice.trim(),
                supplierProductCode: variantSupplierCode.trim() || undefined,
                containerVolumeMl: variantVolumeMl ? Number(variantVolumeMl) : undefined,
                isReturnable: variantIsReturnable,
                crateDepositPrice: variantIsReturnable ? variantCrateDeposit.trim() : "0.00",
                bottleDepositPrice: variantIsReturnable ? variantBottleDeposit.trim() : "0.00",
              },
            ]
          : undefined;

        await fetchApi(
          "/products",
          {
            method: "POST",
            body: JSON.stringify({
              code: code.trim().toUpperCase(),
              name: name.trim(),
              description: description.trim() || undefined,
              categoryId,
              brandId,
              variants: variantsPayload,
            }),
          },
          accessToken
        );
      }

      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to save product. Please check your inputs.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className={inline ? "bg-slate-900 border border-red-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-6 relative overflow-hidden transition-all duration-300" : "bg-slate-900 border border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 my-8"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />}
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-500/10 rounded-xl">
            <PackagePlus className="w-5 h-5 text-red-400" />
          </div>
          <div>
                <h2 className="text-lg font-bold text-white">
                  {isEditing ? "Edit Master Product" : "Create Master Product"}
                </h2>
                <p className="text-xs text-slate-400">
                  {isEditing
                    ? `Updating specification for code: ${productToEdit?.code}`
                    : "Centralized catalog record accessible across all distribution branches"}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 text-xs bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isEditing && (
              <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-red-500/30 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-red-400">
                    ⚡ Standard Coca-Cola & Ambo Product Preset
                  </label>
                  <span className="text-[10px] text-slate-400">Auto-fills code, name, category, brand & SKU</span>
                </div>
                <select
                  value={selectedProductPreset}
                  onChange={(e) => handleSelectProductPreset(e.target.value)}
                  className="w-full bg-slate-900 border border-red-500/40 focus:border-red-500 rounded-xl px-3 py-2 text-xs text-white font-medium outline-none transition"
                >
                  <option value="CUSTOM">Custom / Other Beverage Product...</option>
                  {CANONICAL_PRODUCTS.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} ({p.code}) — {p.variants.length} packaging options
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Product Code (Slug, e.g. COCA_ORIG, AMBO_NAT)
                </label>
                <input
                  type="text"
                  required
                  disabled={isEditing}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. COCA_ORIG or AMBO_NAT"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Coca-Cola Original Taste or Ambo Wuha"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
                />
              </div>
            </div>

            {/* Category & Brand Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-300">Category</label>
                  <button
                    type="button"
                    onClick={() => setCatBrandModal("category")}
                    className="text-[10px] text-red-400 hover:text-red-300 flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" /> New
                  </button>
                </div>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={loadingMeta}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                >
                  <option value="" disabled>
                    Select Category
                  </option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-300">Brand</label>
                  <button
                    type="button"
                    onClick={() => setCatBrandModal("brand")}
                    className="text-[10px] text-red-400 hover:text-red-300 flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" /> New
                  </button>
                </div>
                <select
                  required
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                  disabled={loadingMeta}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                >
                  <option value="" disabled>
                    Select Brand
                  </option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Description (Optional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Iconic sparkling beverage bottled by East Africa Bottling S.C. or Ambo Mineral Water S.C."
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
              />
            </div>

            {isEditing && (
              <div className="flex items-center gap-3 pt-2">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                  <span className="ml-2.5 text-xs font-semibold text-slate-300">
                    {isActive ? "Product Active" : "Product Inactive (Deactivated)"}
                  </span>
                </label>
              </div>
            )}

            {/* Initial Variant Section (Only when creating) */}
            {!isEditing && (
              <div className="border border-slate-800 bg-slate-950/40 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold text-slate-200">
                      Initial Packaging Variant (SKU)
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeInitialVariant}
                      onChange={(e) => setIncludeInitialVariant(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-7 h-4 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
                  </label>
                </div>

                {includeInitialVariant && (
                  <div className="space-y-3 pt-2">
                    {/* Quick Package Preset dropdown */}
                    <div className="bg-slate-900/90 p-2.5 rounded-xl border border-amber-500/20">
                      <label className="block text-[11px] font-bold text-amber-300 mb-1">
                        ⚡ Quick Packaging Preset
                      </label>
                      <select
                        onChange={(e) => handleSelectVariantPreset(e.target.value)}
                        defaultValue="CUSTOM"
                        className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                      >
                        <option value="CUSTOM">Custom Packaging Selection...</option>
                        {STANDARD_VARIANT_PRESETS.map((vp) => (
                          <option key={vp.id} value={vp.id}>
                            {vp.label} — {vp.unitPrice} ETB ({vp.cratePrice} ETB/crate)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          SKU (e.g. CC-RGB-300, AMBO-RGB-500)
                        </label>
                        <input
                          type="text"
                          required={includeInitialVariant}
                          value={variantSku}
                          onChange={(e) => setVariantSku(e.target.value.toUpperCase())}
                          placeholder="e.g. CC-RGB-300"
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Packaging Type
                        </label>
                        <select
                          value={variantPackaging}
                          onChange={(e) => setVariantPackaging(e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                        >
                          {Object.entries(PACKAGING_TYPES).map(([k, v]) => (
                            <option key={k} value={v}>
                              {v} ({k})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Supplier Product Code (EABSC)
                        </label>
                        <input
                          type="text"
                          value={variantSupplierCode}
                          onChange={(e) => setVariantSupplierCode(e.target.value)}
                          placeholder="e.g. 1030, 4769"
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Volume (ml)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={variantVolumeMl}
                          onChange={(e) => setVariantVolumeMl(e.target.value)}
                          placeholder="300"
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    {/* Returnable Packaging toggle */}
                    <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-300">Returnable RGB Packaging</span>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={variantIsReturnable}
                            onChange={(e) => setVariantIsReturnable(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4 bg-slate-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
                        </label>
                      </div>
                      {variantIsReturnable && (
                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
                          <div>
                            <label className="block text-[10px] text-amber-300 mb-0.5">Crate Deposit (ETB)</label>
                            <input
                              type="text"
                              value={variantCrateDeposit}
                              onChange={(e) => setVariantCrateDeposit(e.target.value)}
                              className="w-full bg-slate-950 border border-amber-500/40 rounded px-2 py-1 text-xs text-white font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-amber-300 mb-0.5">Bottle Deposit (ETB)</label>
                            <input
                              type="text"
                              value={variantBottleDeposit}
                              onChange={(e) => setVariantBottleDeposit(e.target.value)}
                              className="w-full bg-slate-950 border border-amber-500/40 rounded px-2 py-1 text-xs text-white font-mono"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Size / Volume
                        </label>
                        <input
                          type="text"
                          required={includeInitialVariant}
                          value={variantSize}
                          onChange={(e) => setVariantSize(e.target.value)}
                          placeholder="e.g. 300ml, 500ml, 1.5L"
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Units / Crate
                        </label>
                        <input
                          type="number"
                          min={1}
                          required={includeInitialVariant}
                          value={variantUnitsPerCrate}
                          onChange={(e) => setVariantUnitsPerCrate(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Unit Price (ETB)
                        </label>
                        <input
                          type="text"
                          required={includeInitialVariant}
                          value={variantPrice}
                          onChange={(e) => setVariantPrice(e.target.value)}
                          placeholder="e.g. 45.00"
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl shadow-lg shadow-red-600/20 transition disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isEditing ? "Save Changes" : "Create Product"}</span>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
          {content}
        </div>
      )}

      {/* Category / Brand Creation */}
      {catBrandModal && (
        <CategoryBrandModal
          isOpen={Boolean(catBrandModal)}
          type={catBrandModal}
          onClose={() => setCatBrandModal(null)}
          onSuccess={() => {
            loadCategoriesAndBrands();
            setCatBrandModal(null);
          }}
        />
      )}
    </>
  );
}
