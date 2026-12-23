"use client";

import React, { useState } from "react";
import { Sparkles, ArrowRight, Droplets, Eye } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ProductModal } from "@/components/ui/ProductModal";
import {
  PRODUCTS,
  BRAND_FILTERS,
  Product,
  BeverageBrand,
} from "@/data/products";

export function ProductShowcase() {
  const [selectedBrand, setSelectedBrand] = useState<BeverageBrand | "ALL">(
    "ALL",
  );
  const [activeModalProduct, setActiveModalProduct] = useState<Product | null>(
    null,
  );

  const filteredProducts =
    selectedBrand === "ALL"
      ? PRODUCTS
      : PRODUCTS.filter((p) => p.brand === selectedBrand);

  // Top 3 featured flagship products for the familysacco overlapping cards
  const spriteProduct =
    PRODUCTS.find((p) => p.id === "sprite-300-rgb") || PRODUCTS[2];
  const cokeProduct =
    PRODUCTS.find((p) => p.id === "coke-300-rgb") || PRODUCTS[0];
  const amboProduct =
    PRODUCTS.find((p) => p.id === "ambo-330-rgb") || PRODUCTS[4];

  return (
    <section
      id="products"
      className="py-20 sm:py-28 bg-white relative overflow-hidden"
    >
      {/* Decorative background radial glows */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] h-[550px] bg-red-50/60 rounded-full blur-[140px] pointer-events-none" />

      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Iconic Beverage Portfolio"
          title="Refreshing Every Occasion."
          highlight="Loved Globally. Delivered Locally."
          subtitle="Explore the authorized portfolio distributed across Bale Robe, Ginir, and Southwest Oromia. Available in classic returnable glass bottles and versatile PET formats."
        />

        {/* --- SIGNATURE FAMILYSACCO OVERLAPPING 3-CARD SHOWCASE --- */}
        <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-0 h-auto md:h-[680px] relative py-6 md:py-0">
          {/* Card 1: Left Card (Sprite / Citrus) */}
          <div
            onClick={() => setActiveModalProduct(spriteProduct)}
            className="relative w-full md:w-[350px] rounded-[2.5rem] overflow-hidden group transition-all duration-500 ease-out hover:scale-[1.02] cursor-pointer shadow-xl h-[320px] md:h-[550px] z-10 opacity-95 hover:opacity-100 bg-gradient-to-b from-emerald-600 to-teal-800 border-2 border-emerald-400/30"
          >
            {/* Background Texture & Bubbles */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/20 via-transparent to-black/40" />
            <div className="absolute top-8 right-8 w-16 h-16 rounded-full bg-white/10 blur-xl animate-pulse" />
            <div className="absolute bottom-24 left-6 w-3 h-3 rounded-full bg-white/40 animate-bubble-1" />
            <div className="absolute bottom-16 right-10 w-4 h-4 rounded-full bg-white/30 animate-bubble-2" />

            {/* Content */}
            <div className="relative h-full flex flex-col p-8 sm:p-9 text-white justify-between">
              {/* Top pill badge */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-widest px-3.5 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30">
                  Lemon-Lime Zest
                </span>
                <span className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-emerald-200" />
                </span>
              </div>

              {/* Title & Preview */}
              <div className="text-center mt-auto mb-8">
                <div className="inline-block mb-3 px-3 py-1 rounded-full bg-emerald-500/40 text-xs font-bold uppercase tracking-wider text-emerald-100">
                  Sprite • RGB & PET
                </div>
                <h3 className="text-3xl sm:text-4xl font-black mb-2 drop-shadow-md">
                  Sprite
                </h3>
                <p className="text-sm text-emerald-100/90 font-medium line-clamp-2 max-w-xs mx-auto">
                  100% natural lemon-lime flavor with a crisp, cut-through fizz
                  that instantly revitalizes.
                </p>
              </div>

              {/* Action Button */}
              <div className="flex justify-center">
                <button
                  type="button"
                  className="rounded-full px-8 py-3.5 bg-white/20 border border-white/50 backdrop-blur-md text-white font-bold text-sm uppercase tracking-wider hover:bg-white hover:text-emerald-900 transition-all shadow-md group-hover:scale-105"
                >
                  Explore Details
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Center Featured Card (Coca-Cola - Elevated & Overlapping) */}
          <div
            onClick={() => setActiveModalProduct(cokeProduct)}
            className="relative w-full md:w-[370px] rounded-[2.5rem] overflow-hidden group transition-all duration-500 ease-out hover:scale-[1.03] cursor-pointer shadow-2xl h-[360px] md:h-[650px] z-20 md:mx-[-30px] opacity-100 bg-gradient-to-b from-brand-red via-red-600 to-rose-950 border-4 border-white shadow-red-600/30"
          >
            {/* Background Texture & Floating Bubbles */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/25 via-transparent to-black/50" />
            <div className="absolute top-12 right-12 w-24 h-24 rounded-full bg-white/15 blur-2xl animate-pulse" />
            <div className="absolute bottom-28 left-8 w-4 h-4 rounded-full bg-white/50 animate-bubble-1" />
            <div className="absolute bottom-20 right-12 w-5 h-5 rounded-full bg-white/40 animate-bubble-3" />
            <div className="absolute top-36 left-8 w-3 h-3 rounded-full bg-white/40 animate-bubble-2" />

            {/* Center Card Content */}
            <div className="relative h-full flex flex-col p-8 sm:p-10 text-white justify-between">
              {/* Top pill badge */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-widest px-4 py-1.5 rounded-full bg-white text-brand-red shadow-lg">
                  ★ Flagship Favorite
                </span>
                <span className="px-3 py-1 rounded-full bg-black/30 backdrop-blur-md text-[11px] font-bold text-white border border-white/20">
                  Returnable Glass
                </span>
              </div>

              {/* Title & Preview */}
              <div className="text-center mt-auto mb-10 space-y-3">
                <div className="inline-block px-3.5 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-black uppercase tracking-widest text-white border border-white/30">
                  The Original Refreshment
                </div>
                <h3 className="text-4xl sm:text-5xl font-black drop-shadow-lg text-white">
                  Coca-Cola
                </h3>
                <p className="text-sm sm:text-base text-red-50 font-medium max-w-xs mx-auto leading-relaxed">
                  The timeless, ice-cold taste that connects generations.
                  Authorized direct dispatch across all Bale routes.
                </p>
              </div>

              {/* Action Button */}
              <div className="flex justify-center">
                <button
                  type="button"
                  className="rounded-full px-9 py-4 bg-white text-brand-red hover:bg-red-50 font-black text-sm uppercase tracking-wider shadow-2xl transition-all group-hover:scale-105 flex items-center gap-2"
                >
                  <span>Order Coca-Cola Crates</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Card 3: Right Card (Ambo Mineral Water / Ethiopian Heritage) */}
          <div
            onClick={() => setActiveModalProduct(amboProduct)}
            className="relative w-full md:w-[350px] rounded-[2.5rem] overflow-hidden group transition-all duration-500 ease-out hover:scale-[1.02] cursor-pointer shadow-xl h-[320px] md:h-[550px] z-10 opacity-95 hover:opacity-100 bg-gradient-to-b from-cyan-600 to-sky-900 border-2 border-cyan-400/30"
          >
            {/* Background Texture & Bubbles */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/20 via-transparent to-black/40" />
            <div className="absolute top-8 left-8 w-16 h-16 rounded-full bg-white/10 blur-xl animate-pulse" />
            <div className="absolute bottom-24 right-6 w-3 h-3 rounded-full bg-white/40 animate-bubble-1" />
            <div className="absolute bottom-14 left-8 w-4 h-4 rounded-full bg-white/30 animate-bubble-2" />

            {/* Content */}
            <div className="relative h-full flex flex-col p-8 sm:p-9 text-white justify-between">
              {/* Top pill badge */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-widest px-3.5 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30">
                  Naturally Sparkling
                </span>
                <span className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center">
                  <Droplets className="w-4 h-4 text-cyan-200" />
                </span>
              </div>

              {/* Title & Preview */}
              <div className="text-center mt-auto mb-8">
                <div className="inline-block mb-3 px-3 py-1 rounded-full bg-cyan-500/40 text-xs font-bold uppercase tracking-wider text-cyan-100">
                  Ambo Mineral Water
                </div>
                <h3 className="text-3xl sm:text-4xl font-black mb-2 drop-shadow-md">
                  Ambo Wuha
                </h3>
                <p className="text-sm text-cyan-100/90 font-medium line-clamp-2 max-w-xs mx-auto">
                  Ethiopia’s legendary naturally carbonated mineral water,
                  sourced from volcanic springs and bottled to perfection.
                </p>
              </div>

              {/* Action Button */}
              <div className="flex justify-center">
                <button
                  type="button"
                  className="rounded-full px-8 py-3.5 bg-white/20 border border-white/50 backdrop-blur-md text-white font-bold text-sm uppercase tracking-wider hover:bg-white hover:text-cyan-900 transition-all shadow-md group-hover:scale-105"
                >
                  Explore Details
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* --- FULL LINEUP BROWSER WITH BRAND FILTER TABS --- */}
        <div className="space-y-8 pt-10">
          <div className="text-center space-y-3">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Browse the Complete Lineup
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Select a brand filter below to view all available SKU sizes,
              packaging formats, and pallet volume specifications.
            </p>
          </div>

          {/* Brand Filter Tabs */}
          <div className="flex items-center justify-center flex-wrap gap-2.5">
            {BRAND_FILTERS.map((tab) => {
              const isSelected = selectedBrand === tab.value;
              return (
                <button
                  key={tab.value}
                  onClick={() => setSelectedBrand(tab.value)}
                  className={`px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all focus:outline-none ${
                    isSelected
                      ? "bg-brand-red text-white shadow-md shadow-brand-red/25 scale-105"
                      : "bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Products Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 pt-4">
            {filteredProducts.map((product) => {
              return (
                <div
                  key={product.id}
                  onClick={() => setActiveModalProduct(product)}
                  className="group relative rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between cursor-pointer overflow-hidden"
                >
                  {/* Brand Color Top Gradient Bar */}
                  <div
                    className="absolute top-0 left-0 right-0 h-2 transition-all duration-300 group-hover:h-3"
                    style={{ backgroundColor: product.accentColor }}
                  />

                  <div className="space-y-4">
                    {/* Top Row */}
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className="text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full text-white shadow-sm"
                        style={{ backgroundColor: product.accentColor }}
                      >
                        {product.brand}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {product.category}
                      </span>
                    </div>

                    {/* Bottle Silhouette & Card Graphic Motif */}
                    <div
                      className={`relative w-full h-44 rounded-2xl flex items-center justify-center overflow-hidden transition-colors duration-300 ${product.accentBg}`}
                    >
                      {/* Stylized bottle silhouette */}
                      <div className="relative flex flex-col items-center justify-center p-4">
                        <div
                          className="w-5 h-2 rounded-t-sm shadow-sm"
                          style={{ backgroundColor: product.accentColor }}
                        />
                        <div
                          className="w-4 h-6 border-x border-white/60"
                          style={{
                            backgroundColor: product.accentColor,
                            opacity: 0.85,
                          }}
                        />
                        <div
                          className="w-12 h-24 rounded-2xl flex items-center justify-center text-white font-extrabold text-[10px] text-center p-1 shadow-md"
                          style={{ backgroundColor: product.accentColor }}
                        >
                          {product.name.slice(0, 10)}
                        </div>
                      </div>

                      {/* Hover eye overlay */}
                      <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white gap-2 font-bold text-xs uppercase tracking-wider backdrop-blur-xs">
                        <Eye className="w-4 h-4" />
                        <span>View Specs</span>
                      </div>
                    </div>

                    {/* Title & Tagline */}
                    <div>
                      <h4 className="text-lg font-bold text-slate-900 group-hover:text-brand-red transition-colors">
                        {product.name}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mt-1">
                        {product.tagline}
                      </p>
                    </div>
                  </div>

                  {/* Card Bottom Meta */}
                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">
                      {product.sizes.join(" • ")}
                    </span>
                    <span className="font-bold text-brand-red flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      Details →
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Container>

      {/* Product Specification Modal */}
      {activeModalProduct && (
        <ProductModal
          product={activeModalProduct}
          onClose={() => setActiveModalProduct(null)}
        />
      )}
    </section>
  );
}
