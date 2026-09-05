"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ArrowRight } from "lucide-react";
import { NAV_LINKS } from "@/data/navigation";
import { MobileDrawer } from "./MobileDrawer";

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? "bg-white/95 backdrop-blur-md py-3 shadow-sm border-b border-slate-200/80"
            : "bg-white/85 backdrop-blur-sm py-4 border-b border-slate-100"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          {/* Logo brand */}
          <Link
            href="/"
            className="flex items-center gap-3 group focus:outline-none focus:ring-2 focus:ring-brand-red rounded-2xl p-1"
          >
            <div className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden bg-white border border-slate-200 p-0.5 shadow-sm group-hover:border-brand-red group-hover:scale-105 transition-all">
              <Image
                src="/logo/occd-logo.png"
                alt="Mustefa Usman OCCD Logo"
                width={48}
                height={48}
                className="object-contain w-full h-full"
                priority
              />
            </div>

            <div className="leading-tight">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight group-hover:text-brand-red transition-colors block">
                MUSTEFA USMAN
              </span>
              <span className="text-[10px] sm:text-[11px] font-bold tracking-widest text-brand-red uppercase block">
                OCCD DISTRIBUTION
              </span>
            </div>
          </Link>

          {/* Desktop Navigation with Next.js Links */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-100/90 p-1.5 rounded-full border border-slate-200/80 backdrop-blur-sm">
            {NAV_LINKS.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                    isActive
                      ? "bg-brand-red text-white shadow-xs"
                      : "text-slate-700 hover:text-brand-red hover:bg-white"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Button */}
          <div className="hidden sm:flex items-center gap-3">
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-brand-red hover:bg-brand-red-hover text-white text-xs font-bold uppercase tracking-wider shadow-md hover:shadow-lg transition-all hover:scale-105 focus:outline-none focus:ring-2 focus:ring-brand-red"
            >
              <span>Partner With Us</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Mobile hamburger button */}
          <button
            onClick={() => setIsMobileOpen(true)}
            className="lg:hidden p-2.5 rounded-2xl text-slate-700 hover:text-brand-red bg-slate-100 hover:bg-slate-200/70 transition-colors focus:outline-none"
            aria-label="Open navigation menu"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      <MobileDrawer
        isOpen={isMobileOpen}
        onClose={() => setIsMobileOpen(false)}
      />
    </>
  );
}
