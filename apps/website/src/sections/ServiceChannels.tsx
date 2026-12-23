import React from "react";
import { Truck, Store, ArrowRight, CheckCircle2 } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function ServiceChannels() {
  return (
    <section
      id="operations"
      className="py-20 sm:py-28 bg-slate-50 relative overflow-hidden"
    >
      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Two Core Sales Channels"
          title="How We Serve Our Markets."
          highlight="Two Powerful Distribution Pathways."
          subtitle="Designed to provide maximum commercial flexibility — whether you need scheduled doorstep vehicle delivery or immediate bulk collection from our branch warehouse counters."
        />

        {/* 2 Interactive Channel Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Channel 01: Vehicle Mobile Distribution */}
          <div className="p-8 sm:p-10 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-xl hover:border-occd-red-300 transition-all flex flex-col justify-between space-y-8 group">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-red-50 text-occd-red-600 border border-red-100">
                  Channel 01
                </span>
                <div className="w-12 h-12 rounded-2xl bg-red-50 text-occd-red-500 group-hover:bg-occd-red-500 group-hover:text-white flex items-center justify-center transition-colors">
                  <Truck className="w-6 h-6" />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 group-hover:text-occd-red-600 transition-colors">
                  Vehicle Mobile Sales & Direct Delivery
                </h3>
                <p className="text-xs font-semibold text-occd-red-500 uppercase tracking-wider">
                  Branch Warehouse → Vehicle Loading → Route Driver → Retailer
                  Doorstep
                </p>
                <p className="text-sm text-slate-600 leading-relaxed pt-2">
                  Our delivery fleet visits designated retailer routes according
                  to structured delivery cycles. Store owners save time and
                  transport costs while securing genuine product crates and
                  seamless empty glass returns directly at their storefront.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="flex items-center gap-2.5 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    Doorstep delivery for grocery stores, supermarkets, and
                    hotels
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Instant empty glass bottle (RGB) crate exchange</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    Digital and cash receipt issuance with daily audit
                    verification
                  </span>
                </div>
              </div>
            </div>

            <a
              href="#contact"
              className="inline-flex items-center gap-2 text-xs font-bold text-occd-red-500 hover:text-occd-red-600 uppercase tracking-wider group-hover:translate-x-1 transition-all pt-4 border-t border-slate-100"
            >
              Request Route Delivery
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Channel 02: Branch Counter Direct Purchasing */}
          <div className="p-8 sm:p-10 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-xl hover:border-slate-400 transition-all flex flex-col justify-between space-y-8 group">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  Channel 02
                </span>
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-800 group-hover:bg-slate-900 group-hover:text-white flex items-center justify-center transition-colors">
                  <Store className="w-6 h-6" />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 group-hover:text-slate-700 transition-colors">
                  Branch Warehouse Counter Sales
                </h3>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Customer Walk-In → Branch Warehouse → Immediate Order
                  Fulfillment
                </p>
                <p className="text-sm text-slate-600 leading-relaxed pt-2">
                  Visit our Bale Robe or Ginir branch sales counters for
                  immediate pallet or crate purchasing. Ideal for wedding
                  banquets, event organizers, institutions, and independent
                  distributors requiring urgent stock fulfillment.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="flex items-center gap-2.5 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    Immediate stock availability for all flagship beverage lines
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    Flexible bulk packaging options (single crate to full
                    vehicle loads)
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    Expedited on-site vehicle loading assistance by branch staff
                  </span>
                </div>
              </div>
            </div>

            <a
              href="#contact"
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 hover:text-occd-red-500 uppercase tracking-wider group-hover:translate-x-1 transition-all pt-4 border-t border-slate-100"
            >
              Visit Branch Depot
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </Container>
    </section>
  );
}
