"use client";

import React from "react";
import { ArrowRight, Sparkles, PhoneCall, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";

export function CTASection() {
  return (
    <section className="py-24 bg-brand-red relative overflow-hidden text-white">
      {/* Radiant background glowing orbs */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 transition-transform duration-1000 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-black/20 rounded-full blur-3xl translate-y-1/3 -translate-x-1/3 transition-transform duration-1000 pointer-events-none" />

      {/* Floating playful fizzy bubbles */}
      <div className="absolute top-12 left-1/4 w-3 h-3 rounded-full bg-white/25 animate-bubble-1 pointer-events-none" />
      <div className="absolute bottom-16 right-1/4 w-4 h-4 rounded-full bg-white/30 animate-bubble-3 pointer-events-none" />

      <Container className="relative z-10">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold uppercase tracking-wider backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Regional Beverage Partnership</span>
          </div>

          <h2 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Your Beverage Supply Partner Is Ready
          </h2>

          <p className="text-lg sm:text-xl text-white/90 leading-relaxed font-medium max-w-2xl mx-auto">
            Whether you operate a neighborhood retail store, a bustling cafe, a
            restaurant, or need bulk fulfillment for an event — Mustefa Usman
            OCCD delivers genuine beverages right on schedule.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-4">
            <a href="#contact" className="w-full sm:w-auto">
              <button
                type="button"
                className="w-full sm:w-auto bg-white text-brand-red hover:bg-gray-100 rounded-full h-14 px-10 text-base sm:text-lg shadow-2xl font-extrabold transition-all duration-300 hover:scale-105 active:scale-95 flex items-center justify-center gap-2 group"
              >
                <span>Contact OCCD Today</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </a>

            <a href="tel:+251911000000" className="w-full sm:w-auto">
              <button
                type="button"
                className="w-full sm:w-auto border-2 border-white text-white hover:bg-white hover:text-brand-red rounded-full h-14 px-8 text-base sm:text-lg font-bold transition-all duration-300 hover:scale-105 active:scale-95 flex items-center justify-center gap-2"
              >
                <PhoneCall className="w-5 h-5" />
                <span>Call Dispatch Line</span>
              </button>
            </a>
          </div>

          <div className="pt-6 flex items-center justify-center gap-2 text-xs sm:text-sm text-white/80 font-medium">
            <ShieldCheck className="w-4 h-4 text-white" />
            <span>
              Authorized Coca-Cola OCCD Distribution • Bale Robe & Ginir Depots
            </span>
          </div>
        </div>
      </Container>
    </section>
  );
}
