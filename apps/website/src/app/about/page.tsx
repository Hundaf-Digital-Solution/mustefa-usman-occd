import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Navbar } from "@/components/navigation/Navbar";
import { Footer } from "@/components/footer/Footer";
import { BrandMarquee } from "@/components/ui/BrandMarquee";
import { Container } from "@/components/ui/Container";
import {
  ShieldCheck,
  Truck,
  CheckCircle,
  ArrowRight,
  HeartHandshake,
  Award,
  Users,
} from "lucide-react";

export const metadata = {
  title: "About Us | Mustefa Usman OCCD",
  description:
    "Learn about Mustefa Usman OCCD — authorized Coca-Cola soft drinks distribution enterprise serving Bale Robe, Ginir, and Southwest Oromia.",
};

export default function AboutPage() {
  const VALUES = [
    {
      title: "Reliability on Every Route",
      desc: "Our daily scheduled delivery runs ensure small retailers, kiosks, and hospitality venues never suffer stockouts of cold beverages.",
      icon: Truck,
      color: "bg-red-50 text-brand-red",
    },
    {
      title: "Authenticity & Integrity",
      desc: "Every crate is directly sourced from authorized bottling plants, with sealed carbonation, pure ingredients, and zero counterfeit risk.",
      icon: ShieldCheck,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Digital Accountability",
      desc: "Powered by Hundaf Digital Solution platform for real-time vehicle stock tracking, tamper-resistant audit trails, and automated daily reconciliation.",
      icon: Award,
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Community Partnership",
      desc: "We are proudly locally rooted in Bale Robe and Ginir, supporting over 450 local businesses and creating meaningful regional employment.",
      icon: Users,
      color: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-brand-red selection:text-white">
      <Navbar />

      <main className="flex-1 pt-24">
        {/* Page Hero Banner */}
        <section className="relative py-20 md:py-28 bg-brand-red text-white overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div
              className="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-25"
              style={{ backgroundImage: "url('/images/hero-community.jpg')" }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-red via-brand-red/90 to-brand-red/80" />
          </div>

          <Container className="relative z-10 text-center max-w-4xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold uppercase tracking-wider backdrop-blur-md">
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Our Story & Mission</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Refreshing Bale With Pride,{" "}
              <span className="text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.6)]">
                Purpose & Precision.
              </span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-white/90 max-w-2xl mx-auto leading-relaxed font-medium">
              Mustefa Usman OCCD connects authorized beverage bottling with
              local community access across Bale Robe, Ginir, and Southwest
              Oromia through disciplined logistics and modern digital
              management.
            </p>
          </Container>
        </section>

        {/* Brand Marquee */}
        <BrandMarquee />

        {/* Narrative & Photo Split Section */}
        <section className="py-20 sm:py-28 bg-white">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
              <div className="space-y-6">
                <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-brand-red">
                  Our Background
                </p>

                <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  More Than A Distributor. The Supply Backbone of Our Community.
                </h2>

                <p className="text-slate-600 leading-relaxed text-base">
                  Mustefa Usman OCCD was established to solve one of the most
                  pressing challenges for commercial businesses in the Bale
                  Zone: unpredictable beverage supply. An empty refrigerator at
                  a local restaurant or grocery kiosk directly hurts business
                  owners and leaves customers dissatisfied.
                </p>

                <p className="text-slate-600 leading-relaxed text-base">
                  Through our centralized warehouse distribution hubs in{" "}
                  <strong>Bale Robe</strong> and <strong>Ginir</strong>,
                  combined with our dedicated mobile sales fleet, we bring
                  fresh, ice-cold Coca-Cola, Sprite, Fanta, and Ambo Mineral
                  Water directly to store counters on fixed, dependable
                  schedules.
                </p>

                <div className="pt-2 space-y-3">
                  <div className="flex items-center gap-3 text-sm font-semibold text-slate-800">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Authorized official Coca-Cola regional partner in Ethiopia
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm font-semibold text-slate-800">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Dual warehouse depots with high-capacity pallet storage
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm font-semibold text-slate-800">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Independent vehicle stock tracking and daily
                      reconciliation
                    </span>
                  </div>
                </div>
              </div>

              {/* Real Photography Frame */}
              <div className="relative rounded-3xl sm:rounded-[2.5rem] overflow-hidden shadow-2xl border-4 border-white group">
                <div className="relative h-[380px] sm:h-[480px] w-full">
                  <Image
                    src="/images/retail-delivery.jpg"
                    alt="Mustefa Usman OCCD Delivery to Retail Merchant"
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                </div>

                <div className="absolute bottom-6 left-6 right-6 text-white p-4 rounded-2xl bg-black/40 backdrop-blur-md border border-white/20">
                  <span className="text-xs font-bold text-amber-300 uppercase tracking-wider block">
                    Direct-Store Delivery (DSD)
                  </span>
                  <p className="text-sm font-semibold text-white/95">
                    Building lasting partnerships with over 450 neighborhood
                    grocers and hospitality providers across Bale.
                  </p>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* 4 Core Pillars Grid matching familysacco.com */}
        <section className="py-20 sm:py-28 bg-gray-50/70 border-t border-slate-100">
          <Container className="space-y-16">
            <div className="text-center max-w-3xl mx-auto space-y-4">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-brand-red">
                Core Operating Values
              </p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
                Built on Trust. Driven by Excellence.
              </h2>
              <p className="text-slate-600 text-base max-w-xl mx-auto">
                Every operational decision we make reflects our responsibility
                to our commercial partners and communities.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {VALUES.map((val, idx) => {
                const Icon = val.icon;
                return (
                  <div
                    key={idx}
                    className="p-8 rounded-3xl bg-white border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between space-y-6"
                  >
                    <div className="space-y-4">
                      <div
                        className={`w-14 h-14 rounded-2xl ${val.color} flex items-center justify-center shadow-xs`}
                      >
                        <Icon className="w-7 h-7" />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900">
                        {val.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {val.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Container>
        </section>

        {/* Call to Action Bar */}
        <section className="py-20 bg-brand-red text-white text-center">
          <Container className="space-y-6 max-w-3xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
              Ready to Partner With Mustefa Usman OCCD?
            </h2>
            <p className="text-white/90 text-base sm:text-lg">
              Contact our distribution dispatch desk to register your business
              and get scheduled on our next vehicle delivery route.
            </p>
            <div className="pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 bg-white text-brand-red hover:bg-slate-100 rounded-full h-14 px-9 text-base font-bold shadow-xl hover:scale-105 transition-all"
              >
                <span>Register Your Shop</span>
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
