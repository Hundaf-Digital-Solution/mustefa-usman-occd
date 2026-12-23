import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Navbar } from "@/components/navigation/Navbar";
import { Footer } from "@/components/footer/Footer";
import { BrandMarquee } from "@/components/ui/BrandMarquee";
import { PlayfulRouteCalculator } from "@/components/ui/PlayfulRouteCalculator";
import { Container } from "@/components/ui/Container";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Sparkles,
} from "lucide-react";

export const metadata = {
  title: "Operations & Sales System | Mustefa Usman OCCD",
  description:
    "Explore the operational flow of Mustefa Usman OCCD — powered by Hundaf Digital Solution platform for mobile vehicle sales, warehouse inventory, and automated reconciliation.",
};

export default function OperationsPage() {
  const CHANNELS = [
    {
      id: "channel-1",
      title: "Channel 1: Mobile Vehicle Sales (DSD)",
      subtitle: "Direct-Store Delivery to Grocers, Cafes & Hotels",
      desc: "Branch Admin loads vehicle stock → Driver sells to customers (Cash, Credit, Bank Transfer, or Mobile Money) → Vehicle stock updates in real time → Driver returns and Branch Admin reconciles stock and money.",
      badge: "Fleet Route Delivery",
      color: "border-brand-red/30 bg-red-50/40",
      steps: [
        "1. Select Active Driver & Vehicle",
        "2. Load Products & Quantities from Warehouse",
        "3. Confirm Independent Vehicle Inventory",
        "4. Driver Conducts Mobile Route Sales",
        "5. End-of-Day Return & Reconciliation",
      ],
    },
    {
      id: "channel-2",
      title: "Channel 2: Branch Counter Direct Sales",
      subtitle: "Instant Depot Walk-In Counter Purchasing",
      desc: "Walk-in customers visit the Bale Robe or Ginir branch depot → Branch Admin sells directly from warehouse stock (Cash, Credit, Transfer) → Warehouse stock updates in real time → Recorded into the unified reporting chain.",
      badge: "Depot Counter Sales",
      color: "border-blue-500/30 bg-blue-50/40",
      steps: [
        "1. Walk-In Customer Visits Depot",
        "2. Branch Admin Opens Direct Sale",
        "3. Select Customer & Payment Method",
        "4. Confirm Sale & Reduce Warehouse Stock",
        "5. Automatically Consolidated in Reports",
      ],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-brand-red selection:text-white">
      <Navbar />

      <main className="flex-1 pt-24">
        {/* Operations Hero Banner */}
        <section className="relative py-20 md:py-28 bg-brand-red text-white overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div
              className="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-25"
              style={{ backgroundImage: "url('/images/delivery-truck.jpg')" }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-red via-brand-red/90 to-brand-red/80" />
          </div>

          <Container className="relative z-10 text-center max-w-4xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold uppercase tracking-wider backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Hundaf Digital Solution Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Distribution, Inventory &{" "}
              <span className="text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.6)]">
                Mobile Sales Management.
              </span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-white/90 max-w-2xl mx-auto leading-relaxed font-medium">
              Purpose-built around the{" "}
              <strong>
                Branch → Warehouse → Vehicle → Driver → Customer → Payment →
                Reconciliation
              </strong>{" "}
              flow. Engineered for real distribution accountability across Bale
              Robe and Ginir.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="#channels"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white text-brand-red hover:bg-slate-100 rounded-full h-14 px-8 text-base font-bold shadow-xl hover:scale-105 transition-all"
              >
                <span>View Operational Flow</span>
                <ArrowRight className="w-5 h-5" />
              </a>
            </div>
          </Container>
        </section>

        {/* Brand Marquee */}
        <BrandMarquee />

        {/* The Two Core Sales Channels (PDF Section 4 & 5) */}
        <section id="channels" className="py-20 sm:py-28 bg-white">
          <Container className="space-y-16">
            <div className="text-center max-w-3xl mx-auto space-y-4">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-brand-red">
                Operational Architecture
              </p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
                Two Integrated Sales Channels. One Unified Ledger.
              </h2>
              <p className="text-slate-600 text-base max-w-xl mx-auto">
                Branch warehouse stock supplies mobile fleet vehicles for
                city-wide distribution, while simultaneously supporting direct
                counter walk-in purchases.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {CHANNELS.map((ch) => (
                <div
                  key={ch.id}
                  className={`p-8 sm:p-10 rounded-3xl sm:rounded-[2.5rem] border-2 ${ch.color} shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between space-y-8`}
                >
                  <div className="space-y-4">
                    <span className="text-[11px] font-extrabold uppercase tracking-widest px-3.5 py-1 rounded-full bg-white text-brand-red shadow-xs border border-red-100 inline-block">
                      {ch.badge}
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                      {ch.title}
                    </h3>
                    <p className="text-sm font-bold text-brand-red">
                      {ch.subtitle}
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {ch.desc}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200/80">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Operational Workflow Steps
                    </div>
                    {ch.steps.map((st, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-800"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{st}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Container>
        </section>

        {/* Daily Stock Movement Worked Example (PDF Section 5.2 - 5.4) */}
        <section className="py-20 sm:py-28 bg-slate-50 border-y border-slate-200/80">
          <Container className="space-y-12">
            <div className="text-center max-w-3xl mx-auto space-y-4">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-brand-red">
                Distribution Rigor & Integrity
              </p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
                Daily Reconciliation & Driver Accountability
              </h2>
              <p className="text-slate-600 text-base max-w-xl mx-auto">
                No unexplained stock loss. Every bottle loaded, sold, and
                returned is verified at day-end with automated discrepancy
                detection.
              </p>
            </div>

            {/* Reconciliation Worked Example Table Card */}
            <div className="max-w-4xl mx-auto rounded-3xl sm:rounded-[2.5rem] bg-white border border-slate-200 shadow-xl overflow-hidden">
              <div className="bg-slate-900 text-white p-6 sm:p-8 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-brand-red block">
                    Worked Operational Example
                  </span>
                  <h4 className="text-xl font-bold text-white">
                    Vehicle 01 • Daily Reconciliation Check
                  </h4>
                </div>
                <div className="px-4 py-1.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>300 Loaded = 200 Sold + 100 Remaining ✓</span>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-center">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                    <div className="text-xs text-slate-500 font-semibold">
                      Warehouse Stock (Before)
                    </div>
                    <div className="text-2xl font-black text-slate-900">
                      1,000
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Bottles Available
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-red-50/70 border border-red-100 space-y-1">
                    <div className="text-xs text-brand-red font-semibold">
                      Loaded on Vehicle
                    </div>
                    <div className="text-2xl font-black text-brand-red">
                      300
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Independent Fleet Stock
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                    <div className="text-xs text-emerald-700 font-semibold">
                      Sold by Driver
                    </div>
                    <div className="text-2xl font-black text-emerald-700">
                      200
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Cash, Credit & Transfer
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-1">
                    <div className="text-xs text-blue-700 font-semibold">
                      Returned to Branch
                    </div>
                    <div className="text-2xl font-black text-blue-700">100</div>
                    <div className="text-[10px] text-slate-400">
                      Reconciled Verified
                    </div>
                  </div>
                </div>

                {/* Financial Breakdown from PDF Section 5.3 */}
                <div className="rounded-2xl bg-slate-900 text-white p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <span className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
                      Payment & Credit Capture Summary
                    </span>
                    <span className="text-xs font-bold text-slate-400">
                      Total Recorded: 2,540 ETB
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="space-y-1">
                      <span className="text-slate-400">
                        Cash Sales Collected
                      </span>
                      <div className="text-base font-bold text-emerald-400">
                        600 ETB
                      </div>
                      <div className="text-[10px] text-slate-400">
                        12 x Coca-Cola 350ml
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-slate-400">
                        Credit Account Sales
                      </span>
                      <div className="text-base font-bold text-amber-400">
                        1,440 ETB
                      </div>
                      <div className="text-[10px] text-slate-400">
                        24 x Fanta 500ml (Retail Shop A)
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-slate-400">
                        Bank / Telebirr Mobile Transfer
                      </span>
                      <div className="text-base font-bold text-cyan-400">
                        500 ETB
                      </div>
                      <div className="text-[10px] text-slate-400">
                        10 x Ambo Water 1L
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Discrepancy Detection:</strong> Any variance in
                    returned stock or collected funds is automatically
                    highlighted for the Branch Admin to investigate. Unexplained
                    stock loss cannot be silently absorbed; all adjustments
                    require management authorization and are recorded in the
                    permanent audit trail.
                  </p>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* Interactive Route Calculator */}
        <PlayfulRouteCalculator />

        {/* Real Vehicle Delivery Photo Showcase */}
        <section className="py-20 bg-white">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div className="space-y-6">
                <span className="text-xs font-extrabold uppercase tracking-widest text-brand-red">
                  Fleet Delivery Standard
                </span>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight">
                  Mobile Delivery Fleet Navigating Bale Routes Daily
                </h2>
                <p className="text-slate-600 text-base leading-relaxed">
                  Our fleet of dedicated Isuzu delivery trucks is custom-fitted
                  for palletized glass crates and PET packs. With disciplined
                  morning dispatch schedules, drivers cover primary commercial
                  corridors, ensuring prompt retail shelf replenishment and
                  empty crate returns.
                </p>
                <div className="pt-2">
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-brand-red text-white font-bold text-sm uppercase tracking-wider hover:bg-brand-red-hover shadow-lg transition-all hover:scale-105"
                  >
                    <span>Request Route Delivery Schedule</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="relative rounded-3xl sm:rounded-[2.5rem] overflow-hidden shadow-2xl border-4 border-white group">
                <div className="relative h-[340px] sm:h-[420px] w-full">
                  <Image
                    src="/images/delivery-truck.jpg"
                    alt="Mustefa Usman OCCD Delivery Truck"
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                </div>
                <div className="absolute bottom-6 left-6 right-6 text-white p-4 rounded-2xl bg-black/40 backdrop-blur-md border border-white/20">
                  <span className="text-xs font-bold text-amber-300 uppercase tracking-wider block">
                    Bale Robe Corridor
                  </span>
                  <p className="text-sm font-semibold text-white/95">
                    Operating across Bale Robe, Ginir, Goba, Agarfa, and
                    surrounding Southwest Oromia routes.
                  </p>
                </div>
              </div>
            </div>
          </Container>
        </section>
      </main>

      <Footer />
    </div>
  );
}
