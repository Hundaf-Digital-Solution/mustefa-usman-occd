"use client";

import React from "react";
import Image from "next/image";
import { ArrowRight, ShieldCheck, Sparkles, Droplets } from "lucide-react";
import { Container } from "@/components/ui/Container";

export function HeroSection() {
  return (
    <section
      id="hero"
      className="relative overflow-hidden pt-28 pb-20 md:pt-36 md:pb-28 min-h-[92vh] flex items-center bg-brand-red text-white"
    >
      {/* Background Hero Texture matching familysacco.com /group.png */}
      <div className="absolute inset-0 bg-brand-red pointer-events-none">
        <div
          className="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-30"
          style={{ backgroundImage: "url('/images/hero-community.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-red via-brand-red/90 to-brand-red/75" />
      </div>

      {/* Background Decorative Soft Radial Glows */}
      <div className="absolute top-0 right-0 w-[550px] h-[550px] bg-white/10 rounded-full blur-3xl -translate-y-1/3 translate-x-1/4 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[450px] h-[450px] bg-black/25 rounded-full blur-3xl translate-y-1/4 -translate-x-1/4 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-white/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Playful Floating Fizzy Carbonation Bubbles */}
      <div className="absolute bottom-10 left-10 w-4 h-4 rounded-full bg-white/30 animate-bubble-1 pointer-events-none" />
      <div className="absolute bottom-20 left-1/4 w-3 h-3 rounded-full bg-white/20 animate-bubble-2 pointer-events-none" />
      <div className="absolute bottom-16 right-1/3 w-5 h-5 rounded-full bg-white/25 animate-bubble-3 pointer-events-none" />
      <div className="absolute bottom-24 right-16 w-3 h-3 rounded-full bg-white/35 animate-bubble-4 pointer-events-none" />
      <div className="absolute top-36 left-1/3 w-2 h-2 rounded-full bg-white/40 animate-bubble-1 pointer-events-none" />
      <div className="absolute top-48 right-1/4 w-3.5 h-3.5 rounded-full bg-white/25 animate-bubble-2 pointer-events-none" />

      <Container className="relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column: Familysacco-style Headline & Hero Content */}
          <div className="lg:col-span-7 space-y-7 text-center lg:text-left">
            {/* Playful Pill Chip */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md shadow-sm text-xs font-bold uppercase tracking-wider text-white">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span className="font-extrabold tracking-widest">
                MUSTEFA USMAN OCCD
              </span>
              <span className="text-white/40">•</span>
              <span className="text-white/90">
                Official Soft Drinks Distribution
              </span>
            </div>

            {/* Massive Bold Headline with Glowing Drop-Shadow Highlight */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl xl:text-7xl font-extrabold tracking-tight text-white leading-[1.08]">
              A Refreshment That Brings Us Together,{" "}
              <span className="text-white drop-shadow-[0_0_25px_rgba(255,255,255,0.7)] inline-block">
                Always Ice Cold.
              </span>
            </h1>

            {/* Friendly, punchy Subtitle */}
            <p className="text-base sm:text-lg md:text-xl text-white/90 max-w-xl mx-auto lg:mx-0 font-medium leading-relaxed">
              Mustefa Usman OCCD is the authorized beverage distribution partner
              helping grocers, cafes, hotels, and communities across{" "}
              <strong className="text-white font-bold underline decoration-white/40 underline-offset-4">
                Bale Robe
              </strong>
              ,{" "}
              <strong className="text-white font-bold underline decoration-white/40 underline-offset-4">
                Ginir
              </strong>
              , and Southwest Oromia enjoy crisp, authentic Coca-Cola beverages
              — delivered right on schedule.
            </p>

            {/* Generous Pill Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-center lg:justify-start pt-2">
              <a href="#contact" className="w-full sm:w-auto">
                <button
                  type="button"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-100 text-brand-red rounded-full h-14 px-8 text-base sm:text-lg shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all font-bold group"
                >
                  <span>Order Beverage Crates</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </button>
              </a>

              <a href="#products" className="w-full sm:w-auto">
                <button
                  type="button"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full h-14 px-8 text-base sm:text-lg border-2 border-white text-white hover:bg-white hover:text-brand-red bg-transparent transition-all font-bold active:scale-95"
                >
                  <span>Explore Lineup</span>
                </button>
              </a>

              <a
                href="#distribution"
                className="text-white underline underline-offset-4 hover:text-white/80 transition-colors font-semibold text-sm sm:text-base inline-flex items-center gap-1 group mt-1 sm:mt-0"
              >
                <span>See Delivery Route</span>
                <span className="group-hover:translate-x-1 transition-transform">
                  →
                </span>
              </a>
            </div>

            {/* Bottom Reassurance Banner */}
            <div className="pt-6 border-t border-white/20 flex flex-col sm:flex-row items-center lg:items-start gap-3 text-xs sm:text-sm font-medium text-white/85">
              <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0 border border-white/20">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
              <p className="text-center sm:text-left leading-relaxed">
                100% Genuine Coca-Cola Certified. Scheduled Direct-Store
                Delivery. Zero counterfeit risk. Serving Bale Robe, Ginir & all
                surrounding regional routes.
              </p>
            </div>
          </div>

          {/* Right Column: Playful Hero Showcase Card with Floating Beverage Badges */}
          <div className="lg:col-span-5 relative flex items-center justify-center">
            {/* Outer Circular frame with playful bubbles and glowing halo */}
            <div className="relative w-[320px] sm:w-[420px] lg:w-[460px] aspect-square rounded-full border-2 border-dashed border-white/30 flex items-center justify-center p-6 bg-gradient-to-tr from-white/10 via-white/5 to-white/10 backdrop-blur-sm shadow-2xl">
              {/* Inner Glowing Ring */}
              <div className="absolute inset-3 rounded-full border-2 border-white/40 animate-pulseGlow" />

              {/* Central Official Logo Badge Card with subtle 3D tilt */}
              <div className="relative z-10 w-full h-full rounded-full bg-white p-6 sm:p-8 flex flex-col items-center justify-center text-center shadow-2xl border-4 border-white group hover:scale-[1.02] transition-transform duration-500">
                <div className="relative w-44 h-44 sm:w-56 sm:h-56">
                  <Image
                    src="/logo/occd-logo.png"
                    alt="Mustefa Usman OCCD Soft Drinks Distribution"
                    fill
                    className="object-contain"
                    priority
                  />
                </div>

                {/* Sub-label under logo */}
                <div className="mt-1">
                  <span className="text-[10px] sm:text-xs font-black tracking-widest text-brand-red uppercase block">
                    ETHIOPIAN AUTHORIZED DISTRIBUTOR
                  </span>
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                    Bale Robe & Ginir Hubs
                  </span>
                </div>
              </div>

              {/* Playful Floating Badge 1: Coca-Cola Red */}
              <div className="absolute -top-3 right-4 z-20 px-3.5 py-1.5 rounded-full bg-slate-950 text-white text-[11px] font-bold shadow-xl border border-white/20 flex items-center gap-1.5 animate-float sticker-tilt-right">
                <span className="w-2 h-2 rounded-full bg-brand-red" />
                <span>Coca-Cola Classic</span>
              </div>

              {/* Playful Floating Badge 2: Sprite Lime */}
              <div className="absolute top-1/4 -left-6 z-20 px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold shadow-xl border border-white/20 flex items-center gap-1.5 animate-float-reverse sticker-tilt-left">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Sprite Lemon-Lime</span>
              </div>

              {/* Playful Floating Badge 3: Fanta Sunburst */}
              <div className="absolute -bottom-2 left-6 z-20 px-3.5 py-1.5 rounded-full bg-orange-500 text-white text-[11px] font-bold shadow-xl border border-white/20 flex items-center gap-1.5 animate-float-slow sticker-tilt-left">
                <Droplets className="w-3.5 h-3.5" />
                <span>Fanta Orange</span>
              </div>

              {/* Playful Floating Badge 4: Ambo Mineral */}
              <div className="absolute bottom-1/4 -right-6 z-20 px-3.5 py-1.5 rounded-full bg-cyan-600 text-white text-[11px] font-bold shadow-xl border border-white/20 flex items-center gap-1.5 animate-float sticker-tilt-right">
                <Droplets className="w-3.5 h-3.5" />
                <span>Ambo Mineral Water</span>
              </div>

              {/* Playful Center Floating Stamp */}
              <div className="absolute top-2 left-4 z-30 px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-lg animate-bounce-subtle sticker-tilt-left">
                ⚡ Ice Cold!
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
