import React from "react";
import { Navbar } from "@/components/navigation/Navbar";
import { Footer } from "@/components/footer/Footer";
import { HeroSection } from "@/sections/HeroSection";
import { BrandMarquee } from "@/components/ui/BrandMarquee";
import { WhyOCCD } from "@/sections/WhyOCCD";
import { ProductShowcase } from "@/sections/ProductShowcase";
import { PlayfulBeverageChiller } from "@/components/ui/PlayfulBeverageChiller";
import { AboutSection } from "@/sections/AboutSection";
import { PlayfulRouteCalculator } from "@/components/ui/PlayfulRouteCalculator";
import { PortfolioShelf } from "@/sections/PortfolioShelf";
import { PackagingSection } from "@/sections/PackagingSection";
import { DistributionStory } from "@/sections/DistributionStory";
import { BranchNetwork } from "@/sections/BranchNetwork";
import { VehicleSection } from "@/sections/VehicleSection";
import { ServiceChannels } from "@/sections/ServiceChannels";
import { GallerySection } from "@/sections/GallerySection";
import { BrandStory } from "@/sections/BrandStory";
import { ImpactSection } from "@/sections/ImpactSection";
import { CTASection } from "@/sections/CTASection";
import { ContactSection } from "@/sections/ContactSection";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-brand-red selection:text-white">
      {/* Floating Glass Navbar */}
      <Navbar />

      <main className="flex-1">
        {/* Section 01: Hero Experience inspired by FamilySACCO */}
        <HeroSection />

        {/* Section 02: Infinite Brand & Route Partner Marquee */}
        <BrandMarquee />

        {/* Section 03: Why Retailers Choose OCCD - 3-Card Trust Layout */}
        <WhyOCCD />

        {/* Section 04: Signature 3-Card Overlapping Showcase (FamilySACCO style) */}
        <ProductShowcase />

        {/* Section 05: Playful Interactive Beverage Chiller & Fizz Bar */}
        <PlayfulBeverageChiller />

        {/* Section 06: About OCCD & Core Identity */}
        <AboutSection />

        {/* Section 07: Playful Interactive Route Delivery & Crate Estimator */}
        <PlayfulRouteCalculator />

        {/* Section 08: Operational Distribution Story (Warehouse to Doorstep) */}
        <DistributionStory />

        {/* Section 09: Complete Lineup Shelf */}
        <PortfolioShelf />

        {/* Section 10: Packaging Formats & RGB Sustainability */}
        <PackagingSection />

        {/* Section 11: Regional Branch Network (Bale Robe & Ginir) */}
        <BranchNetwork />

        {/* Section 12: Direct-Store Delivery Vehicle Fleet */}
        <VehicleSection />

        {/* Section 13: Core Service Channels */}
        <ServiceChannels />

        {/* Section 14: Community Impact with Running Fleet Reel & 2x2 Stats */}
        <ImpactSection />

        {/* Section 15: Behind The Scenes Gallery */}
        <GallerySection />

        {/* Section 16: Every Bottle Has a Journey */}
        <BrandStory />

        {/* Section 17: Full-Bleed Brand Red Call-to-Action */}
        <CTASection />

        {/* Section 18: Regional Contact & Inquiry Form */}
        <ContactSection />
      </main>

      {/* Modern Minimalist Dark Footer */}
      <Footer />
    </div>
  );
}
