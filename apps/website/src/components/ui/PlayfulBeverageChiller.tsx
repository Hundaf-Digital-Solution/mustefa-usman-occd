"use client";

import React, { useState } from "react";
import { Sparkles, Snowflake, Check, ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/Container";

interface BeverageProfile {
  id: string;
  name: string;
  brand: string;
  tagline: string;
  color: string;
  bgGradient: string;
  temperature: string;
  fizziness: string;
  servingSuggestion: string;
  flavorNotes: string[];
  formats: { type: string; pack: string; deposit: string }[];
}

const BEVERAGES: BeverageProfile[] = [
  {
    id: "coke",
    name: "Coca-Cola Original Taste",
    brand: "Coca-Cola",
    tagline: "The world’s most uplifting original taste, ice-cold and bubbly.",
    color: "#E5192D",
    bgGradient: "from-red-600 via-rose-700 to-slate-900",
    temperature: "3°C Optimal Chill",
    fizziness: "Maximum Crisp Carbonation",
    servingSuggestion: "Serve ice-cold in a classic returnable glass bottle.",
    flavorNotes: [
      "Secret 1886 Spice Blend",
      "Caramelized Sweetness",
      "Deep Carbonation Bite",
    ],
    formats: [
      {
        type: "300ml Glass (RGB)",
        pack: "24 Bottles / Crate",
        deposit: "Empty Crates Exchangeable",
      },
      {
        type: "500ml PET",
        pack: "12 Bottles / Pack",
        deposit: "Non-Returnable Convenience",
      },
      {
        type: "2.0L Family PET",
        pack: "6 Bottles / Pack",
        deposit: "Sharing & Celebrations",
      },
    ],
  },
  {
    id: "sprite",
    name: "Sprite Lemon-Lime",
    brand: "Sprite",
    tagline:
      "Clear, clean, 100% natural lemon-lime flavor that cuts through thirst.",
    color: "#10B981",
    bgGradient: "from-emerald-600 via-teal-700 to-slate-900",
    temperature: "2°C Frost Point",
    fizziness: "Crisp & Lively Bubbles",
    servingSuggestion:
      "Best paired with spicy Ethiopian dishes like Doro Wat and Tibs.",
    flavorNotes: ["Natural Lemon Peel", "Key Lime Zest", "Zero Caffeine"],
    formats: [
      {
        type: "300ml Glass (RGB)",
        pack: "24 Bottles / Crate",
        deposit: "Empty Crates Exchangeable",
      },
      {
        type: "500ml PET",
        pack: "12 Bottles / Pack",
        deposit: "Pocket-Friendly Grab & Go",
      },
    ],
  },
  {
    id: "fanta",
    name: "Fanta Orange & Citrus",
    brand: "Fanta",
    tagline:
      "Vibrant, bright, sun-drenched orange burst that brings instant fun.",
    color: "#F97316",
    bgGradient: "from-orange-500 via-amber-600 to-slate-900",
    temperature: "4°C Refreshing Cool",
    fizziness: "Playful Citrus Effervescence",
    servingSuggestion:
      "The ultimate afternoon energy booster for social gatherings.",
    flavorNotes: [
      "Juicy Orange Burst",
      "Citrus Sparkle",
      "Sun-Drenched Sweetness",
    ],
    formats: [
      {
        type: "300ml Glass (RGB)",
        pack: "24 Bottles / Crate",
        deposit: "Empty Crates Exchangeable",
      },
      {
        type: "500ml PET",
        pack: "12 Bottles / Pack",
        deposit: "Fast-Moving Retail Pack",
      },
    ],
  },
  {
    id: "ambo",
    name: "Ambo Sparkling Mineral Water",
    brand: "Ambo",
    tagline:
      "Ethiopia’s volcanic treasure with naturally occurring effervescence.",
    color: "#06B6D4",
    bgGradient: "from-cyan-600 via-blue-700 to-slate-900",
    temperature: "2°C Highland Chill",
    fizziness: "Natural Volcanic Sparkle",
    servingSuggestion:
      "The gold standard for fine dining, digestif, and daily natural hydration.",
    flavorNotes: [
      "Natural Volcanic Minerals",
      "Balanced Alkalinity",
      "Crisp Clean Finish",
    ],
    formats: [
      {
        type: "330ml Classic Glass",
        pack: "24 Bottles / Crate",
        deposit: "Full Crate Exchange",
      },
      {
        type: "500ml PET",
        pack: "12 Bottles / Pack",
        deposit: "Travel Hydration Pack",
      },
      {
        type: "1.0L Family Glass",
        pack: "12 Bottles / Crate",
        deposit: "Dining Table Centerpiece",
      },
    ],
  },
];

export function PlayfulBeverageChiller() {
  const [activeDrinkId, setActiveDrinkId] = useState<string>("coke");
  const [isFizzing, setIsFizzing] = useState<boolean>(false);

  const activeDrink =
    BEVERAGES.find((b) => b.id === activeDrinkId) || BEVERAGES[0];

  const handlePopAndChill = () => {
    setIsFizzing(true);
    setTimeout(() => {
      setIsFizzing(false);
    }, 1500);
  };

  return (
    <section className="py-20 sm:py-28 bg-slate-900 text-white relative overflow-hidden">
      {/* Background Soft Glows */}
      <div
        className="absolute top-0 right-1/4 w-[500px] h-[500px] rounded-full blur-[140px] opacity-20 pointer-events-none transition-colors duration-700"
        style={{ backgroundColor: activeDrink.color }}
      />
      <div className="absolute bottom-0 left-10 w-96 h-96 bg-brand-red/15 rounded-full blur-[120px] pointer-events-none" />

      {/* Floating Ice & Bubbles */}
      <div className="absolute top-20 left-16 w-3 h-3 rounded-full bg-white/20 animate-bubble-1 pointer-events-none" />
      <div className="absolute bottom-32 right-20 w-4 h-4 rounded-full bg-white/30 animate-bubble-3 pointer-events-none" />
      <div className="absolute top-1/2 right-12 w-2 h-2 rounded-full bg-white/40 animate-bubble-2 pointer-events-none" />

      <Container className="relative z-10 space-y-12">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-white text-xs font-bold uppercase tracking-wider backdrop-blur-md">
            <Snowflake
              className="w-3.5 h-3.5 text-cyan-300 animate-spin"
              style={{ animationDuration: "12s" }}
            />
            <span>Interactive Beverage Chiller</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Pick Your Flavor.{" "}
            <span className="text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.6)]">
              Feel the Fizz.
            </span>
          </h2>

          <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
            Click across our signature brands to preview carbonation profiles,
            chill temperatures, and available commercial crate configurations.
          </p>
        </div>

        {/* Beverage Selector Pills */}
        <div className="flex items-center justify-center flex-wrap gap-3 pt-2">
          {BEVERAGES.map((drink) => {
            const isSelected = activeDrinkId === drink.id;
            return (
              <button
                key={drink.id}
                onClick={() => {
                  setActiveDrinkId(drink.id);
                  handlePopAndChill();
                }}
                className={`px-6 py-3 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider transition-all duration-300 flex items-center gap-2.5 shadow-lg active:scale-95 ${
                  isSelected
                    ? "bg-white text-slate-900 scale-105 ring-4 ring-white/20"
                    : "bg-slate-800/90 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-700"
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: drink.color }}
                />
                <span>{drink.brand}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Showcase Cooler Card */}
        <div
          className={`rounded-3xl sm:rounded-[2.5rem] bg-gradient-to-br ${activeDrink.bgGradient} p-8 sm:p-12 border-2 border-white/20 shadow-2xl transition-all duration-700 relative overflow-hidden`}
        >
          {/* Active Bubble Burst Effect on Click */}
          {isFizzing && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-30">
              <div className="w-64 h-64 rounded-full bg-white/20 animate-ping" />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-10">
            {/* Left Col: Chiller Specs & Flavor Notes */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-2.5">
                <span className="px-3 py-1 rounded-full bg-black/40 text-xs font-black uppercase tracking-widest text-white border border-white/20">
                  {activeDrink.brand}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold text-white flex items-center gap-1">
                  <Snowflake className="w-3 h-3 text-cyan-200" />
                  {activeDrink.temperature}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold text-white flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-200" />
                  {activeDrink.fizziness}
                </span>
              </div>

              <div className="space-y-2">
                <h3 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                  {activeDrink.name}
                </h3>
                <p className="text-base sm:text-lg text-white/90 leading-relaxed font-medium">
                  {activeDrink.tagline}
                </p>
              </div>

              {/* Flavor Profile Tags */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-white/70">
                  Sensory Taste Profile
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeDrink.flavorNotes.map((note, i) => (
                    <span
                      key={i}
                      className="px-3 py-1.5 rounded-xl bg-black/30 border border-white/20 text-xs font-bold text-white flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      {note}
                    </span>
                  ))}
                </div>
              </div>

              {/* Commercial Packaging Formats */}
              <div className="space-y-3 pt-2">
                <div className="text-xs font-bold uppercase tracking-wider text-white/70">
                  Available Distribution Formats
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {activeDrink.formats.map((fmt, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 space-y-1"
                    >
                      <div className="text-xs font-extrabold text-white">
                        {fmt.type}
                      </div>
                      <div className="text-[11px] font-semibold text-white/80">
                        {fmt.pack}
                      </div>
                      <div className="text-[10px] text-white/60">
                        {fmt.deposit}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Col: Playful Center Bottle & Interactive Pop Trigger */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center text-center space-y-6">
              {/* Bottle Display Box with Chill Radiance */}
              <div className="relative w-56 h-72 sm:w-64 sm:h-80 rounded-3xl bg-black/30 border border-white/30 p-6 flex flex-col items-center justify-center shadow-2xl group">
                {/* Floating playful bubbles inside cooler */}
                <div className="absolute bottom-6 left-8 w-3 h-3 rounded-full bg-white/50 animate-bubble-1" />
                <div className="absolute bottom-10 right-8 w-4 h-4 rounded-full bg-white/40 animate-bubble-2" />
                <div className="absolute top-12 left-10 w-2 h-2 rounded-full bg-white/60 animate-bubble-3" />

                {/* Stylized Chilled Bottle */}
                <div
                  className={`transition-transform duration-500 group-hover:scale-105 ${
                    isFizzing ? "animate-wobble" : ""
                  }`}
                >
                  {/* Bottle Cap with sparkle */}
                  <div
                    className="w-7 h-3 rounded-t-sm mx-auto shadow-md border-t border-white/50"
                    style={{ backgroundColor: activeDrink.color }}
                  />
                  {/* Bottle Neck */}
                  <div
                    className="w-5 h-8 mx-auto border-x border-white/50 relative overflow-hidden"
                    style={{ backgroundColor: activeDrink.color, opacity: 0.9 }}
                  >
                    <div className="absolute inset-0 bg-white/20 animate-pulse" />
                  </div>
                  {/* Bottle Body */}
                  <div
                    className="w-20 h-40 rounded-3xl mx-auto flex flex-col items-center justify-center text-center p-2 shadow-2xl border-2 border-white/60 relative overflow-hidden"
                    style={{ backgroundColor: activeDrink.color }}
                  >
                    {/* Bottle frost line */}
                    <div className="absolute top-0 left-0 right-0 h-1 bg-white/60" />
                    <span className="text-white font-black text-xs uppercase tracking-tight drop-shadow-md">
                      {activeDrink.brand}
                    </span>
                    <span className="text-[9px] font-bold text-white/90 uppercase tracking-widest mt-0.5">
                      300ml RGB
                    </span>
                  </div>
                </div>

                {/* Temperature floating tag */}
                <div className="absolute -bottom-3 px-4 py-1 rounded-full bg-white text-slate-900 font-extrabold text-[11px] shadow-lg flex items-center gap-1.5">
                  <Snowflake className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Chilled to Perfection</span>
                </div>
              </div>

              {/* Playful Interactive Pop Button */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handlePopAndChill}
                  className="px-6 py-3 rounded-full bg-white hover:bg-slate-100 text-slate-950 font-extrabold text-xs uppercase tracking-wider shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Pop & Refresh!</span>
                </button>

                <a
                  href="#contact"
                  className="px-6 py-3 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-xs uppercase tracking-wider border border-white/20 transition-all flex items-center gap-1.5"
                >
                  <span>Order Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
