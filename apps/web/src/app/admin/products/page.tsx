"use client";

import React, { useState } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { SYSTEM_ROLES } from "@occd/config";
import {
  Package,
  Plus,
  Tag,
  FolderPlus,
} from "lucide-react";
import { ProductListTable } from "@/components/products/ProductListTable";
import { ProductFormModal } from "@/components/products/ProductFormModal";
import { VariantFormModal } from "@/components/products/VariantFormModal";
import { CategoryBrandModal } from "@/components/products/CategoryBrandModal";
import { ProductDetailDto, VariantDto } from "@occd/contracts";

export default function AdminProductsPage() {
  // On-page action states
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<ProductDetailDto | null>(null);

  const [isVariantFormOpen, setIsVariantFormOpen] = useState(false);
  const [variantProductId, setVariantProductId] = useState<string>("");
  const [variantToEdit, setVariantToEdit] = useState<VariantDto | null>(null);

  const [catBrandType, setCatBrandType] = useState<"category" | "brand" | null>(null);

  // Trigger table refresh after modifications
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = () => setRefreshKey((k) => k + 1);

  const handleCreateProduct = () => {
    setProductToEdit(null);
    setIsVariantFormOpen(false);
    setCatBrandType(null);
    setIsProductFormOpen(true);
  };

  const handleEditProduct = (prod: ProductDetailDto) => {
    setProductToEdit(prod);
    setIsVariantFormOpen(false);
    setCatBrandType(null);
    setIsProductFormOpen(true);
  };

  const handleAddVariant = (productId: string) => {
    setVariantProductId(productId);
    setVariantToEdit(null);
    setIsProductFormOpen(false);
    setCatBrandType(null);
    setIsVariantFormOpen(true);
  };

  const handleEditVariant = (productId: string, variant: VariantDto) => {
    setVariantProductId(productId);
    setVariantToEdit(variant);
    setIsProductFormOpen(false);
    setCatBrandType(null);
    setIsVariantFormOpen(true);
  };

  const topActions = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setIsProductFormOpen(false);
          setIsVariantFormOpen(false);
          setCatBrandType("category");
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700/60 transition"
      >
        <FolderPlus className="w-3.5 h-3.5 text-red-400" />
        <span>+ Category</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setIsProductFormOpen(false);
          setIsVariantFormOpen(false);
          setCatBrandType("brand");
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700/60 transition"
      >
        <Tag className="w-3.5 h-3.5 text-red-400" />
        <span>+ Brand</span>
      </button>

      <button
        type="button"
        onClick={handleCreateProduct}
        className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 text-white rounded-xl shadow-lg shadow-red-900/30 transition transform active:scale-95"
      >
        <Plus className="w-4 h-4" />
        <span>New Product</span>
      </button>
    </div>
  );

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <AppShell
        title="Products & Master Taxonomy"
        subtitle="Beverage brands, returnable glass bottles, crate conversion, and centralized pricing"
        actions={topActions}
      >
        <div className="space-y-6">
          {/* Header Info Banner */}
          <div className="bg-slate-900/70 border border-slate-800/80 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center text-red-400">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Centralized Master Catalog</h2>
                <p className="text-xs text-slate-400">
                  Products defined here are immediately accessible for inventory intake and sales across Bale Robe and Ginir depots.
                </p>
              </div>
            </div>
          </div>

          {/* On-Page Embedded Product Form Panel */}
          {isProductFormOpen && (
            <ProductFormModal
              isOpen={isProductFormOpen}
              inline={true}
              productToEdit={productToEdit}
              onClose={() => setIsProductFormOpen(false)}
              onSuccess={() => {
                setIsProductFormOpen(false);
                refresh();
              }}
            />
          )}

          {/* On-Page Embedded Variant Form Panel */}
          {isVariantFormOpen && (
            <VariantFormModal
              isOpen={isVariantFormOpen}
              inline={true}
              productId={variantProductId}
              variantToEdit={variantToEdit}
              onClose={() => setIsVariantFormOpen(false)}
              onSuccess={() => {
                setIsVariantFormOpen(false);
                refresh();
              }}
            />
          )}

          {/* On-Page Embedded Category/Brand Form Panel */}
          {catBrandType && (
            <CategoryBrandModal
              isOpen={Boolean(catBrandType)}
              inline={true}
              type={catBrandType}
              onClose={() => setCatBrandType(null)}
              onSuccess={() => {
                setCatBrandType(null);
                refresh();
              }}
            />
          )}

          {/* Catalog Data Table */}
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl">
            <ProductListTable
              onEditProduct={handleEditProduct}
              onAddVariant={handleAddVariant}
              onEditVariant={handleEditVariant}
              refreshTrigger={refreshKey}
            />
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
