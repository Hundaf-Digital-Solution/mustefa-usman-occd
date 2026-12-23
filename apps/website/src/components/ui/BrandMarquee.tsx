"use client";

import React from "react";
import {
  Sparkles,
  ShieldCheck,
  Truck,
  Droplets,
  Flame,
  Award,
} from "lucide-react";

export function BrandMarquee() {
  const ITEMS = [
    {
      label: "Coca-Cola Original",
      badge: "Flagship",
      color: "bg-red-50 text-red-600 border-red-200",
      icon: Flame,
    },
    {
      label: "Sprite Lemon-Lime",
      badge: "Ice-Cold",
      color: "bg-emerald-50 text-emerald-600 border-emerald-200",
      icon: Sparkles,
    },
    {
      label: "Fanta Orange & Citrus",
      badge: "Vibrant",
      color: "bg-amber-50 text-amber-600 border-amber-200",
      icon: Sparkles,
    },
    {
      label: "Ambo Mineral Water",
      badge: "Ethiopian Classic",
      color: "bg-cyan-50 text-cyan-600 border-cyan-200",
      icon: Droplets,
    },
    {
      label: "Coca-Cola Zero Sugar",
      badge: "Zero Calorie",
      color: "bg-zinc-100 text-zinc-800 border-zinc-300",
      icon: Award,
    },
    {
      label: "Bale Robe Central Hub",
      badge: "Main Depot",
      color: "bg-red-50 text-brand-red border-red-200",
      icon: Truck,
    },
    {
      label: "Ginir Distribution Depot",
      badge: "Regional Fleet",
      color: "bg-blue-50 text-blue-600 border-blue-200",
      icon: Truck,
    },
    {
      label: "100% Authentic Guaranteed",
      badge: "Authorized",
      color: "bg-emerald-50 text-emerald-700 border-emerald-200",
      icon: ShieldCheck,
    },
  ];

  // Repeat array to ensure seamless infinite scroll
  const MARQUEE_ITEMS = [...ITEMS, ...ITEMS, ...ITEMS];

  return (
    <section className="py-8 bg-white border-y border-slate-100 relative overflow-hidden">
      {/* Soft gradient masks on left and right for seamless fade */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 sm:w-32 bg-gradient-to-r from-white via-white/80 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 sm:w-32 bg-gradient-to-l from-white via-white/80 to-transparent"
        aria-hidden="true"
      />

      <div className="flex items-center gap-6 w-max animate-marquee hover:[animation-play-state:paused]">
        {MARQUEE_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className={`flex items-center gap-3 px-5 py-2.5 rounded-full border shadow-sm transition-all hover:scale-105 shrink-0 ${item.color}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="text-sm font-bold tracking-tight whitespace-nowrap">
                {item.label}
              </span>
              <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-white/80 shadow-xs">
                {item.badge}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
