"use client";

import React from "react";
import { Truck, Warehouse, ArrowRight, Sparkles } from "lucide-react";
import { Container } from "@/components/ui/Container";

export function ImpactSection() {
  const FLEET_MARQUEE = [
    {
      label: "Bale Robe Mega Depot",
      tag: "Main Hub",
      bg: "bg-red-50 text-brand-red border-red-200",
    },
    {
      label: "Ginir Central Depot",
      tag: "East Corridor",
      bg: "bg-blue-50 text-blue-700 border-blue-200",
    },
    {
      label: "Route Fleet Truck 01",
      tag: "Active Run",
      bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    {
      label: "Route Fleet Truck 02",
      tag: "Active Run",
      bg: "bg-amber-50 text-amber-700 border-amber-200",
    },
    {
      label: "Returnable Glass Exchange",
      tag: "100% Circular",
      bg: "bg-purple-50 text-purple-700 border-purple-200",
    },
    {
      label: "Agarfa Route Express",
      tag: "Scheduled",
      bg: "bg-cyan-50 text-cyan-700 border-cyan-200",
    },
  ];

  const REPEATED_FLEET = [...FLEET_MARQUEE, ...FLEET_MARQUEE];

  return (
    <section className="py-20 sm:py-28 bg-white border-b border-gray-100 relative overflow-hidden">
      <Container className="relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left Column: Visual Showcase & Running Image/Badge Reel */}
          <div className="order-2 lg:order-1 flex flex-col gap-4 md:gap-5">
            {/* Top Large Visual Card with Real Warehouse Photo */}
            <div className="relative min-h-[280px] md:min-h-[340px] rounded-[2.5rem] overflow-hidden p-8 text-white shadow-xl flex flex-col justify-between group">
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                style={{ backgroundImage: "url('/images/warehouse-hub.jpg')" }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent" />

              <div className="flex items-center justify-between relative z-10">
                <span className="text-[10px] font-extrabold uppercase tracking-widest px-3.5 py-1.5 rounded-full bg-white/20 border border-white/30 backdrop-blur-md">
                  Authorized Logistics Center
                </span>
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30">
                  <Warehouse className="w-5 h-5 text-white" />
                </div>
              </div>

              <div className="relative z-10 space-y-2">
                <div className="inline-block px-3 py-1 rounded-full bg-brand-red text-white text-xs font-black uppercase tracking-wider shadow-md">
                  Bale Robe & Ginir Hubs
                </div>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  High-Capacity Warehousing & Digital Fleet Reconciliation
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-md">
                  Powered by Hundaf Digital Solution platform for independent
                  vehicle stock tracking, tamper-resistant audit trails, and
                  instant stock visibility.
                </p>
              </div>
            </div>

            {/* Bottom Running Fleet & Depot Marquee Reel */}
            <div className="relative h-full min-h-[140px] md:min-h-[160px] rounded-[2rem] overflow-hidden bg-slate-50 border border-slate-200/80 p-4 flex items-center shadow-sm">
              {/* Gradient masks for seamless fade on sides */}
              <div
                className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-slate-50 to-transparent"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-slate-50 to-transparent"
                aria-hidden="true"
              />

              <div className="flex items-center gap-4 w-max animate-marquee hover:[animation-play-state:paused]">
                {REPEATED_FLEET.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center gap-3 px-5 py-3 rounded-2xl border shadow-xs shrink-0 ${item.bg}`}
                  >
                    <Truck className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-xs font-bold whitespace-nowrap">
                        {item.label}
                      </div>
                      <div className="text-[10px] font-semibold opacity-75 uppercase tracking-wider">
                        {item.tag}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Heading & 2x2 Familysacco-style Metrics Grid */}
          <div className="order-1 lg:order-2 space-y-6">
            <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-brand-red flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-red" />
              <span>Proven Operational Scale</span>
            </p>

            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              Delivering Refreshment. Measured in Real Community{" "}
              <span className="text-brand-red">Impact.</span>
            </h2>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-medium">
              Mustefa Usman OCCD was founded on the conviction that dependable
              beverage distribution is essential to local economic vitality. We
              take pride in serving as the reliable supply backbone for over 450
              retailers, cafes, and hospitality businesses across Bale Robe,
              Ginir, and neighboring rural routes.
            </p>

            {/* 2x2 Key Numbers Grid with Top and Bottom Borders */}
            <div className="grid grid-cols-2 gap-8 py-8 border-y border-gray-200">
              <div>
                <p className="text-4xl sm:text-5xl font-black text-brand-red mb-1">
                  12,000+
                </p>
                <p className="text-xs sm:text-sm font-bold text-slate-500 uppercase tracking-wider">
                  Crates Dispatched Daily
                </p>
              </div>

              <div>
                <p className="text-4xl sm:text-5xl font-black text-brand-red mb-1">
                  450+
                </p>
                <p className="text-xs sm:text-sm font-bold text-slate-500 uppercase tracking-wider">
                  Active Retail Partners
                </p>
              </div>

              <div>
                <p className="text-4xl sm:text-5xl font-black text-brand-red mb-1">
                  2 Hubs
                </p>
                <p className="text-xs sm:text-sm font-bold text-slate-500 uppercase tracking-wider">
                  Bale Robe & Ginir Depots
                </p>
              </div>

              <div>
                <p className="text-4xl sm:text-5xl font-black text-brand-red mb-1">
                  99.4%
                </p>
                <p className="text-xs sm:text-sm font-bold text-slate-500 uppercase tracking-wider">
                  On-Time Route Precision
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400 italic">
              Operational metrics verified quarterly — because reliability
              matters to your business as much as it matters to ours.
            </p>

            <div className="pt-2">
              <a
                href="#contact"
                className="inline-flex items-center gap-2 rounded-full px-8 py-4 text-sm sm:text-base border-2 border-slate-300 hover:border-brand-red hover:text-brand-red text-slate-900 font-bold transition-all duration-300 hover:scale-[1.02]"
              >
                <span>Partner With Our Distribution Network</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
