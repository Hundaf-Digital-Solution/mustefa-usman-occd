import {
  Warehouse,
  Truck,
  ShoppingBag,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function DistributionStory() {
  const STEPS = [
    {
      step: "01",
      title: "Warehouse Stock",
      badge: "Intake & Inventory",
      desc: "Beverages arrive directly from regional bottling plants into our Bale Robe and Ginir warehouses, where full pallets of glass and PET crates are verified and organized.",
      icon: Warehouse,
    },
    {
      step: "02",
      title: "Vehicle Loading",
      badge: "Dispatch & Staging",
      desc: "Dedicated delivery trucks are loaded early each morning according to customer pre-orders and scheduled neighborhood distribution routes.",
      icon: Truck,
    },
    {
      step: "03",
      title: "Route Delivery",
      badge: "Direct-Store Delivery",
      desc: "Our drivers and mobile sales representatives navigate commercial routes, delivering fresh cold crates right to grocers, kiosks, hotels, and cafes.",
      icon: ShoppingBag,
    },
    {
      step: "04",
      title: "Customer Sale",
      badge: "Fulfillment & Returns",
      desc: "Retailers receive verified beverage crates, settle invoices via cash, mobile payment, or approved credit, and exchange returnable empty glass crates.",
      icon: ReceiptText,
    },
    {
      step: "05",
      title: "Reconciliation",
      badge: "Audit & Replenishment",
      desc: "Vehicles return to the branch depot for end-of-day empty bottle counts, revenue auditing, and replenishment staging for the next morning.",
      icon: RefreshCw,
    },
  ];

  return (
    <section
      id="distribution"
      className="py-20 sm:py-28 bg-white relative overflow-hidden"
    >
      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Operational Journey"
          title="From Our Warehouse"
          highlight="To Your Doorstep."
          subtitle="Every bottle follows a transparent, disciplined distribution chain engineered to guarantee product authenticity, fresh carbonation, and dependable retail replenishment."
        />

        {/* 5-Step Process Timeline */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 relative">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="relative rounded-3xl p-6 bg-slate-50 border border-slate-200/80 hover:border-occd-red-300 hover:bg-white hover:shadow-xl transition-all flex flex-col justify-between space-y-5 group"
              >
                {/* Step Number & Icon */}
                <div className="flex items-center justify-between">
                  <span className="text-3xl font-black text-slate-300 group-hover:text-occd-red-500 transition-colors">
                    {item.step}
                  </span>
                  <div className="w-10 h-10 rounded-2xl bg-white text-slate-700 group-hover:bg-occd-red-500 group-hover:text-white flex items-center justify-center shadow-sm border border-slate-200 group-hover:border-occd-red-500 transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-occd-red-600 block">
                    {item.badge}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-occd-red-600 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
