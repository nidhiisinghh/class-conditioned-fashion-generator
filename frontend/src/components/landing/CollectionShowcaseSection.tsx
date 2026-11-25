"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, Moon, Sun, Flame } from "lucide-react";
import { GarmentArtwork } from "./FashionArtwork";

interface CollectionLook {
  id: string;
  number: string;
  title: string;
  category: string;
  fabric: string;
  palette: string;
  artworkLook: "burgundy-dress" | "cocoa-trench" | "espresso-blazer" | "ivory-set";
  notes: string;
}

const COLLECTION_LOOKS: CollectionLook[] = [
  {
    id: "look-01",
    number: "01",
    title: "The Sculptural Cocoon Trench",
    category: "Outerwear / Coat",
    fabric: "340 GSM Cotton Gabardine",
    palette: "Camel & Burnished Horn",
    artworkLook: "cocoa-trench",
    notes: "Exaggerated storm flaps with cinched fabric-covered belt and deep raglan sleeve pitch.",
  },
  {
    id: "look-02",
    number: "02",
    title: "The Bias-Cut Evening Gown",
    category: "Haute Couture Dress",
    fabric: "48 GSM Silk Organza & Crepe",
    palette: "Grand Cru Burgundy",
    artworkLook: "burgundy-dress",
    notes: "Diagonal grainline drape with internal corset support and sweeping asymmetric hemline.",
  },
  {
    id: "look-03",
    number: "03",
    title: "The Architectonic Suiting Blazer",
    category: "Tailleur / Blazer",
    fabric: "380 GSM Double-Faced Wool",
    palette: "Espresso & Ivory Lining",
    artworkLook: "espresso-blazer",
    notes: "Sharp roped shoulders with dramatic waist suppression and peaked grosgrain lapels.",
  },
];

export const CollectionShowcaseSection: React.FC = () => {
  const [activeLookId, setActiveLookId] = useState<string>("look-02");
  const [runwayNightMode, setRunwayNightMode] = useState<boolean>(false);

  return (
    <section
      id="collections"
      className={`scroll-mt-20 min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex items-center border-b border-atelier-border-subtle relative overflow-hidden py-8 lg:py-0 transition-colors duration-500 ${
        runwayNightMode ? "bg-[#110D0D]" : "bg-luxury-sidebar/25"
      }`}
    >
      {/* Theatrical Runway Spotlight Glow (Active in Runway Night Mode) */}
      {runwayNightMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[550px] rounded-full blur-[140px] opacity-40"
            style={{
              background: "radial-gradient(ellipse, #D4AF37 0%, #664343 50%, transparent 75%)",
            }}
          />
        </div>
      )}

      <div className="mx-auto max-w-7xl w-full px-5 sm:px-8 lg:px-12 flex flex-col justify-center relative z-10">
        {/* Section Header with Runway Night Mode Switch */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-3.5 lg:mb-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card/90 px-3.5 py-1.5 shadow-hairline">
              <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-luxury-burgundy">
                06 · Seasonal Narrative
              </span>
            </div>

            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-luxury-espresso leading-[1.08] tracking-tight">
              Collection Showcase.
            </h2>

            <p className="text-xs sm:text-sm text-luxury-cocoa leading-relaxed font-light">
              Designers don’t create isolated garments; they curate cohesive seasonal narratives.
              Weave locks brand DNA across coats, dresses, and suiting while harmonizing colorways.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-end">
            {/* Interactive Runway Spotlight Mode */}
            <button
              type="button"
              onClick={() => setRunwayNightMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-hairline ${
                runwayNightMode
                  ? "border-[#D4AF37] bg-black text-[#D4AF37] shadow-[0_0_15px_rgba(212,175,55,0.4)]"
                  : "border-atelier-border bg-luxury-card text-luxury-espresso hover:border-luxury-burgundy"
              }`}
            >
              <Sparkles className="h-3 w-3 text-luxury-burgundy" />
              <span>{runwayNightMode ? "Runway Spotlight: Active" : "Runway Spotlight Mode"}</span>
            </button>

            <span className="text-[11px] font-mono uppercase tracking-widest text-luxury-cocoa hidden md:inline">
              Series 01
            </span>
          </div>
        </div>

        {/* 3-Column Editorial Lookbook Cards with 3D Depth Parallax */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
          {COLLECTION_LOOKS.map((look) => {
            const isSelected = look.id === activeLookId;
            return (
              <motion.div
                key={look.id}
                onClick={() => setActiveLookId(look.id)}
                whileHover={{ y: -6, scale: 1.015 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className={`group cursor-pointer rounded-2xl border transition-all duration-300 p-3.5 sm:p-4 bg-luxury-card flex flex-col justify-between relative ${
                  isSelected
                    ? "border-luxury-burgundy shadow-atelier-elevated ring-1 ring-luxury-burgundy/25 -translate-y-1"
                    : "border-atelier-border hover:border-luxury-cocoa/50 shadow-xs"
                } ${runwayNightMode && isSelected ? "shadow-[0_0_25px_rgba(185,131,131,0.25)]" : ""}`}
              >
                <div>
                  {/* Image Viewport */}
                  <div className="aspect-[4/3] sm:aspect-[1/1] max-h-[190px] w-full rounded-xl bg-luxury-parchment/30 overflow-hidden flex items-center justify-center border border-atelier-border-subtle relative mb-3">
                    <GarmentArtwork
                      look={look.artworkLook}
                      variant="primary"
                      showSketchOverlay={false}
                      className="w-full h-full scale-[1.03] transition-transform duration-300 group-hover:scale-105"
                    />

                    {/* Minimal Look Pill */}
                    <div className="absolute top-2 left-2 rounded-full bg-luxury-card/90 border border-atelier-border px-2 py-0.5 text-[9px] font-mono font-semibold text-luxury-espresso tracking-widest backdrop-blur-md">
                      LOOK {look.number}
                    </div>

                    {isSelected && (
                      <div className="absolute top-2 right-2 rounded-full bg-luxury-burgundy text-white px-2 py-0.5 text-[8.5px] font-mono font-bold tracking-widest uppercase">
                        Active
                      </div>
                    )}
                  </div>

                  {/* Look Info */}
                  <div className="space-y-1">
                    <span className="text-[9.5px] font-mono uppercase tracking-[0.2em] text-luxury-burgundy block font-semibold">
                      {look.category}
                    </span>
                    <h3 className="font-editorial text-xl font-medium text-luxury-espresso group-hover:text-luxury-burgundy transition-colors leading-tight">
                      {look.title}
                    </h3>
                    <p className="text-[11px] text-luxury-cocoa leading-snug font-light pt-0.5 line-clamp-2">
                      {look.notes}
                    </p>
                  </div>
                </div>

                {/* Footer Metadata */}
                <div className="mt-3 pt-2.5 border-t border-atelier-border-subtle flex items-center justify-between text-[10.5px] font-mono text-luxury-cocoa">
                  <span className="truncate">{look.fabric}</span>
                  <span className="text-luxury-espresso font-semibold shrink-0 ml-2">{look.palette}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
