import React from "react";
import { Navbar } from "@/components/navigation/Navbar";
import { Footer } from "@/components/footer/Footer";
import { BrandMarquee } from "@/components/ui/BrandMarquee";
import { ContactSection } from "@/sections/ContactSection";
import { Container } from "@/components/ui/Container";
import { Phone, MapPin, Building2 } from "lucide-react";
import { BRANCHES_DATA } from "@/data/branches";

export const metadata = {
  title: "Contact & Route Orders | Mustefa Usman OCCD",
  description:
    "Order beverage crates and connect with Mustefa Usman OCCD distribution coordinators in Bale Robe and Ginir.",
};

export default function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-brand-red selection:text-white">
      <Navbar />

      <main className="flex-1 pt-24">
        {/* Contact Hero Banner */}
        <section className="relative py-20 md:py-28 bg-brand-red text-white overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div
              className="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-25"
              style={{ backgroundImage: "url('/images/retail-delivery.jpg')" }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-red via-brand-red/90 to-brand-red/80" />
          </div>

          <Container className="relative z-10 text-center max-w-4xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold uppercase tracking-wider backdrop-blur-md">
              <Phone className="w-3.5 h-3.5" />
              <span>Direct Customer & Route Support</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Connect With OCCD.{" "}
              <span className="text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.6)]">
                We Are Ready to Deliver.
              </span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-white/90 max-w-2xl mx-auto leading-relaxed font-medium">
              Looking to stock authentic soft drinks for your retail shop, cafe,
              restaurant, or special celebration? Reach out to our regional
              distribution coordinators in Bale Robe and Ginir.
            </p>
          </Container>
        </section>

        {/* Brand Marquee */}
        <BrandMarquee />

        {/* Contact Section with Inquiry Form & Branch Cards */}
        <ContactSection />

        {/* Depot Addresses & Phone Numbers Grid */}
        <section className="py-20 bg-slate-900 text-white">
          <Container className="space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-brand-red">
                Direct Contact
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                Visit or Call Our Operational Hubs
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              {BRANCHES_DATA.map((branch) => (
                <div
                  key={branch.id}
                  className="p-8 rounded-3xl bg-slate-800/90 border border-slate-700 space-y-4 shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-brand-red uppercase tracking-widest">
                      {branch.code}
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      Open Mon – Sat
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold text-white">
                    {branch.name}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {branch.headline}
                  </p>

                  <div className="pt-4 border-t border-slate-700/80 space-y-2 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-brand-red shrink-0" />
                      <span className="font-bold text-white">
                        {branch.zone}, {branch.region}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-brand-red shrink-0" />
                      <span>{branch.storageType}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Container>
        </section>
      </main>

      <Footer />
    </div>
  );
}
