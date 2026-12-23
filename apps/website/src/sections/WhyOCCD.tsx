"use client";

import React from "react";
import {
  Truck,
  ShieldCheck,
  HeartHandshake,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { Container } from "@/components/ui/Container";

export function WhyOCCD() {
  const PILLARS = [
    {
      icon: Truck,
      badge: "ROUTE REPLENISHMENT",
      title: "Direct-Store Delivery (DSD)",
      desc: "We understand that an empty cooler means lost revenue for neighborhood shops. Our dedicated fleet delivers loaded beverage crates directly to your doorstep on a disciplined, predictable schedule.",
      detail: "Daily route coverage across Bale Robe, Ginir & routes",
    },
    {
      icon: ShieldCheck,
      badge: "AUTHENTICITY ASSURED",
      title: "100% Genuine Portfolio",
      desc: "As an officially authorized Coca-Cola distributor, every bottle of Coca-Cola, Sprite, Fanta, and Ambo Mineral Water is certified authentic, with sealed carbonation and factory quality.",
      detail: "Direct bottling plant intake with zero counterfeit risk",
    },
    {
      icon: HeartHandshake,
      badge: "LOCAL COMMUNITY ROOTS",
      title: "Rooted in Bale & Oromia",
      desc: "We are proudly locally owned and operated. From employing warehouse personnel and route drivers to managing closed-loop returnable glass bottle recycling, our success is shared with the communities we refresh.",
      detail:
        "Twin depot hubs in Bale Robe and Ginir for instant counter pickup",
    },
  ];

  return (
    <section
      id="why-occd"
      className="py-20 sm:py-28 bg-gray-50/60 relative overflow-hidden"
    >
      {/* Decorative subtle background elements */}
      <div className="absolute top-1/3 -right-24 w-80 h-80 bg-red-100/40 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-72 h-72 bg-emerald-100/30 rounded-full blur-3xl pointer-events-none" />

      <Container className="relative z-10">
        {/* Familysacco-style Asymmetric Header */}
        <div className="mb-16 md:w-3/4 space-y-5">
          <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-brand-red flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-red" />
            <span>Authorized Regional Distribution Partner</span>
          </p>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
            Why Hundreds of Retailers Choose{" "}
            <span className="text-brand-red">Mustefa Usman OCCD</span>
          </h2>

          <p className="text-base sm:text-lg md:text-xl text-slate-600 leading-relaxed font-medium">
            We are more than just transport. Mustefa Usman OCCD is guided by a
            simple mission: every neighborhood kiosk, restaurant, and hotel in
            our territory deserves a reliable partner that ensures cold drinks
            never run dry, pricing is transparent, and empty bottle exchanges
            are smooth and dependable.
          </p>

          <div className="pt-2">
            <a href="#about">
              <button
                type="button"
                className="inline-flex items-center gap-2 bg-brand-red text-white hover:bg-brand-red-hover rounded-full px-7 py-3 text-sm font-bold shadow-md hover:shadow-lg transition-all hover:scale-105 active:scale-95"
              >
                <span>Read Our Distribution Story</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </a>
          </div>
        </div>

        {/* 3-Column Rounded Cards with Micro-Interaction */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <div
                key={idx}
                className="bg-white p-8 sm:p-9 rounded-3xl sm:rounded-[2rem] shadow-sm border border-gray-100/80 hover:shadow-xl hover:-translate-y-2 transition-all duration-500 ease-out group flex flex-col justify-between space-y-6"
              >
                <div className="space-y-4">
                  {/* Icon container that transitions to brand red on hover */}
                  <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center text-brand-red group-hover:bg-brand-red group-hover:text-white transition-colors duration-300 shadow-sm">
                    <Icon className="w-7 h-7" />
                  </div>

                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-brand-red block">
                    {pillar.badge}
                  </span>

                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 group-hover:text-brand-red transition-colors">
                    {pillar.title}
                  </h3>

                  <p className="text-slate-600 text-sm leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>

                <div className="pt-4 border-t border-gray-100 flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{pillar.detail}</span>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
