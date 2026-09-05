import React from "react";
import { Warehouse, Truck, ShoppingCart, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function GallerySection() {
  const ITEMS = [
    {
      title: "Warehouse Pallet Staging",
      category: "Bale Robe Depot",
      desc: "Stacked crates ready for early-morning fleet loading and route dispatch.",
      icon: Warehouse,
      gradient: "from-slate-900 via-slate-800 to-occd-burgundy",
    },
    {
      title: "Fleet Route Dispatch",
      category: "Mobile Delivery",
      desc: "Dedicated route delivery vehicles in transit to partner retail locations.",
      icon: Truck,
      gradient: "from-occd-red-700 via-occd-red-600 to-rose-950",
    },
    {
      title: "Returnable Glass Crates",
      category: "RGB Closed Loop",
      desc: "Standardized 24-bottle returnable glass crates verified for bottle integrity.",
      icon: ShieldCheck,
      gradient: "from-slate-900 via-emerald-950 to-slate-900",
    },
    {
      title: "Retailer Replenishment",
      category: "Storefront Delivery",
      desc: "Direct-store delivery replenishing neighborhood kiosks, grocers, and cafes.",
      icon: ShoppingCart,
      gradient: "from-amber-950 via-slate-900 to-slate-900",
    },
  ];

  return (
    <section className="py-20 sm:py-28 bg-slate-900 text-white relative overflow-hidden">
      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Behind The Scenes"
          title="Logistics in Motion."
          highlight="Our Operations in Pictures."
          subtitle="A glimpse into the daily rhythm of warehouse intake, pallet staging, vehicle loading, and storefront delivery across the Bale Highlands."
          lightMode
        />

        {/* 4 Editorial Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="group relative rounded-3xl overflow-hidden border border-slate-700/80 bg-slate-800 shadow-xl flex flex-col justify-between h-80 p-6 hover:border-occd-red-500/80 transition-all duration-300"
              >
                {/* Background artistic gradient */}
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${item.gradient} opacity-90 group-hover:opacity-100 transition-opacity`}
                />

                {/* Subtle pattern overlay */}
                <div className="absolute inset-0 bg-dot-pattern-light opacity-30 pointer-events-none" />

                {/* Top Badge */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-black/40 text-white border border-white/15 backdrop-blur-sm">
                    {item.category}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-sm flex items-center justify-center text-white">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                {/* Bottom Content */}
                <div className="relative z-10 space-y-2">
                  <h3 className="text-lg font-bold text-white group-hover:text-occd-red-300 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
