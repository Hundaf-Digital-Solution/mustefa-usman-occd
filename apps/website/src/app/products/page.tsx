import React from "react";
import Link from "next/link";
import { Navbar } from "@/components/navigation/Navbar";
import { Footer } from "@/components/footer/Footer";
import { BrandMarquee } from "@/components/ui/BrandMarquee";
import { ProductShowcase } from "@/sections/ProductShowcase";
import { PlayfulBeverageChiller } from "@/components/ui/PlayfulBeverageChiller";
import { PackagingSection } from "@/sections/PackagingSection";
import { PortfolioShelf } from "@/sections/PortfolioShelf";
import { Container } from "@/components/ui/Container";
import { Sparkles, ArrowRight, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Beverage Products & Portfolio | Mustefa Usman OCCD",
  description:
    "Explore the authorized Coca-Cola, Sprite, Fanta, and Ambo Mineral Water portfolio distributed by Mustefa Usman OCCD in Bale Robe and Ginir.",
};

export default function ProductsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-brand-red selection:text-white">
      <Navbar />

      <main className="flex-1 pt-24">
        {/* Products Page Header Banner */}
        <section className="relative py-20 md:py-28 bg-brand-red text-white overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div
              className="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-20"
              style={{ backgroundImage: "url('/images/hero-community.jpg')" }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-red via-brand-red/95 to-brand-red/85" />
          </div>

          <Container className="relative z-10 text-center max-w-4xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold uppercase tracking-wider backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Certified Beverage Lineup</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Iconic Beverages.{" "}
              <span className="text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.6)]">
                Ice-Cold & Factory Fresh.
              </span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-white/90 max-w-2xl mx-auto leading-relaxed font-medium">
              From global favorites to Ethiopia’s timeless highland sparkling
              mineral water, explore our full distribution lineup available in
              returnable glass and versatile PET packs.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/contact"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white text-brand-red hover:bg-slate-100 rounded-full h-14 px-8 text-base font-bold shadow-xl hover:scale-105 transition-all"
              >
                <span>Order Beverage Crates</span>
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </Container>
        </section>

        {/* Brand Marquee */}
        <BrandMarquee />

        {/* Signature 3-Card Showcase & Full Brand Browser */}
        <ProductShowcase />

        {/* Playful Interactive Beverage Chiller */}
        <PlayfulBeverageChiller />

        {/* Complete Lineup Shelf */}
        <PortfolioShelf />

        {/* Packaging Formats & Returnable Bottle Policy */}
        <PackagingSection />

        {/* Quality Guarantee Call to Action */}
        <section className="py-20 bg-slate-900 text-white text-center">
          <Container className="space-y-6 max-w-3xl mx-auto">
            <div className="w-12 h-12 rounded-full bg-brand-red/20 text-brand-red mx-auto flex items-center justify-center border border-brand-red/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
              100% Factory Direct Quality Guarantee
            </h2>
            <p className="text-slate-300 text-base leading-relaxed">
              Every crate delivered by Mustefa Usman OCCD comes directly from
              authorized regional bottling plants with complete batch
              verification, sealed carbonation, and proper pallet handling.
            </p>
            <div className="pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 bg-brand-red text-white hover:bg-brand-red-hover rounded-full h-14 px-9 text-base font-bold shadow-xl hover:scale-105 transition-all"
              >
                <span>Request Wholesale Catalog</span>
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </Container>
        </section>
      </main>

      <Footer />
    </div>
  );
}
