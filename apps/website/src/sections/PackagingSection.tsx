import React from "react";
import { Recycle, Check, Layers } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PACKAGING_SIZES_INFO } from "@/data/products";

export function PackagingSection() {
  return (
    <section
      id="packaging"
      className="py-20 sm:py-28 bg-slate-50 relative overflow-hidden"
    >
      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Sizes & Formats"
          title="Different Moments."
          highlight="Different Sizes."
          subtitle="Engineered for diverse consumer settings — from single-serve dine-in glass bottles to portable PET and high-volume family celebrations."
        />

        {/* 4 Packaging Formats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {PACKAGING_SIZES_INFO.map((item, idx) => (
            <div
              key={idx}
              className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-sm hover:shadow-lg hover:border-occd-red-200 transition-all flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                {/* Size Badge */}
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-black text-slate-900 tracking-tight">
                    {item.size}
                  </span>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-red-50 text-occd-red-600 border border-red-100">
                    {item.badge}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-base font-bold text-slate-900">
                    {item.format}
                  </h4>
                  <div className="text-xs font-semibold text-occd-red-500">
                    {item.category}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed pt-1">
                    {item.description}
                  </p>
                </div>
              </div>

              {/* Format Benefit Bullet */}
              <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Full crate distribution available</span>
              </div>
            </div>
          ))}
        </div>

        {/* Glass vs PET Explainer Banner */}
        <div className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
              <Recycle className="w-3.5 h-3.5" />
              Circular Bottle Economy
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900">
              Returnable Glass Bottle (RGB) Crates
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Our 350ml and 500ml glass lines operate on an authorized
              deposit-and-exchange system. We dispatch fresh crates and collect
              empty bottles during each delivery run, maintaining hygiene and
              sustainable operations.
            </p>
          </div>

          <div className="space-y-3 md:border-l md:border-slate-200 md:pl-8">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
              <Layers className="w-3.5 h-3.5" />
              Flexible Convenience
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900">
              PET On-The-Go & Family Bottles
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Lightweight, resealable PET bottles in 500ml, 1L, 1.5L, and 2L
              formats provide convenience for commuters, travelers, households,
              and high-turnover direct retail sales with zero deposit
              requirements.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
