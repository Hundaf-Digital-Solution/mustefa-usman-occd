"use client";

import React from "react";
import Image from "next/image";
import { Truck, ShieldCheck, MapPin, Phone, Mail } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-[#111111] text-[#F4F4F5] pt-16 pb-10 border-t border-slate-800 relative overflow-hidden">
      {/* Decorative top red accent gradient line */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-brand-red to-transparent" />

      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
          {/* Col 1: Brand & Logo */}
          <div className="flex flex-col gap-4">
            <a href="#hero" className="flex items-center gap-3 group mb-2">
              <div className="relative w-12 h-12 rounded-full overflow-hidden bg-white p-1 border border-white/20 shadow-md">
                <Image
                  src="/logo/occd-logo.png"
                  alt="Mustefa Usman OCCD Logo"
                  width={48}
                  height={48}
                  className="object-contain w-full h-full"
                />
              </div>

              <div>
                <span className="text-base font-extrabold text-white tracking-tight block">
                  MUSTEFA USMAN
                </span>
                <span className="text-[10px] font-bold tracking-widest text-brand-red uppercase block">
                  OCCD DISTRIBUTION
                </span>
              </div>
            </a>

            <p className="text-sm text-gray-400 leading-relaxed">
              Authorized regional beverage distribution enterprise ensuring
              reliable, ice-cold soft drink replenishment, Direct-Store Delivery
              fleet runs, and depot counter fulfillment across Bale Robe, Ginir,
              and Southwest Oromia.
            </p>

            <div className="flex items-center gap-4 mt-2">
              <a
                href="https://t.me"
                target="_blank"
                rel="noreferrer"
                className="text-sm text-gray-400 hover:text-brand-red transition-colors"
              >
                Telegram Channel
              </a>
              <span className="text-gray-600">•</span>
              <a
                href="#contact"
                className="text-sm text-gray-400 hover:text-brand-red transition-colors"
              >
                Route Support
              </a>
            </div>
          </div>

          {/* Col 2: Explore */}
          <div>
            <h4 className="font-semibold text-white mb-6 uppercase text-sm tracking-wider">
              Explore
            </h4>
            <ul className="flex flex-col gap-3">
              <li>
                <a
                  href="#products"
                  className="text-sm text-gray-400 hover:text-brand-red transition-colors"
                >
                  Beverage Portfolio
                </a>
              </li>
              <li>
                <a
                  href="#about"
                  className="text-sm text-gray-400 hover:text-brand-red transition-colors"
                >
                  About Mustefa Usman OCCD
                </a>
              </li>
              <li>
                <a
                  href="#distribution"
                  className="text-sm text-gray-400 hover:text-brand-red transition-colors"
                >
                  Distribution Model
                </a>
              </li>
              <li>
                <a
                  href="#branches"
                  className="text-sm text-gray-400 hover:text-brand-red transition-colors"
                >
                  Bale Robe & Ginir Depots
                </a>
              </li>
              <li>
                <a
                  href="#packaging"
                  className="text-sm text-gray-400 hover:text-brand-red transition-colors"
                >
                  RGB Returnable Packaging
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: Regional Depots */}
          <div>
            <h4 className="font-semibold text-white mb-6 uppercase text-sm tracking-wider">
              Regional Hubs
            </h4>
            <div className="flex flex-col gap-4 text-sm text-gray-400">
              <div className="space-y-1">
                <div className="text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-brand-red" />
                  Bale Robe Central Mega Depot
                </div>
                <p className="text-xs text-gray-400">
                  Main Commercial Corridor, Robe, Bale Zone, Oromia
                </p>
                <span className="text-[11px] text-emerald-400 font-semibold">
                  Active Daily Dispatch
                </span>
              </div>

              <div className="space-y-1 pt-1 border-t border-gray-800">
                <div className="text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-brand-red" />
                  Ginir Central Distribution Depot
                </div>
                <p className="text-xs text-gray-400">
                  Depot Complex, Ginir Commercial Zone, Bale
                </p>
                <span className="text-[11px] text-emerald-400 font-semibold">
                  Active Fleet Dispatch
                </span>
              </div>
            </div>
          </div>

          {/* Col 4: Quality & Compliance */}
          <div>
            <h4 className="font-semibold text-white mb-6 uppercase text-sm tracking-wider">
              Authorized Guarantee
            </h4>
            <ul className="flex flex-col gap-3 text-sm text-gray-400">
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-brand-red shrink-0 mt-0.5" />
                <span>100% Genuine Coca-Cola Certified Portfolio</span>
              </li>
              <li className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-brand-red shrink-0 mt-0.5" />
                <span>Direct-Store Delivery (DSD) Fleet Verification</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-brand-red shrink-0 mt-0.5" />
                <span>Closed-Loop Returnable Glass Bottle Recycling</span>
              </li>
              <li className="pt-2">
                <a
                  href="#contact"
                  className="inline-block px-5 py-2 rounded-full bg-white/10 hover:bg-white text-white hover:text-black font-bold text-xs uppercase tracking-wider transition-all"
                >
                  Contact Dispatch Desk
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar matching familysacco.com */}
        <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-gray-500">
          <p className="text-center md:text-left">
            © {new Date().getFullYear()} Mustefa Usman OCCD. All rights
            reserved. Official Soft Drinks & Beverage Distributor.
          </p>
          <div className="flex items-center gap-5 text-gray-400">
            <span className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-brand-red" />
              <span>Route Dispatch: +251 91 100 0000</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-brand-red" />
              <span>dispatch@mustefausman-occd.et</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
