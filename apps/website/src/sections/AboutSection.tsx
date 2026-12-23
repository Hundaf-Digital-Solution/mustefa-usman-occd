import { CheckCircle, Warehouse, Truck, RefreshCw, Users } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function AboutSection() {
  const PILLARS = [
    {
      icon: Warehouse,
      title: "Warehouse Distribution Hubs",
      desc: "High-capacity storage facilities in Bale Robe and Ginir managing palletized stock, batch verification, and returnable bottle crates.",
    },
    {
      icon: Truck,
      title: "Vehicle-Based Mobile Delivery",
      desc: "Direct-Store Delivery (DSD) fleet dispatching loaded delivery trucks directly to neighborhood grocers, hotels, and dining establishments.",
    },
    {
      icon: Users,
      title: "Branch Counter Direct Sales",
      desc: "Walk-in purchasing counters at our branch depots serving local commercial clients, bulk buyers, and event caterers with instant fulfillment.",
    },
    {
      icon: RefreshCw,
      title: "RGB Empty Bottle Management",
      desc: "Closed-loop returnable glass bottle deposit exchange and reconciliation, preserving packaging integrity and economic sustainability.",
    },
  ];

  return (
    <section
      id="about"
      className="py-20 sm:py-28 bg-slate-50 relative overflow-hidden"
    >
      {/* Decorative background grid */}
      <div className="absolute inset-0 bg-dot-pattern opacity-60 pointer-events-none" />

      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Company Identity"
          title="More Than Distribution."
          highlight="We Keep Refreshment Moving."
          subtitle="Mustefa Usman OCCD bridges premier beverage production with local community access through disciplined warehousing, fleet logistics, and dedicated customer service."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Visual Story Card */}
          <div className="lg:col-span-5 space-y-4">
            <div className="relative rounded-3xl overflow-hidden border border-slate-200 bg-white p-6 shadow-xl space-y-6">
              <div className="relative h-64 sm:h-72 w-full rounded-2xl overflow-hidden bg-gradient-to-tr from-slate-900 via-occd-burgundy to-occd-red-600 flex flex-col justify-between p-6 text-white">
                {/* Visual badge */}
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/20">
                    Distribution Network
                  </span>
                  <div className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm p-1.5 flex items-center justify-center">
                    <Truck className="w-5 h-5 text-white" />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-2xl font-extrabold text-white">
                    Bale Robe & Ginir
                  </div>
                  <p className="text-xs text-red-100/90 leading-relaxed">
                    Two strategically located hubs supplying soft drinks, sodas,
                    and mineral water to commercial retailers across Oromia.
                  </p>
                </div>
              </div>

              {/* Verified Operational Commitments */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Operational Standards
                </h4>
                <div className="space-y-2 text-sm text-slate-700">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Daily vehicle load dispatch & route scheduling</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Authorized genuine beverage brand portfolio</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>
                      End-of-day stock reconciliation & inventory tracking
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: 4 Core Pillars Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={idx}
                  className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md hover:border-occd-red-200 transition-all space-y-3 group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-red-50 text-occd-red-500 flex items-center justify-center group-hover:bg-occd-red-500 group-hover:text-white transition-colors shadow-sm">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-occd-red-600 transition-colors">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
