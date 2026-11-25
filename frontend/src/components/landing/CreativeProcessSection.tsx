"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, CheckCircle2, Cpu, FileText, Layers, Sparkles, Play, Pause, Wand2 } from "lucide-react";
import { GarmentArtwork } from "./FashionArtwork";

interface ProcessStep {
  step: string;
  title: string;
  subhead: string;
  summary: string;
  details: string[];
  techSpec: string;
}

const STEPS: ProcessStep[] = [
  {
    step: "01",
    title: "Brief Taxonomy",
    subhead: "Natural Design Prose Extraction",
    summary: "Extract structured silhouette, fabric GSM, and colorway taxonomy from natural prose.",
    details: [
      "Auto-detects silhouette category, lapel pitch, and fabric weight",
      "Validates terminology against international apparel nomenclature",
      "Detects ambiguity and asks exactly one clarifying design question",
    ],
    techSpec: "Apparel Taxonomy Engine · JSON Schema Extraction",
  },
  {
    step: "02",
    title: "Vector Ingestion",
    subhead: "Graphite Stroke Conditioning",
    summary: "Condition lapel, shoulder, and hemline contours from freehand pencil sketches.",
    details: [
      "Ingests raw pencil sketches to anchor silhouette proportions",
      "Locks shoulder drop, armhole pitch, and waist suppression darts",
      "Preserves original designer proportions across all viewpoints",
    ],
    techSpec: "Vector Stroke Conditioning · Canny Edge Regularization",
  },
  {
    step: "03",
    title: "Synthesis Deck",
    subhead: "Production-Calibrated Generation",
    summary: "Generate 4 synchronized editorial perspectives scored for category agreement.",
    details: [
      "Synthesizes 4 synchronized high-fashion runway perspectives",
      "Automated ResNet-50 classifier verifies category agreement (≥90%)",
      "Generates synchronized back, profile, and detail perspectives",
    ],
    techSpec: "SD 1.5 Couture LoRA (r=16) · ResNet-50 Verifier",
  },
  {
    step: "04",
    title: "Surgical Inpaint",
    subhead: "Targeted Seam Modification",
    summary: "Surgically modify specific lapels, sleeves, or collars without re-rolling the look.",
    details: [
      "Precision mask inpainting edits designated seams only",
      "Natural feedback routing (e.g. 'broaden the peak lapels in satin')",
      "100% preserves sleeves, torso drape, and fabric grainline",
    ],
    techSpec: "Mask Inpainting · Latent Region Perturbation",
  },
  {
    step: "05",
    title: "Factory Tech Pack",
    subhead: "Production Specification Export",
    summary: "Export publication-grade PDF Tech Packs with seam specs and fabric bills for cutting rooms.",
    details: [
      "Generates Haute Couture Runway Styling Folios",
      "Exports complete factory-grade PDF Tech Packs with measurements",
      "Ready for immediate muslin toile draping and manufacture",
    ],
    techSpec: "Haute Styling Folio · Production PDF Generator",
  },
];

export const CreativeProcessSection: React.FC = () => {
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const activeStep = STEPS[activeStepIndex];

  // Auto-play Loom shuttle feature
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setActiveStepIndex((prev) => (prev + 1) % STEPS.length);
    }, 3200);
    return () => clearInterval(interval);
  }, [isPlaying]);

  return (
    <section
      id="process"
      className="scroll-mt-20 min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex items-center bg-luxury-sidebar/40 border-b border-atelier-border-subtle relative overflow-hidden py-8 lg:py-0"
    >
      <div className="mx-auto max-w-7xl w-full px-5 sm:px-8 lg:px-12 flex flex-col justify-center">
        {/* Section Header with Loom Shuttle Control */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4 lg:mb-5">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card/90 px-3.5 py-1.5 shadow-hairline">
              <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-luxury-burgundy">
                02 · Atelier Methodology
              </span>
            </div>

            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-luxury-espresso leading-[1.08] tracking-tight">
              The Creative Process.
            </h2>

            <p className="text-xs sm:text-sm text-luxury-cocoa leading-relaxed font-light max-w-2xl">
              A disciplined five-stage atelier workflow engineered for fashion houses and independent design directors.
              Eliminate unpredictability with deterministic pattern extraction, vector line guidance, and surgical seam modifications.
            </p>
          </div>

          {/* Interactive Loom Shuttle Play/Pause */}
          <button
            type="button"
            onClick={() => setIsPlaying((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-hairline ${
              isPlaying
                ? "border-luxury-burgundy bg-luxury-burgundy text-white animate-pulse"
                : "border-atelier-border bg-luxury-card text-luxury-espresso hover:border-luxury-burgundy"
            }`}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 text-luxury-burgundy" />}
            <span>{isPlaying ? "Pause Shuttle" : "Weave Shuttle Tour"}</span>
          </button>
        </div>

        {/* Golden Thread Visual Connector Line */}
        <div className="relative mb-2 hidden sm:block">
          <div className="h-0.5 w-full bg-atelier-border-subtle relative">
            <motion.div
              animate={{ left: `${activeStepIndex * 20 + 10}%` }}
              transition={{ type: "spring", stiffness: 260, damping: 25 }}
              className="absolute -top-1.5 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-[#D4AF37] border-2 border-luxury-card shadow-[0_0_12px_#D4AF37]"
            />
          </div>
        </div>

        {/* 5 Phase Cards - High Craft Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 lg:gap-3 mb-3.5 lg:mb-4">
          {STEPS.map((item, idx) => {
            const isSelected = activeStepIndex === idx;
            return (
              <div
                key={item.step}
                onClick={() => {
                  setActiveStepIndex(idx);
                  setIsPlaying(false);
                }}
                className={`group cursor-pointer rounded-xl lg:rounded-2xl border p-3 lg:p-3.5 transition-all duration-200 relative flex flex-col justify-between ${
                  isSelected
                    ? "border-luxury-burgundy bg-luxury-card ring-1 ring-luxury-burgundy/25 shadow-atelier-elevated -translate-y-0.5"
                    : "border-atelier-border bg-luxury-card/70 hover:border-luxury-cocoa/40 hover:bg-luxury-card shadow-xs"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-2">
                    <span className={`font-semibold text-xs ${isSelected ? "text-luxury-burgundy" : "text-luxury-cocoa"}`}>
                      PHASE {item.step}
                    </span>
                    <span className={`h-2 w-2 rounded-full transition-all ${isSelected ? "bg-luxury-burgundy shadow-xs scale-110" : "bg-atelier-border"}`} />
                  </div>

                  <h3 className="font-editorial text-lg lg:text-xl font-medium text-luxury-espresso mb-1 leading-tight">
                    {item.title}
                  </h3>

                  <p className="text-[10.5px] font-mono text-luxury-burgundy/80 uppercase tracking-wider mb-1">
                    {item.subhead}
                  </p>

                  <p className="text-[11px] text-luxury-cocoa leading-snug font-light line-clamp-2">
                    {item.summary}
                  </p>
                </div>

                <div className="mt-2.5 pt-2 border-t border-atelier-border-subtle flex items-center justify-between text-[9px] font-mono font-semibold tracking-wider uppercase text-luxury-burgundy">
                  <span>{isSelected ? "Active Pipeline" : "Inspect"}</span>
                  <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? "bg-luxury-burgundy" : "bg-transparent group-hover:bg-luxury-cocoa/40"}`} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Deep Stage Inspector Card with Live Visual Evolution */}
        <div className="relative">
          {/* Overlapping Floating Pill */}
          <div className="absolute -top-3 left-6 z-20 rounded-full bg-luxury-espresso text-luxury-ivory px-3.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-widest shadow-atelier flex items-center gap-1.5 border border-luxury-cocoa/30">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
            <span>Phase {activeStep.step} · Telemetry Inspector</span>
          </div>

          <motion.div
            key={activeStep.step}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="rounded-2xl border border-atelier-border bg-luxury-card p-4 lg:p-5 shadow-atelier"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Stage Deep Dive Details */}
              <div className="lg:col-span-8 space-y-2">
                <div className="flex items-center gap-2 text-xs text-luxury-burgundy font-mono font-semibold uppercase tracking-wider">
                  <span>Atelier Pipeline Milestone: {activeStep.title}</span>
                </div>

                <h4 className="font-editorial text-xl lg:text-2xl font-medium text-luxury-espresso leading-snug">
                  {activeStep.summary}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {activeStep.details.map((detail, dIdx) => (
                    <div
                      key={dIdx}
                      className="flex items-start gap-2 rounded-xl bg-luxury-sidebar/35 p-2.5 border border-atelier-border-subtle"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-luxury-burgundy mt-0.5 shrink-0" />
                      <p className="text-[11px] text-luxury-espresso leading-snug">
                        {detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dynamic Living Phase Preview Widget */}
              <div className="lg:col-span-4 rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/60 p-3.5 space-y-2 flex flex-col justify-between min-h-[140px]">
                <div className="flex items-center justify-between text-[10px] uppercase font-mono tracking-widest text-luxury-cocoa">
                  <span>Phase Output</span>
                  <span className="text-luxury-burgundy font-semibold">Live Preview</span>
                </div>

                {activeStepIndex === 0 && (
                  <div className="bg-luxury-card/90 rounded-lg p-2.5 border border-atelier-border-subtle font-mono text-[10.5px] space-y-1">
                    <div className="text-luxury-burgundy">{"{ category: \"Sculptural Coat\" }"}</div>
                    <div className="text-luxury-cocoa">{"{ weight: \"340 GSM Gabardine\" }"}</div>
                    <div className="text-emerald-600 dark:text-emerald-400">{"{ lapel_gorge: 72 }"}</div>
                  </div>
                )}

                {activeStepIndex === 1 && (
                  <div className="h-24 rounded-lg bg-[#F5ECE1] flex items-center justify-center border border-atelier-border-subtle overflow-hidden">
                    <GarmentArtwork look="cocoa-trench" showSketchOverlay={true} className="h-20 w-auto scale-90 opacity-80" />
                  </div>
                )}

                {activeStepIndex === 2 && (
                  <div className="flex items-center justify-center gap-2 py-2">
                    {["#581825", "#61483C", "#18181C", "#FFF0D1"].map((c, i) => (
                      <div key={i} className="h-9 w-9 rounded-full border border-atelier-border shadow-xs flex items-center justify-center" style={{ backgroundColor: c }}>
                        <span className="text-[8px] font-mono text-white/90">98%</span>
                      </div>
                    ))}
                  </div>
                )}

                {activeStepIndex === 3 && (
                  <div className="bg-luxury-card/90 rounded-lg p-2.5 border border-atelier-border-subtle text-xs flex items-center gap-2 text-luxury-espresso">
                    <Wand2 className="h-4 w-4 text-luxury-burgundy shrink-0 animate-spin" style={{ animationDuration: "6s" }} />
                    <span className="text-[11px] font-mono">Surgical Mask: Peak Lapels Applied (+12mm)</span>
                  </div>
                )}

                {activeStepIndex === 4 && (
                  <div className="bg-luxury-card/90 rounded-lg p-2.5 border border-[#D4AF37]/50 text-xs flex items-center justify-between shadow-xs">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#D4AF37]" />
                      <span className="font-mono text-[11px] text-luxury-espresso">SS27_TechPack.pdf</span>
                    </div>
                    <span className="rounded-full bg-[#D4AF37]/20 text-[#D4AF37] px-2 py-0.5 text-[9px] font-mono font-bold uppercase">
                      Ready
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-[10px] font-mono text-luxury-cocoa pt-1 border-t border-atelier-border-subtle">
                  <span>Spec: {activeStep.techSpec.split("·")[0]?.trim()}</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">100% Deterministic</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
