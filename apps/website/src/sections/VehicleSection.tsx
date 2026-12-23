import React from "react";
import { Truck, ShieldCheck, Gauge, Clock } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function VehicleSection() {
  const FLEET_FEATURES = [
    {
      icon: Clock,
      title: "Scheduled Morning Dispatch",
      desc: "Every morning, dedicated route trucks are loaded with verified pallets and dispatched across commercial routes.",
    },
    {
      icon: ShieldCheck,
      title: "Crate & Bottle Security",
      desc: "Reinforced truck beds specifically configured for stable stacking of returnable glass bottle crates and PET cartons.",
    },
    {
      icon: Gauge,
      title: "Daily Route Accountability",
      desc: "Drivers record deliveries, collect empty crates, and reconcile both cash and stock upon returning to the branch depot.",
    },
  ];

  return (
    <section className="py-20 sm:py-28 bg-white relative overflow-hidden">
      {/* Background speed/motion lines motif inspired by logo */}
      <div className="absolute top-1/2 left-0 w-72 h-1 bg-gradient-to-r from-transparent via-occd-red-200 to-transparent" />
      <div className="absolute top-1/2 left-10 w-96 h-1 bg-gradient-to-r from-transparent via-occd-red-300 to-transparent translate-y-3" />

      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Logistics & Fleet"
          title="We Keep Business Moving."
          highlight="Fleet Logistics Driven by Service."
          subtitle="Directly reflecting the red delivery truck at the heart of the OCCD logo, our mobile distribution fleet ensures consistent retail replenishment across town and country."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Visual Truck Logistics Card */}
          <div className="lg:col-span-6 relative">
            <div className="rounded-3xl bg-gradient-to-br from-occd-red-500 via-occd-red-600 to-occd-burgundy p-8 text-white shadow-2xl space-y-8 relative overflow-hidden">
              {/* Decorative motion streaks */}
              <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-white/10 blur-3xl pointer-events-none" />
              <div className="absolute top-0 right-0 w-32 h-1 bg-white/30" />
              <div className="absolute top-3 right-0 w-48 h-1 bg-white/20" />
              <div className="absolute top-6 right-0 w-24 h-1 bg-white/10" />

              <div className="space-y-4 relative z-10">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold uppercase tracking-wider backdrop-blur-sm">
                  <Truck className="w-4 h-4" />
                  Mobile Sales & Direct Store Delivery
                </div>

                <h3 className="text-3xl font-extrabold text-white leading-tight">
                  From Loading Bays to Retail Refrigerators
                </h3>

                <p className="text-sm text-red-100 leading-relaxed">
                  Our mobile sales drivers serve as trusted brand ambassadors,
                  ensuring neighborhood retail shops, cafes, and restaurants
                  receive fresh, cold beverages without having to travel to
                  distant wholesale markets.
                </p>
              </div>

              {/* Truck status bar */}
              <div className="p-4 rounded-2xl bg-black/20 backdrop-blur-md border border-white/15 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-red-200 block text-[10px] uppercase font-bold">
                    Channels Covered
                  </span>
                  <span className="font-extrabold text-white text-sm">
                    Kiosks, Cafes & Grocers
                  </span>
                </div>
                <div>
                  <span className="text-red-200 block text-[10px] uppercase font-bold">
                    Crate Handling
                  </span>
                  <span className="font-extrabold text-white text-sm">
                    RGB Full Exchange
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Feature List */}
          <div className="lg:col-span-6 space-y-6">
            {FLEET_FEATURES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="p-6 rounded-3xl bg-slate-50 border border-slate-200/80 hover:border-occd-red-200 hover:bg-white hover:shadow-md transition-all flex items-start gap-4"
                >
                  <div className="w-12 h-12 rounded-2xl bg-red-50 text-occd-red-500 flex items-center justify-center shrink-0 border border-red-100">
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-slate-900">
                      {item.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
