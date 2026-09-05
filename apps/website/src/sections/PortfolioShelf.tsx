import React from "react";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PRODUCTS } from "@/data/products";

export function PortfolioShelf() {
  return (
    <section className="py-20 bg-slate-900 text-white relative overflow-hidden">
      {/* Decorative red arc accents */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-occd-red-600/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-10 w-80 h-80 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />

      <Container className="relative z-10 space-y-12">
        <SectionHeading
          badge="Complete Lineup"
          title="The Beverage Portfolio."
          highlight="Curated for Every Taste."
          subtitle="A continuous flow of globally celebrated sparkling drinks and local mountain mineral water, packaged for commercial velocity and consumer enjoyment."
          lightMode
        />

        {/* Horizontal Scrolling Shelf */}
        <div className="flex gap-6 overflow-x-auto pb-6 pt-2 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent snap-x snap-mandatory">
          {PRODUCTS.map((item) => (
            <div
              key={item.id}
              className="w-80 sm:w-88 shrink-0 rounded-3xl p-6 bg-slate-800/80 border border-slate-700/80 shadow-xl flex flex-col justify-between space-y-6 hover:border-slate-500 transition-all snap-center group"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full text-white"
                    style={{ backgroundColor: item.accentColor }}
                  >
                    {item.brand}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    {item.category}
                  </span>
                </div>

                <div className="h-32 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-center relative overflow-hidden group-hover:bg-slate-900 transition-colors">
                  <div
                    className="w-10 h-20 rounded-xl shadow-lg flex items-center justify-center text-[10px] font-extrabold text-white"
                    style={{ backgroundColor: item.accentColor }}
                  >
                    {item.brand.slice(0, 4)}
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-white group-hover:text-occd-red-400 transition-colors">
                    {item.name}
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {item.tagline}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-700/60 flex items-center justify-between">
                <div className="text-[11px] font-medium text-slate-300">
                  {item.sizes.join(", ")}
                </div>
                <a
                  href="#products"
                  className="text-xs font-bold text-occd-red-400 hover:text-white flex items-center gap-1 transition-colors"
                >
                  Details
                  <ArrowRight className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
