"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Compass,
  Gem,
  Paintbrush,
  PenTool,
  Wand2,
  Sparkles,
  Dice5,
} from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { GarmentArtwork } from "./FashionArtwork";

type WorkspaceTab = "brief" | "concepts" | "inpaint" | "folio";

const STUDIO_BRIEFS = [
  {
    text: "Sculptural double-breasted trench coat in camel wool gabardine with peak lapels, storm flaps, and cinched tie belt.",
    category: "Coat",
    fabric: "Wool Gabardine (340 GSM)",
    palette: "Camel / Cocoa",
    look: "cocoa-trench" as const,
  },
  {
    text: "Bias-cut silk organza gown in Grand Cru burgundy with cascading asymmetric train and antique gold ribbon sash.",
    category: "Couture Gown",
    fabric: "Silk Organza (48 GSM)",
    palette: "Grand Cru Burgundy",
    look: "burgundy-dress" as const,
  },
  {
    text: "Double-faced Italian wool tailored smoking jacket in obsidian charcoal with structured peak grosgrain lapels.",
    category: "Tailleur",
    fabric: "Italian Wool (380 GSM)",
    palette: "Obsidian & Ivory",
    look: "espresso-blazer" as const,
  },
];

export const AtelierWorkspaceSection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("brief");
  const [briefIdx, setBriefIdx] = useState<number>(0);
  const [isScanning, setIsScanning] = useState<boolean>(false);

  const currentBrief = STUDIO_BRIEFS[briefIdx];

  const rollBrief = () => {
    setIsScanning(true);
    setTimeout(() => {
      setBriefIdx((prev) => (prev + 1) % STUDIO_BRIEFS.length);
      setIsScanning(false);
    }, 700);
  };

  return (
    <section
      id="workspace"
      className="scroll-mt-20 min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex items-center bg-luxury-ivory border-b border-atelier-border-subtle relative overflow-hidden py-8 lg:py-0"
    >
      <div className="mx-auto max-w-7xl w-full px-5 sm:px-8 lg:px-12 flex flex-col justify-center">
        {/* Section Header - High Craft */}
        <div className="max-w-3xl space-y-1.5 mb-3 lg:mb-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card/90 px-3.5 py-1.5 shadow-hairline">
            <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-luxury-burgundy">
              05 · Studio Software
            </span>
          </div>

          <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-luxury-espresso leading-[1.08] tracking-tight">
            The Atelier Workspace.
          </h2>

          <p className="text-xs sm:text-sm text-luxury-cocoa leading-relaxed font-light max-w-2xl">
            Behind the editorial presentation lies a high-performance creative software suite.
            Designed for tactile vector sketching, prompt extraction, surgical inpainting, and exportable styling folios.
          </p>
        </div>

        {/* Master Software Window Frame - Viewport Fitted with Floating Pill */}
        <div className="relative">
          {/* Overlapping Floating Status Pill */}
          <div className="absolute -top-3 right-6 z-20 rounded-full bg-luxury-burgundy text-white px-3.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-widest shadow-atelier flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
            <span>Weave Studio OS · Operational</span>
          </div>

          <div className="rounded-2xl lg:rounded-3xl border border-atelier-border bg-luxury-card shadow-atelier-elevated overflow-hidden">
            {/* macOS / Studio Window Chrome Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-atelier-border-subtle bg-luxury-sidebar/60">
              {/* Window Traffic Dots & Project Info */}
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-luxury-burgundy/80" />
                  <span className="h-2 w-2 rounded-full bg-luxury-cocoa/60" />
                  <span className="h-2 w-2 rounded-full bg-luxury-espresso/40" />
                </div>
                <span className="text-[11px] font-semibold text-luxury-espresso font-editorial tracking-wide">
                  Weave Studio · The Salon Collection SS27
                </span>
              </div>

              {/* Engine Status & Live Studio Link */}
              <div className="flex items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-luxury-card border border-atelier-border px-2.5 py-0.5 text-[10px] font-mono text-luxury-espresso">
                  <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
                  Couture LoRA Engine · Live
                </span>
                <Link href="/dashboard" className="hidden sm:inline-flex">
                  <span className="text-xs font-semibold text-luxury-burgundy hover:underline flex items-center gap-1">
                    Launch Studio <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              </div>
            </div>

            {/* Interactive Feature Tab Switcher */}
            <div className="flex border-b border-atelier-border-subtle bg-luxury-sidebar/20 overflow-x-auto text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTab("brief")}
                className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-all whitespace-nowrap cursor-pointer text-[11px] ${
                  activeTab === "brief"
                    ? "border-luxury-burgundy text-luxury-espresso bg-luxury-card font-semibold"
                    : "border-transparent text-luxury-cocoa hover:text-luxury-espresso"
                }`}
              >
                <PenTool className="h-3 w-3 text-luxury-burgundy" />
                <span>01 / Brief &amp; Vector Sketch</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("concepts")}
                className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-all whitespace-nowrap cursor-pointer text-[11px] ${
                  activeTab === "concepts"
                    ? "border-luxury-burgundy text-luxury-espresso bg-luxury-card font-semibold"
                    : "border-transparent text-luxury-cocoa hover:text-luxury-espresso"
                }`}
              >
                <Wand2 className="h-3 w-3 text-luxury-burgundy" />
                <span>02 / Live Concept Deck (4 Looks)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("inpaint")}
                className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-all whitespace-nowrap cursor-pointer text-[11px] ${
                  activeTab === "inpaint"
                    ? "border-luxury-burgundy text-luxury-espresso bg-luxury-card font-semibold"
                    : "border-transparent text-luxury-cocoa hover:text-luxury-espresso"
                }`}
              >
                <Paintbrush className="h-3 w-3 text-luxury-burgundy" />
                <span>03 / Surgical Brush Inpainting</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("folio")}
                className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-all whitespace-nowrap cursor-pointer text-[11px] ${
                  activeTab === "folio"
                    ? "border-luxury-burgundy text-luxury-espresso bg-luxury-card font-semibold"
                    : "border-transparent text-luxury-cocoa hover:text-luxury-espresso"
                }`}
              >
                <Gem className="h-3 w-3 text-luxury-burgundy" />
                <span>04 / Runway Styling Folio</span>
              </button>
            </div>

            {/* Tab Viewport Display - Compact Height */}
            <div className="p-4 lg:p-5 min-h-[310px] bg-luxury-card flex items-center">
              <AnimatePresence mode="wait">
                {/* TAB 1: BRIEF & SKETCH STUDIO */}
                {activeTab === "brief" && (
                  <motion.div
                    key="brief"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center w-full"
                  >
                    <div className="lg:col-span-7 space-y-3">
                      <div className="rounded-xl border border-atelier-border bg-luxury-sidebar/30 p-4 space-y-2">
                        <div className="flex items-center justify-between text-xs text-luxury-cocoa">
                          <span className="font-mono uppercase tracking-wider text-[9.5px]">
                            Natural Design Brief Input
                          </span>
                          <button
                            type="button"
                            onClick={rollBrief}
                            className="inline-flex items-center gap-1.5 rounded-full border border-luxury-burgundy/40 bg-luxury-card px-2.5 py-1 text-[10px] font-mono text-luxury-burgundy font-semibold hover:bg-luxury-burgundy hover:text-white transition-all cursor-pointer shadow-hairline active:scale-95"
                          >
                            <Dice5 className="h-3 w-3" />
                            <span>Roll Haute Brief</span>
                          </button>
                        </div>
                        <p className="font-editorial text-lg sm:text-xl text-luxury-espresso leading-snug">
                          "{currentBrief.text}"
                        </p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <span className="rounded-full bg-luxury-card border border-atelier-border px-2.5 py-0.5 text-[10.5px] font-mono font-semibold text-luxury-espresso">
                            Category: {currentBrief.category}
                          </span>
                          <span className="rounded-full bg-luxury-card border border-atelier-border px-2.5 py-0.5 text-[10.5px] font-mono font-semibold text-luxury-espresso">
                            Fabric: {currentBrief.fabric}
                          </span>
                          <span className="rounded-full bg-luxury-card border border-atelier-border px-2.5 py-0.5 text-[10.5px] font-mono font-semibold text-luxury-espresso">
                            Palette: {currentBrief.palette}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 text-[11px] text-luxury-cocoa font-mono">
                        <Compass className="h-3 w-3 text-luxury-burgundy shrink-0" />
                        <span>Automatic two-sided clarification checks ambiguous briefs before rendering</span>
                      </div>
                    </div>

                    <div className="lg:col-span-5 rounded-xl border border-atelier-border bg-luxury-sidebar/40 p-3 space-y-2 text-center relative overflow-hidden">
                      <span className="text-[9.5px] font-mono font-semibold uppercase tracking-wider text-luxury-cocoa block text-left">
                        Vector Graphite Preview
                      </span>
                      <div className="aspect-[4/3] max-h-[190px] w-full rounded-lg bg-luxury-ivory border border-atelier-border flex items-center justify-center p-3 relative overflow-hidden">
                        <GarmentArtwork look={currentBrief.look} showSketchOverlay={true} className="w-full h-full scale-95" />

                        {/* Scanner Laser Bar on Brief Roll */}
                        {isScanning && (
                          <motion.div
                            initial={{ top: "-10%" }}
                            animate={{ top: "110%" }}
                            transition={{ duration: 0.6, ease: "easeInOut" }}
                            className="absolute inset-x-0 h-1 bg-luxury-burgundy shadow-[0_0_12px_#B98383]"
                          />
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-luxury-cocoa block">
                        Vector strokes conditioned via ControlNet Scribble Map
                      </span>
                    </div>
                  </motion.div>
                )}

                {/* TAB 2: LIVE CONCEPT DECK */}
                {activeTab === "concepts" && (
                  <motion.div
                    key="concepts"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-3 w-full"
                  >
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        { look: "burgundy-dress" as const, title: "Look 01", color: "Grand Cru Burgundy", score: "98.4% Match" },
                        { look: "cocoa-trench" as const, title: "Look 02", color: "Camel Gabardine", score: "97.2% Match" },
                        { look: "espresso-blazer" as const, title: "Look 03", color: "Espresso Wool", score: "96.8% Match" },
                        { look: "ivory-set" as const, title: "Look 04", color: "Warm Alabaster", score: "95.9% Match" },
                      ].map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-atelier-border bg-luxury-card p-2.5 shadow-xs space-y-2 hover:border-luxury-burgundy/40 transition-colors"
                        >
                          <div className="aspect-[3/4] max-h-[160px] w-full rounded-lg bg-luxury-parchment/30 overflow-hidden flex items-center justify-center border border-atelier-border-subtle relative">
                            <GarmentArtwork look={item.look} showSketchOverlay={false} className="w-full h-full scale-[1.02]" />
                            <span className="absolute top-1.5 left-1.5 rounded-full bg-luxury-card/90 px-1.5 py-0.5 text-[8.5px] font-mono font-semibold text-luxury-espresso backdrop-blur-md">
                              {item.title}
                            </span>
                          </div>
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-luxury-espresso">
                              <span className="truncate">{item.color}</span>
                              <span className="text-[9.5px] text-luxury-burgundy font-mono">{item.score}</span>
                            </div>
                            <div className="grid grid-cols-4 gap-1 pt-1 font-mono">
                              <span className="text-[8.5px] text-center rounded bg-luxury-sidebar/60 py-0.5 font-medium text-luxury-cocoa border border-atelier-border-subtle">
                                Brush
                              </span>
                              <span className="text-[8.5px] text-center rounded bg-luxury-sidebar/60 py-0.5 font-medium text-luxury-cocoa border border-atelier-border-subtle">
                                Vary
                              </span>
                              <span className="text-[8.5px] text-center rounded bg-luxury-sidebar/60 py-0.5 font-medium text-luxury-cocoa border border-atelier-border-subtle">
                                Board
                              </span>
                              <span className="text-[8.5px] text-center rounded bg-luxury-burgundy-soft/80 text-luxury-burgundy py-0.5 font-semibold border border-luxury-burgundy/30">
                                Folio
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-luxury-cocoa pt-1 font-mono">
                      <span>Synchronized seed diversity with category adherence verification.</span>
                      <span className="font-semibold text-luxury-espresso">Batch: 4 Looks Active</span>
                    </div>
                  </motion.div>
                )}

                {/* TAB 3: SURGICAL BRUSH INPAINTING */}
                {activeTab === "inpaint" && (
                  <motion.div
                    key="inpaint"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center w-full"
                  >
                    <div className="lg:col-span-5 rounded-xl border border-atelier-border bg-luxury-sidebar/40 p-3 relative text-center">
                      <span className="text-[9.5px] font-mono font-semibold uppercase tracking-wider text-luxury-cocoa block text-left mb-1.5">
                        Active Inpainting Mask
                      </span>
                      <div className="aspect-[3/4] max-h-[190px] w-full rounded-lg bg-luxury-ivory border border-atelier-border flex items-center justify-center relative overflow-hidden">
                        <GarmentArtwork look="espresso-blazer" showSketchOverlay={false} className="w-full h-full scale-[1.02]" />
                        <div className="absolute top-[22%] inset-x-[28%] h-16 rounded-full bg-red-500/35 border-2 border-red-500/70 blur-[1px] animate-pulse flex items-center justify-center text-[9px] font-mono font-bold text-white bg-opacity-40">
                          Brush Mask
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-7 space-y-3">
                      <div className="rounded-xl border border-atelier-border bg-luxury-sidebar/30 p-4 space-y-2">
                        <span className="text-[9.5px] font-mono font-semibold uppercase tracking-wider text-luxury-burgundy block">
                          Conversational Designer Feedback
                        </span>
                        <p className="font-editorial text-xl text-luxury-espresso">
                          "Broaden the lapel gorge and show peak lapels in Grand Cru Burgundy satin."
                        </p>
                        <div className="rounded-lg bg-luxury-card p-2 border border-atelier-border-subtle flex items-center justify-between text-xs font-mono">
                          <span className="text-luxury-cocoa">Routing Logic</span>
                          <span className="font-semibold text-luxury-burgundy text-[11px]">Inpaint · Lapel Sub-Region</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-luxury-cocoa leading-relaxed font-light">
                        Unlike generic diffusion tools that re-roll the entire look, Weave preserves 100% of the
                        sleeves, waist, and silhouette while modifying only the targeted seam region.
                      </p>
                    </div>
                  </motion.div>
                )}

                {/* TAB 4: HAUTE STYLING FOLIO */}
                {activeTab === "folio" && (
                  <motion.div
                    key="folio"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-3 w-full"
                  >
                    <div className="rounded-xl border border-luxury-burgundy/30 bg-luxury-burgundy-soft/30 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] font-semibold text-luxury-burgundy">
                          Haute Couture Styling Folio
                        </span>
                        <h4 className="font-editorial text-xl text-luxury-espresso">
                          Look 01: Grand Cru Evening Silhouette
                        </h4>
                      </div>
                      <span className="font-mono text-[11px] text-luxury-espresso rounded-full bg-luxury-card border border-atelier-border px-2.5 py-0.5">
                        Salon Cadence: Look 14
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-xl border border-atelier-border bg-luxury-card p-3 space-y-1">
                        <span className="text-[9.5px] font-mono uppercase tracking-wider font-semibold text-luxury-burgundy block">
                          Haute Joaillerie
                        </span>
                        <h5 className="font-semibold text-luxury-espresso text-[11px]">Burnished 22k Gold &amp; Rubies</h5>
                        <p className="text-luxury-cocoa text-[10.5px] leading-snug">
                          Sculptural collar necklace paired with asymmetric polki diamond ear climbers.
                        </p>
                      </div>

                      <div className="rounded-xl border border-atelier-border bg-luxury-card p-3 space-y-1">
                        <span className="text-[9.5px] font-mono uppercase tracking-wider font-semibold text-luxury-burgundy block">
                          Souliers &amp; Maroquinerie
                        </span>
                        <h5 className="font-semibold text-luxury-espresso text-[11px]">Cabernet Box Calf &amp; Minaudière</h5>
                        <p className="text-luxury-cocoa text-[10.5px] leading-snug">
                          Sharp 105mm stiletto ankle boots and brass-framed hammered metal evening clutch.
                        </p>
                      </div>

                      <div className="rounded-xl border border-atelier-border bg-luxury-card p-3 space-y-1">
                        <span className="text-[9.5px] font-mono uppercase tracking-wider font-semibold text-luxury-burgundy block">
                          Runway Catwalk Beauty
                        </span>
                        <h5 className="font-semibold text-luxury-espresso text-[11px]">Glazed Skin &amp; Wet-Look Chignon</h5>
                        <p className="text-luxury-cocoa text-[10.5px] leading-snug">
                          High-gloss cheekbones, bare satin lips, and a severe center-parted low chignon.
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Live Studio Call-to-Action Bar - Compact */}
        <div className="mt-3.5 flex items-center justify-between gap-3 text-xs">
          <p className="text-luxury-cocoa hidden sm:block text-[11px] font-mono">
            Every feature previewed above is fully operational in the Weave application.
          </p>
          <Link href="/dashboard" className="ml-auto">
            <AtelierButton variant="primary" size="sm" className="uppercase tracking-wider text-xs px-5 py-2 cursor-pointer shadow-hairline">
              <span>Enter Design Studio</span>
              <ArrowRight className="h-3 w-3 ml-1" />
            </AtelierButton>
          </Link>
        </div>
      </div>
    </section>
  );
};
