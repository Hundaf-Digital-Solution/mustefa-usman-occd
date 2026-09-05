import React from "react";
import { MapPin, Truck, Store, Smile } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function BrandStory() {
  const STAGES = [
    {
      title: "1. The Regional Warehouse",
      desc: "Pallets of genuine Coca-Cola, Sprite, Fanta, and Ambo Wuha arrive fresh and are staged in our Bale Robe and Ginir distribution centers.",
      icon: MapPin,
    },
    {
      title: "2. The Loading Bay",
      desc: "Each morning, our dispatch teams organize crates into vehicles according to neighborhood merchant orders and pre-set routes.",
      icon: Truck,
    },
    {
      title: "3. The Store Doorstep",
      desc: "Drivers arrive at kiosks, hotels, and retail groceries, exchanging empty glass crates for ice-cold full bottles.",
      icon: Store,
    },
    {
      title: "4. The Refreshment Moment",
      desc: "Consumers open an ice-cold bottle during lunch, gatherings, or on-the-go moments, enjoying perfect carbonation and crisp taste.",
      icon: Smile,
    },
  ];

  return (
    <section className="py-20 sm:py-28 bg-slate-50 relative overflow-hidden">
      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Brand Narrative"
          title="Every Bottle Has a Journey."
          highlight="From Factory to First Sip."
          subtitle="Behind every refreshing sip is an intricate chain of logistics, early mornings, and trusted local relationships."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            return (
              <div
                key={idx}
                className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md hover:border-occd-red-200 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-red-50 text-occd-red-500 flex items-center justify-center border border-red-100">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-slate-900">
                    {stage.title}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {stage.desc}
                  </p>
                </div>

                <div className="text-[10px] font-bold text-occd-red-500 uppercase tracking-widest pt-3 border-t border-slate-100">
                  Step 0{idx + 1}
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
