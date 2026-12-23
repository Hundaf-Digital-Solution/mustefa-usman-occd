"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, ArrowRight, Phone, MapPin } from "lucide-react";
import { NAV_LINKS } from "@/data/navigation";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileDrawer({ isOpen, onClose }: MobileDrawerProps) {
  const pathname = usePathname();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-white shadow-2xl flex flex-col justify-between p-6 overflow-y-auto animate-in slide-in-from-right duration-300">
        <div className="space-y-6">
          {/* Header with OCCD logo */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <Link
              href="/"
              onClick={onClose}
              className="flex items-center gap-2.5"
            >
              <div className="relative w-10 h-10 rounded-full overflow-hidden border border-red-200 bg-white p-0.5 shadow-sm">
                <Image
                  src="/logo/occd-logo.png"
                  alt="OCCD Logo"
                  width={40}
                  height={40}
                  className="object-contain"
                />
              </div>
              <div>
                <span className="text-sm font-extrabold text-slate-900 tracking-tight block">
                  MUSTEFA USMAN
                </span>
                <span className="text-[10px] font-bold tracking-widest text-brand-red uppercase block">
                  OCCD DISTRIBUTION
                </span>
              </div>
            </Link>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            {NAV_LINKS.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onClose}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-bold transition-colors ${
                    isActive
                      ? "bg-brand-red text-white shadow-sm"
                      : "text-slate-800 hover:text-brand-red hover:bg-red-50/70"
                  }`}
                >
                  <span>{link.label}</span>
                  <ArrowRight className="w-4 h-4 opacity-70" />
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Drawer Footer Contact Info */}
        <div className="pt-6 border-t border-slate-100 space-y-4">
          <Link
            href="/contact"
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-brand-red text-white font-bold text-xs uppercase tracking-wider shadow-md hover:bg-brand-red-hover transition-all"
          >
            <span>Partner With Us</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <div className="space-y-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-brand-red shrink-0" />
              <span>Dispatch Line: +251 91 100 0000</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-brand-red shrink-0" />
              <span>Bale Robe & Ginir Hubs, Oromia</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
