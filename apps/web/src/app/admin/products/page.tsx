"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/lib/auth-context";
import { SYSTEM_ROLES } from "@occd/config";
import {
  ShieldCheck,
  LogOut,
  ArrowLeft,
  Package,
  Plus,
  Tag,
  FolderPlus,
  User,
} from "lucide-react";
import { ProductListTable } from "@/components/products/ProductListTable";
import { ProductFormModal } from "@/components/products/ProductFormModal";
import { VariantFormModal } from "@/components/products/VariantFormModal";
import { CategoryBrandModal } from "@/components/products/CategoryBrandModal";
import { ProductDetailDto, VariantDto } from "@occd/contracts";

export default function AdminProductsPage() {
  const { user, logout } = useAuth();

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<ProductDetailDto | null>(null);

  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [variantProductId, setVariantProductId] = useState<string>("");
  const [variantToEdit, setVariantToEdit] = useState<VariantDto | null>(null);

  const [catBrandModal, setCatBrandModal] = useState<"category" | "brand" | null>(null);

  // Trigger table refresh after modifications
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = () => setRefreshKey((k) => k + 1);

  const handleCreateProduct = () => {
    setProductToEdit(null);
    setIsProductModalOpen(true);
  };

  const handleEditProduct = (prod: ProductDetailDto) => {
    setProductToEdit(prod);
    setIsProductModalOpen(true);
  };

  const handleAddVariant = (productId: string) => {
    setVariantProductId(productId);
    setVariantToEdit(null);
    setIsVariantModalOpen(true);
  };

  const handleEditVariant = (productId: string, variant: VariantDto) => {
    setVariantProductId(productId);
    setVariantToEdit(variant);
    setIsVariantModalOpen(true);
  };

  return (
    <ProtectedRoute allowedRoles={[SYSTEM_ROLES.SUPER_ADMIN]}>
      <div className="min-h-screen bg-slate-900 text-white flex flex-col">
        {/* Top Navbar */}
        <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 hover:text-white transition"
              title="Return to Admin Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center text-white font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">Mustefa Usman OCCD</div>
              <div className="text-[10px] text-red-400 font-bold uppercase tracking-wider">
                Master Catalog & Taxonomy
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.fullName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-400 font-bold">
                SUPER_ADMIN
              </span>
            </div>

            <button
              onClick={() => logout()}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-red-600 hover:text-white text-slate-300 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 p-6 sm:p-10 max-w-7xl mx-auto w-full space-y-6">
          {/* Header Banner & Primary Actions */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-800/40 border border-slate-700/60 rounded-3xl p-6 sm:p-8">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 text-red-400 text-xs font-semibold">
                <Package className="w-3.5 h-3.5" /> Global Master Catalog
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                Product Catalog & Master Data
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
                Define master beverage products, returnable glass (RGB) and PET packaging variants,
                units per crate conversion factors, and centralized wholesale pricing applicable across
                Bale Robe and Ginir distribution branches.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setCatBrandModal("category")}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition"
              >
                <FolderPlus className="w-3.5 h-3.5 text-red-400" />
                <span>+ Category</span>
              </button>

              <button
                type="button"
                onClick={() => setCatBrandModal("brand")}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition"
              >
                <Tag className="w-3.5 h-3.5 text-red-400" />
                <span>+ Brand</span>
              </button>

              <button
                type="button"
                onClick={handleCreateProduct}
                className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-red-600 hover:bg-red-500 text-white rounded-xl shadow-lg shadow-red-600/30 transition transform active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>New Product</span>
              </button>
            </div>
          </div>

          {/* Catalog Table */}
          <ProductListTable
            onEditProduct={handleEditProduct}
            onAddVariant={handleAddVariant}
            onEditVariant={handleEditVariant}
            refreshTrigger={refreshKey}
          />
        </main>
      </div>

      {/* Modals */}
      {isProductModalOpen && (
        <ProductFormModal
          isOpen={isProductModalOpen}
          productToEdit={productToEdit}
          onClose={() => setIsProductModalOpen(false)}
          onSuccess={() => {
            setIsProductModalOpen(false);
            refresh();
          }}
        />
      )}

      {isVariantModalOpen && (
        <VariantFormModal
          isOpen={isVariantModalOpen}
          productId={variantProductId}
          variantToEdit={variantToEdit}
          onClose={() => setIsVariantModalOpen(false)}
          onSuccess={() => {
            setIsVariantModalOpen(false);
            refresh();
          }}
        />
      )}

      {catBrandModal && (
        <CategoryBrandModal
          isOpen={Boolean(catBrandModal)}
          type={catBrandModal}
          onClose={() => setCatBrandModal(null)}
          onSuccess={() => {
            setCatBrandModal(null);
            refresh();
          }}
        />
      )}
    </ProtectedRoute>
  );
}
