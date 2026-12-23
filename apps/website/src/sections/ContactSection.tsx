"use client";

import React, { useState } from "react";
import { Send, MapPin, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BRANCHES_DATA } from "@/data/branches";
import { COMPANY_CONTACT_INFO } from "@/data/navigation";

export function ContactSection() {
  const [formData, setFormData] = useState({
    name: "",
    contactInfo: "",
    branch: "Bale Robe Branch",
    inquiryType: "Retail Order Delivery",
    message: "",
  });

  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formData.name.trim() ||
      !formData.contactInfo.trim() ||
      !formData.message.trim()
    ) {
      setStatus("error");
      setErrorMessage(
        "Please fill in your name, contact phone/email, and inquiry details.",
      );
      return;
    }

    setStatus("submitting");
    // Simulate brief client submission
    setTimeout(() => {
      setStatus("success");
    }, 800);
  };

  return (
    <section
      id="contact"
      className="py-20 sm:py-28 bg-slate-50 relative overflow-hidden"
    >
      <Container className="relative z-10 space-y-16">
        <SectionHeading
          badge="Get in Touch"
          title="Connect With OCCD."
          highlight="We Are Ready to Deliver."
          subtitle="Looking to stock authentic soft drinks for your retail store, cafe, restaurant, or special event? Reach out to our distribution coordinators today."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Branch Locations & Operations */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm space-y-6">
              <div className="space-y-2">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-occd-red-600 block">
                  Regional Warehouses
                </span>
                <h3 className="text-xl font-bold text-slate-900">
                  Mustefa Usman OCCD Hubs
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Direct visits and walk-in counter purchases are welcome at
                  both branch facilities during operating hours.
                </p>
              </div>

              {/* Branch Cards */}
              <div className="space-y-3.5">
                {BRANCHES_DATA.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-occd-red-500" />
                        {b.name}
                      </h4>
                      <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                        Active Hub
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 pl-5">
                      {b.region} • {b.zone}
                    </div>
                    <div className="text-[11px] text-slate-600 pl-5 pt-0.5">
                      {b.storageType}
                    </div>
                  </div>
                ))}
              </div>

              {/* Hours Info */}
              <div className="pt-4 border-t border-slate-100 flex items-start gap-3 text-xs text-slate-600">
                <Clock className="w-4 h-4 text-occd-red-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-800 block">
                    Operating Hours:
                  </span>
                  <span>{COMPANY_CONTACT_INFO.workingHours}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Contact Form */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white border border-slate-200 p-8 sm:p-10 shadow-xl space-y-6">
              <div className="space-y-1">
                <h3 className="text-2xl font-extrabold text-slate-900">
                  Send a Retail Inquiry
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  Fill out the form below to request vehicle delivery or place a
                  branch counter pre-order.
                </p>
              </div>

              {status === "success" ? (
                <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                  <h4 className="text-lg font-bold text-emerald-900">
                    Inquiry Received!
                  </h4>
                  <p className="text-xs sm:text-sm text-emerald-700 max-w-md mx-auto">
                    Thank you for reaching out to Mustefa Usman OCCD. Our
                    distribution team for the selected branch will review your
                    request.
                  </p>
                  <button
                    onClick={() => {
                      setStatus("idle");
                      setFormData({
                        name: "",
                        contactInfo: "",
                        branch: "Bale Robe Branch",
                        inquiryType: "Retail Order Delivery",
                        message: "",
                      });
                    }}
                    className="mt-4 px-5 py-2 text-xs font-bold uppercase tracking-wider text-emerald-800 bg-white border border-emerald-300 rounded-full hover:bg-emerald-100 transition-colors"
                  >
                    Send Another Note
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {status === "error" && (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Full Name or Business *
                      </label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={(e) =>
                          setFormData({ ...formData, name: e.target.value })
                        }
                        placeholder="e.g. Abebe Grocery or Hotel"
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-occd-red-500 text-sm text-slate-900"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Phone or Email *
                      </label>
                      <input
                        type="text"
                        value={formData.contactInfo}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            contactInfo: e.target.value,
                          })
                        }
                        placeholder="e.g. +251 9... or name@email.com"
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-occd-red-500 text-sm text-slate-900"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Preferred Branch Hub *
                      </label>
                      <select
                        value={formData.branch}
                        onChange={(e) =>
                          setFormData({ ...formData, branch: e.target.value })
                        }
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-occd-red-500 text-sm text-slate-900 bg-white"
                      >
                        <option value="Bale Robe Branch">
                          Bale Robe Branch (Central Hub)
                        </option>
                        <option value="Ginir Branch">
                          Ginir Branch (East Bale Hub)
                        </option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Inquiry Category
                      </label>
                      <select
                        value={formData.inquiryType}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            inquiryType: e.target.value,
                          })
                        }
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-occd-red-500 text-sm text-slate-900 bg-white"
                      >
                        <option value="Retail Order Delivery">
                          Scheduled Vehicle Route Delivery
                        </option>
                        <option value="Branch Counter Direct Purchase">
                          Branch Counter Walk-in / Bulk Order
                        </option>
                        <option value="RGB Glass Crate Exchange">
                          RGB Glass Bottle Deposit Exchange
                        </option>
                        <option value="General Distribution Partnership">
                          General Partnership Inquiry
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Message & Requirements *
                    </label>
                    <textarea
                      rows={4}
                      value={formData.message}
                      onChange={(e) =>
                        setFormData({ ...formData, message: e.target.value })
                      }
                      placeholder="Specify estimated crate quantities, preferred products (Coca-Cola, Sprite, Fanta, Ambo Wuha), and your store location..."
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-occd-red-500 text-sm text-slate-900 resize-none"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={status === "submitting"}
                    className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-occd-red-500 hover:bg-occd-red-600 disabled:opacity-50 text-white font-extrabold text-sm uppercase tracking-wider shadow-lg shadow-occd-red-500/25 transition-all"
                  >
                    <span>
                      {status === "submitting"
                        ? "Submitting Inquiry..."
                        : "Submit Inquiry to OCCD"}
                    </span>
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
