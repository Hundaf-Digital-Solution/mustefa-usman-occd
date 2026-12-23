"use client";

import React, { useEffect } from "react";
import { X, CheckCircle2, Package, Sparkles, ArrowRight } from "lucide-react";
import { Product } from "@/data/products";

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductModal({ product, onClose }: ProductModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (product) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [product, onClose]);

  if (!product) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-title"
      >
        {/* Modal Header */}
        <div
          className="relative p-6 sm:p-8 text-white flex items-start justify-between overflow-hidden"
          style={{ backgroundColor: product.accentColor }}
        >
          {/* Subtle decorative circles */}
          <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-black/10 blur-xl pointer-events-none" />

          <div className="relative z-10 space-y-2 pr-12">
            <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-black/20 text-white backdrop-blur-sm">
              {product.brand} • {product.category}
            </span>
            <h3
              id="product-title"
              className="text-2xl sm:text-3xl font-extrabold tracking-tight"
            >
              {product.name}
            </h3>
            <p className="text-sm sm:text-base text-white/90 font-medium">
              {product.tagline}
            </p>
          </div>

          <button
            onClick={onClose}
            className="relative z-10 p-2 rounded-full bg-black/20 hover:bg-black/40 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-white"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
          {/* Description */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Product Overview
            </h4>
            <p className="text-slate-700 leading-relaxed text-sm sm:text-base">
              {product.description}
            </p>
          </div>

          {/* Variants & Sizes Table */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-occd-red-500" />
              Available Formats & Packaging Sizes
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {product.variants.map((v, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 flex items-center justify-between hover:border-slate-200 transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      {v.size}
                      {v.popular && (
                        <span className="text-[10px] uppercase font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                          High Demand
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{v.packaging}</div>
                  </div>
                  {v.crateBottles && (
                    <div className="text-right text-xs font-semibold text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                      {v.crateBottles} / crate
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Serving Notes */}
          <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-100/80 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-900 leading-relaxed">
              <span className="font-bold">Serving & Storage:</span>{" "}
              {product.servingSuggestion}
            </div>
          </div>

          {/* Distribution Callout */}
          <div className="p-4 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <div className="text-sm font-bold flex items-center justify-center sm:justify-start gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Active Inventory at Bale Robe & Ginir Hubs
              </div>
              <div className="text-xs text-slate-400">
                Available for mobile delivery dispatch and warehouse counter
                purchase.
              </div>
            </div>

            <a
              href="#contact"
              onClick={onClose}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-occd-red-500 hover:bg-occd-red-600 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-md hover:shadow-lg shrink-0"
            >
              Order for Retail
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
