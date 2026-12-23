import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Navbar } from "@/components/navigation/Navbar";
import { Footer } from "@/components/footer/Footer";
import { BrandMarquee } from "@/components/ui/BrandMarquee";
import { BranchNetwork } from "@/sections/BranchNetwork";
import { Container } from "@/components/ui/Container";
import {
  MapPin,
  Warehouse,
  Truck,
  Clock,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export const metadata = {
  title: "Branch Network | Mustefa Usman OCCD",
  description:
    "Explore Mustefa Usman OCCD regional distribution depots in Bale Robe and Ginir — high-capacity warehousing, fleet dispatch, and walk-in counter sales.",
};

export default function BranchesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-brand-red selection:text-white">
      <Navbar />

      <main className="flex-1 pt-24">
        {/* Branches Hero Banner */}
        <section className="relative py-20 md:py-28 bg-brand-red text-white overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div
              className="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-25"
              style={{ backgroundImage: "url('/images/warehouse-hub.jpg')" }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-red via-brand-red/90 to-brand-red/80" />
          </div>

          <Container className="relative z-10 text-center max-w-4xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold uppercase tracking-wider backdrop-blur-md">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              <span>Regional Coverage</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Bale Robe & Ginir{" "}
              <span className="text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.6)]">
                Distribution Hubs.
              </span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-white/90 max-w-2xl mx-auto leading-relaxed font-medium">
              Strategically positioned warehouse fulfillment infrastructure
              designed for high-frequency replenishment across key commercial
              zones in Oromia, with modular capacity ready for regional
              expansion.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/contact"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white text-brand-red hover:bg-slate-100 rounded-full h-14 px-8 text-base font-bold shadow-xl hover:scale-105 transition-all"
              >
                <span>Visit a Branch Depot</span>
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </Container>
        </section>

        {/* Brand Marquee */}
        <BrandMarquee />

        {/* Detailed Regional Branch Network Section */}
        <BranchNetwork />

        {/* Depot Facility Highlights with Real Photo */}
        <section className="py-20 sm:py-28 bg-white border-t border-slate-100">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
              <div className="relative rounded-3xl sm:rounded-[2.5rem] overflow-hidden shadow-2xl border-4 border-white group">
                <div className="relative h-[360px] sm:h-[460px] w-full">
                  <Image
                    src="/images/warehouse-hub.jpg"
                    alt="Mustefa Usman OCCD Warehouse Logistics Depot"
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
                </div>

                <div className="absolute bottom-6 left-6 right-6 text-white p-4 rounded-2xl bg-black/50 backdrop-blur-md border border-white/20">
                  <span className="text-xs font-bold text-amber-300 uppercase tracking-wider block">
                    Palletized Warehousing & Staging
                  </span>
                  <p className="text-sm font-semibold text-white/95">
                    Ensuring product authenticity, temperature-protected
                    storage, and high-velocity empty bottle circularity.
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-brand-red">
                  Depot Operations
                </p>

                <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  Modern Facilities Built For Commercial Volume
                </h2>

                <p className="text-slate-600 leading-relaxed text-base">
                  Both our Bale Robe and Ginir facilities operate as
                  dual-purpose hubs: receiving high-volume truckloads from
                  bottling plants and dispatching daily delivery routes while
                  serving walk-in wholesale buyers at dedicated customer service
                  counters.
                </p>

                <div className="space-y-4 pt-2">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-2xl bg-red-50 text-brand-red flex items-center justify-center shrink-0">
                      <Warehouse className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900">
                        Palletized Stock Management
                      </h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        FIFO inventory rotation, batch verification, and clean
                        warehousing maintaining carbonation integrity.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900">
                        Staged Fleet Loading Bays
                      </h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Dedicated vehicle loading docks ensuring early morning
                        departure and predictable route delivery times.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900">
                        1:1 Empty Glass Exchange
                      </h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Dedicated returnable bottle sorting yard guaranteeing
                        fast deposit credit and environmental circularity.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* Operating Hours Banner */}
        <section className="py-20 bg-slate-900 text-white text-center">
          <Container className="space-y-6 max-w-3xl mx-auto">
            <div className="w-12 h-12 rounded-full bg-brand-red/20 text-brand-red mx-auto flex items-center justify-center border border-brand-red/30">
              <Clock className="w-6 h-6" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
              Operating Hours & Depot Visits
            </h2>
            <p className="text-slate-300 text-base leading-relaxed">
              Our branch counters are open Monday through Saturday from{" "}
              <strong>7:30 AM to 6:00 PM</strong> for direct crate purchasing,
              empty bottle drop-off, and account reconciliation.
            </p>
            <div className="pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 bg-brand-red text-white hover:bg-brand-red-hover rounded-full h-14 px-9 text-base font-bold shadow-xl hover:scale-105 transition-all"
              >
                <span>Get Depot Directions</span>
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </Container>
        </section>
      </main>

      <Footer />
    </div>
  );
}
