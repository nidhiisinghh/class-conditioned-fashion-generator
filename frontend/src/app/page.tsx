"use client";

import React from "react";
import { EditorialNavigation } from "@/components/landing/EditorialNavigation";
import { EditorialHero } from "@/components/landing/EditorialHero";
import { LineToDrapeSection } from "@/components/landing/LineToDrapeSection";
import { CreativeProcessSection } from "@/components/landing/CreativeProcessSection";
import { TextileArchiveSection } from "@/components/landing/TextileArchiveSection";
import { GarmentAnatomySection } from "@/components/landing/GarmentAnatomySection";
import { AtelierWorkspaceSection } from "@/components/landing/AtelierWorkspaceSection";
import { CollectionShowcaseSection } from "@/components/landing/CollectionShowcaseSection";
import { StudioInvitationSection } from "@/components/landing/StudioInvitationSection";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { AtelierCursor } from "@/components/landing/AtelierCursor";
import { AtelierMeshBackground } from "@/components/landing/AtelierMeshBackground";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-luxury-ivory text-luxury-espresso relative selection:bg-luxury-burgundy selection:text-white">
      {/* Living Atelier Silk Mesh & Warp/Weft Lattice Background */}
      <AtelierMeshBackground />

      {/* Subtle Atelier Kinetic Cursor */}
      <AtelierCursor />

      {/* 00 / Editorial Header Navigation */}
      <EditorialNavigation />

      {/* Main Continuous Editorial Narrative */}
      <main className="flex-1">
        {/* 01 / Hero: Establish Weave's Identity */}
        <EditorialHero />

        {/* 02 / From Line to Drape: Demonstrate AI Capabilities */}
        <LineToDrapeSection />

        {/* 03 / The Creative Process: Horizontal 5-Step Workflow */}
        <CreativeProcessSection />

        {/* 04 / Textile & Palette Archive: Material Exploration */}
        <TextileArchiveSection />

        {/* 05 / Garment Anatomy: Technical Intelligence */}
        <GarmentAnatomySection />

        {/* 06 / Atelier Workspace Preview: Actual Existing Studio Software */}
        <AtelierWorkspaceSection />

        {/* 07 / Collection Showcase: Curated Seasonal Lookbook */}
        <CollectionShowcaseSection />

        {/* 08 / Studio Invitation: Convert Visitors into Members */}
        <StudioInvitationSection />
      </main>

      {/* Editorial Colophon Footer */}
      <EditorialFooter />
    </div>
  );
}
