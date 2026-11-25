/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Sparkles,
  Sliders,
  Sun,
  Moon,
} from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import Link from "next/link";
import { FashionLookId, GarmentArtwork } from "./FashionArtwork";

interface LookPlate {
  id: string;
  lookId: FashionLookId;
  title: string;
  category: string;
  colorName: string;
  fabric: string;
  gsm: number;
  seed: number;
  imageUrl: string;
  tweakPrompt: string;
}

const RUNWAY_PLATES: LookPlate[] = [
  {
    id: "look-01",
    lookId: "burgundy-dress",
    title: "Burgundy Silk Bias-Cut Gown",
    category: "Haute Couture",
    colorName: "Deep Burgundy",
    fabric: "Pure Silk Organza",
    gsm: 120,
    seed: 385703,
    imageUrl: "/media/generations/46ef238f-264c-4f88-9736-491256fb119f.png",
    tweakPrompt: "Deepen tone to rich burgundy, flowing sleeves, delicate waist ribbon",
  },
  {
    id: "look-02",
    lookId: "cocoa-trench",
    title: "Cocoa Architectural Trench",
    category: "Outerwear",
    colorName: "Muted Cocoa",
    fabric: "Raw Belgian Linen",
    gsm: 320,
    seed: 906214,
    imageUrl: "/media/generations/906b0bc8-20c3-4916-a466-5fd491cb251e.png",
    tweakPrompt: "Belted trench coat with storm collar & horn buckle cuffs",
  },
  {
    id: "look-03",
    lookId: "espresso-blazer",
    title: "Obsidian Tailored Wool Suit",
    category: "Bespoke Suiting",
    colorName: "Obsidian Charcoal",
    fabric: "Italian Wool Gabardine",
    gsm: 380,
    seed: 647891,
    imageUrl: "/media/generations/647c7d5c-7a7a-4e3a-902a-8bc0082ca63f.png",
    tweakPrompt: "Single centered model, structured shoulders, straight-leg trousers",
  },
];

export const RunwayHologram: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();
  const [activePlateIdx, setActivePlateIdx] = useState(0);
  const [lightingMode, setLightingMode] = useState<"studio" | "noir" | "amber">("studio");

  const activePlate = RUNWAY_PLATES[activePlateIdx];

  const lightingFilters: Record<string, string> = {
    studio: "contrast(1.05) brightness(1.02)",
    noir: "contrast(1.25) brightness(0.92) saturate(0.85)",
    amber: "sepia(0.2) contrast(1.1) brightness(1.04) hue-rotate(-12deg)",
  };

  return (
    <section className="relative py-20 sm:py-28 overflow-hidden border-t border-atelier-border-subtle bg-gradient-to-b from-luxury-sidebar/40 via-luxury-ivory to-luxury-sidebar/70">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        {/* Section Masthead */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="space-y-3 max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-luxury-burgundy/25 bg-luxury-burgundy-soft/40 px-3.5 py-1 text-[10px] uppercase tracking-[0.24em] font-semibold text-luxury-burgundy shadow-hairline">
              <Sparkles className="h-3 w-3" />
              <span>Spatial Lookbook · Motion Diptych</span>
            </div>
            <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-medium text-luxury-espresso leading-tight">
              Interactive Runway{" "}
              <span className="italic text-luxury-burgundy font-normal">
                Spectroscopy.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-luxury-cocoa font-light leading-relaxed">
              Examine tactile draping under variable studio lux, inspect generative seeds, and toggle technical pattern overlays in real-time.
            </p>
          </div>

          {/* Studio Lighting Controller */}
          <div className="flex items-center gap-2 bg-luxury-card/90 backdrop-blur-md rounded-full border border-atelier-border p-1.5 self-start">
            <button
              type="button"
              onClick={() => setLightingMode("studio")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider transition-all ${
                lightingMode === "studio"
                  ? "bg-luxury-burgundy text-white shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              <Sun className="h-3 w-3" />
              <span>Studio 5500K</span>
            </button>
            <button
              type="button"
              onClick={() => setLightingMode("noir")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider transition-all ${
                lightingMode === "noir"
                  ? "bg-luxury-espresso text-white shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              <Moon className="h-3 w-3" />
              <span>Gallery Noir</span>
            </button>
            <button
              type="button"
              onClick={() => setLightingMode("amber")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider transition-all ${
                lightingMode === "amber"
                  ? "bg-[#c4923e] text-white shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              <Sliders className="h-3 w-3" />
              <span>Sunset Amber</span>
            </button>
          </div>
        </div>

        {/* The Spatial Diptych Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Main Visual Stage (8 cols) */}
          <div className="lg:col-span-8 relative rounded-3xl border border-atelier-border bg-luxury-card p-3 sm:p-5 shadow-atelier-elevated">
            <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden rounded-2xl bg-luxury-sidebar border border-atelier-border-subtle group">
              {/* Photorealistic Haute Couture Garment Stage */}
              <motion.div
                key={`${activePlate.id}-${lightingMode}`}
                initial={shouldReduceMotion ? undefined : { opacity: 0.85, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
                style={{ filter: lightingFilters[lightingMode] }}
                className="h-full w-full transition-transform duration-700 group-hover:scale-105"
              >
                <GarmentArtwork look={activePlate.lookId} className="h-full w-full" />
              </motion.div>

              {/* Technical Measurement HUD Overlay */}
              <div className="pointer-events-none absolute inset-0 p-4 sm:p-6 flex flex-col justify-between">
                <div className="flex justify-between items-center text-[9px] font-mono tracking-widest text-white/90 bg-black/45 backdrop-blur-sm px-3 py-1 rounded-full border border-white/20 self-start">
                  <span>ATELIER WEAVE · RESNET-50 VERIFIED</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 bg-black/55 backdrop-blur-md p-3 rounded-xl border border-white/15 text-white">
                  <div>
                    <span className="text-[9px] uppercase tracking-widest text-white/70 block">
                      Active Direction
                    </span>
                    <p className="text-xs sm:text-sm font-medium italic text-white truncate max-w-[280px] sm:max-w-[420px]">
                      &ldquo;{activePlate.tweakPrompt}&rdquo;
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-mono tracking-widest text-white/70 block">
                      SEED #{activePlate.seed}
                    </span>
                    <span className="text-xs font-mono font-semibold text-emerald-400">
                      98.4% BRIEF MATCH
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Split Comparison Slider Range */}
            <div className="mt-4 px-2 flex items-center justify-between text-xs text-luxury-cocoa">
              <span className="font-mono text-[10px] uppercase tracking-wider">
                ORIGINAL SKETCH
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-luxury-burgundy font-semibold">
                LORA PHOTOREALISTIC DIFFUSION
              </span>
            </div>
          </div>

          {/* Technical Garment Passport & Selectors (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-hairline space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-atelier-border-subtle">
                <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-luxury-burgundy">
                  Garment Passport
                </span>
                <span className="text-[10px] font-mono tracking-widest text-luxury-cocoa">
                  AUTUMN 2026
                </span>
              </div>

              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-luxury-cocoa">
                  {activePlate.category}
                </span>
                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-luxury-espresso leading-tight mt-1">
                  {activePlate.title}
                </h3>
              </div>

              {/* Specification Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/60 p-3">
                  <span className="text-[9px] uppercase tracking-widest text-luxury-cocoa block">
                    Material
                  </span>
                  <span className="font-semibold text-luxury-espresso mt-0.5 block truncate">
                    {activePlate.fabric}
                  </span>
                </div>
                <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/60 p-3">
                  <span className="text-[9px] uppercase tracking-widest text-luxury-cocoa block">
                    Weight
                  </span>
                  <span className="font-semibold text-luxury-espresso mt-0.5 block">
                    {activePlate.gsm} GSM
                  </span>
                </div>
                <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/60 p-3">
                  <span className="text-[9px] uppercase tracking-widest text-luxury-cocoa block">
                    Colorway
                  </span>
                  <span className="font-semibold text-luxury-espresso mt-0.5 block truncate">
                    {activePlate.colorName}
                  </span>
                </div>
                <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/60 p-3">
                  <span className="text-[9px] uppercase tracking-widest text-luxury-cocoa block">
                    Inpainting
                  </span>
                  <span className="font-semibold text-emerald-600 mt-0.5 block">
                    Spot-Level
                  </span>
                </div>
              </div>

              {/* Selector Buttons */}
              <div className="space-y-2 pt-2">
                <span className="text-[10px] uppercase tracking-wider text-luxury-cocoa block font-medium">
                  Select Runway Silhouette:
                </span>
                <div className="flex flex-col gap-2">
                  {RUNWAY_PLATES.map((plate, index) => {
                    const isSelected = index === activePlateIdx;
                    return (
                      <button
                        key={plate.id}
                        type="button"
                        onClick={() => setActivePlateIdx(index)}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs transition-all border ${
                          isSelected
                            ? "border-luxury-burgundy bg-luxury-burgundy text-white shadow-hairline font-semibold"
                            : "border-atelier-border bg-luxury-sidebar/40 text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar"
                        }`}
                      >
                        <span className="truncate">{plate.title}</span>
                        <span className="text-[10px] font-mono opacity-80 shrink-0 ml-2">
                          #{plate.seed.toString().slice(0, 4)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2">
                <Link href="/signup">
                  <AtelierButton variant="primary" size="md" className="w-full uppercase tracking-wider text-xs">
                    <span>Open in Design Studio</span>
                  </AtelierButton>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
