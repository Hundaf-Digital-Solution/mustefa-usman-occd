"use client";

import React, { useState } from "react";
import {
  Truck,
  MapPin,
  CheckCircle,
  ArrowRight,
  Clock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Container } from "@/components/ui/Container";

interface TownRoute {
  id: string;
  name: string;
  depot: string;
  schedule: string;
  distance: string;
}

const ROUTES: TownRoute[] = [
  {
    id: "robe",
    name: "Bale Robe City",
    depot: "Bale Robe Central Mega Depot",
    schedule: "Twice Daily (Morning & Midday)",
    distance: "Local City Hub",
  },
  {
    id: "ginir",
    name: "Ginir Commercial Hub",
    depot: "Ginir Central Distribution Hub",
    schedule: "Daily Scheduled Fleet Run",
    distance: "East Bale Corridor",
  },
  {
    id: "goba",
    name: "Goba Town",
    depot: "Bale Robe Central Mega Depot",
    schedule: "Daily Morning Route",
    distance: "12 km from Robe",
  },
  {
    id: "agarfa",
    name: "Agarfa Route",
    depot: "Bale Robe Central Mega Depot",
    schedule: "Mon / Wed / Fri Morning Dispatch",
    distance: "45 km Northwest Route",
  },
  {
    id: "sinana",
    name: "Sinana Agricultural District",
    depot: "Bale Robe Central Mega Depot",
    schedule: "Tuesday & Saturday Scheduled Run",
    distance: "30 km Route",
  },
];

export function PlayfulRouteCalculator() {
  const [selectedTown, setSelectedTown] = useState<string>("robe");
  const [cratesCount, setCratesCount] = useState<number>(20);

  const activeRoute = ROUTES.find((r) => r.id === selectedTown) || ROUTES[0];

  // Calculate bottles & estimated delivery
  const totalBottles = cratesCount * 24;
  const estimatedTruck =
    cratesCount > 50
      ? "Heavy Isuzu Forward Fleet"
      : "Rapid Isuzu NPR Route Truck";

  return (
    <section className="py-20 sm:py-28 bg-slate-50 relative overflow-hidden">
      {/* Decorative background red arc */}
      <div className="absolute top-1/2 right-0 w-[600px] h-[600px] bg-red-100/40 rounded-full blur-[140px] pointer-events-none" />

      <Container className="relative z-10 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-red-light border border-red-200 text-brand-red text-xs font-bold uppercase tracking-wider">
            <Truck className="w-3.5 h-3.5" />
            <span>Direct-Store Delivery Estimator</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Plan Your Route.{" "}
            <span className="text-brand-red">Never Run Out.</span>
          </h2>

          <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
            Select your retail location and crate volume to preview schedule
            timing, vehicle dispatch, and empty bottle exchange balance.
          </p>
        </div>

        {/* Calculator Main Interactive Card */}
        <div className="max-w-4xl mx-auto rounded-3xl sm:rounded-[2.5rem] bg-white border border-slate-200/80 shadow-xl p-8 sm:p-12 space-y-8">
          {/* Step 1: Select Your Town / Route */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-brand-red" />
              <span>1. Select Delivery Destination in Bale Zone</span>
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {ROUTES.map((route) => {
                const isSelected = selectedTown === route.id;
                return (
                  <button
                    key={route.id}
                    onClick={() => setSelectedTown(route.id)}
                    className={`p-3 rounded-2xl text-xs font-bold text-center transition-all duration-200 active:scale-95 ${
                      isSelected
                        ? "bg-brand-red text-white shadow-md shadow-brand-red/25 scale-[1.03]"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    }`}
                  >
                    {route.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Crate Slider */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-brand-red" />
                <span>2. Estimated Crate Requirement</span>
              </label>
              <div className="text-base sm:text-lg font-black text-brand-red px-4 py-1 rounded-full bg-red-50 border border-red-200">
                {cratesCount} Crates ({totalBottles.toLocaleString()} Bottles)
              </div>
            </div>

            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={cratesCount}
              onChange={(e) => setCratesCount(Number(e.target.value))}
              className="w-full h-3 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-brand-red"
            />

            <div className="flex justify-between text-[11px] font-semibold text-slate-400">
              <span>5 Crates (Kiosk)</span>
              <span>25 Crates (Cafe / Grocer)</span>
              <span>50 Crates (Hotel / Lounge)</span>
              <span>100+ Crates (Wholesale Depot)</span>
            </div>
          </div>

          {/* Step 3: Interactive Results Box */}
          <div className="rounded-2xl sm:rounded-3xl bg-slate-900 text-white p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-brand-red block">
                  Route Delivery Summary
                </span>
                <h4 className="text-xl font-bold text-white">
                  {activeRoute.name} Fulfillment Route
                </h4>
              </div>

              <div className="px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Free Route Delivery Included</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div className="space-y-1">
                <div className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-brand-red" />
                  Dispatch Frequency
                </div>
                <div className="font-bold text-white">
                  {activeRoute.schedule}
                </div>
                <div className="text-[11px] text-slate-400">
                  {activeRoute.distance}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-brand-red" />
                  Fulfillment Fleet
                </div>
                <div className="font-bold text-white">{estimatedTruck}</div>
                <div className="text-[11px] text-slate-400">
                  Fulfilled from {activeRoute.depot}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-brand-red" />
                  Glass Bottle Exchange
                </div>
                <div className="font-bold text-white">
                  1:1 RGB Empty Deposit
                </div>
                <div className="text-[11px] text-slate-400">
                  Zero bottle deposit fee on equal return
                </div>
              </div>
            </div>

            {/* Action CTA */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-xs text-slate-400 font-medium text-center sm:text-left">
                Need urgent restock or a custom route delivery time? Contact our
                dispatch coordinator directly.
              </span>

              <a
                href="#contact"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-brand-red hover:bg-brand-red-hover text-white font-bold text-xs uppercase tracking-wider shadow-lg hover:scale-105 active:scale-95 transition-all shrink-0"
              >
                <span>Reserve Route Order</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
