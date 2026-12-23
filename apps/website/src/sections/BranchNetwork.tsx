import React from "react";
import { Warehouse, CheckCircle2, ArrowRight, PlusCircle } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BRANCHES_DATA } from "@/data/branches";

export function BranchNetwork() {
  return (
    <section
      id="branches"
      className="py-20 sm:py-28 bg-slate-900 text-white relative overflow-hidden"
    >
      {/* Decorative red arc backdrop */}
      <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] bg-occd-red-600/15 rounded-full blur-[140px] pointer-events-none" />

      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Regional Coverage"
          title="Our Distribution Network."
          highlight="Anchored in Bale Robe & Ginir."
          subtitle="Operating multi-branch fulfillment infrastructure designed for high-frequency replenishment across key commercial zones in Oromia, with modular capacity ready for future regional expansion."
          lightMode
        />

        {/* Branch Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {BRANCHES_DATA.map((branch) => (
            <div
              key={branch.id}
              className="rounded-3xl bg-slate-800/90 border border-slate-700/80 p-8 shadow-xl flex flex-col justify-between space-y-6 hover:border-occd-red-500/80 transition-all group"
            >
              <div className="space-y-5">
                {/* Header Badge */}
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-occd-red-400 block">
                      {branch.code} • {branch.region}
                    </span>
                    <h3 className="text-2xl font-extrabold text-white group-hover:text-occd-red-400 transition-colors">
                      {branch.name}
                    </h3>
                  </div>

                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {branch.status}
                  </span>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {branch.description}
                </p>

                {/* Capabilities list */}
                <div className="space-y-2.5 pt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Depot Capabilities & Services
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                    {branch.capabilities.map((cap, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-occd-red-400 shrink-0 mt-0.5" />
                        <span>{cap}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action */}
              <div className="pt-4 border-t border-slate-700/70 flex items-center justify-between">
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Warehouse className="w-4 h-4 text-occd-red-400" />
                  <span>{branch.storageType}</span>
                </div>

                <a
                  href="#contact"
                  className="text-xs font-bold text-occd-red-400 hover:text-white flex items-center gap-1.5 transition-colors"
                >
                  Order From This Branch
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* Future Expansion Architecture Banner */}
        <div className="rounded-3xl border border-dashed border-slate-700 bg-slate-800/40 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-occd-red-500/20 text-occd-red-400 flex items-center justify-center shrink-0 border border-occd-red-500/30">
              <PlusCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-bold text-white">
                Multi-Branch Scalable Architecture
              </h4>
              <p className="text-xs sm:text-sm text-slate-400 max-w-xl">
                Mustefa Usman OCCD is engineered to support future branch
                additions seamlessly across new zones, establishing standardized
                inventory management and vehicle operations in every hub.
              </p>
            </div>
          </div>

          <a
            href="#contact"
            className="shrink-0 px-5 py-3 rounded-full bg-white/10 hover:bg-white text-white hover:text-slate-900 text-xs font-bold uppercase tracking-wider transition-all border border-white/20"
          >
            Regional Inquiries
          </a>
        </div>
      </Container>
    </section>
  );
}
