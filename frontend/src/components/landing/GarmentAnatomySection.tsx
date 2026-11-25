"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Compass, PenTool, Sparkles, CheckCircle2, Ruler, Eye, EyeOff } from "lucide-react";
import { GarmentArtwork } from "./FashionArtwork";

interface AnatomyPin {
  id: string;
  x: number; // percentage
  y: number; // percentage
  title: string;
  tag: string;
  description: string;
  spec: string;
  lineCoords?: { x1: number; y1: number; x2: number; y2: number };
}

const PINS: AnatomyPin[] = [
  {
    id: "lapel-pitch",
    x: 48,
    y: 22,
    title: "Collar Pitch & Notch Geometry",
    tag: "Patternmaking CAD",
    description: "Peak lapel gorge angle and notch depth calibrated for structured tailoring balance. Eliminates collar roll distortion across viewpoints.",
    spec: "Gorge Angle: 72° · Peak Width: 9.5cm",
    lineCoords: { x1: 34, y1: 22, x2: 62, y2: 22 },
  },
  {
    id: "waist-suppression",
    x: 52,
    y: 44,
    title: "Anatomical Waist Suppression",
    tag: "Structural Darts",
    description: "Dual front and side suppression darts cinch the natural waistline without artificial fabric tension or distorted side seam lines.",
    spec: "Suppression Ratio: 1.34 · Dual French Darts",
    lineCoords: { x1: 30, y1: 44, x2: 70, y2: 44 },
  },
  {
    id: "resnet-classifier",
    x: 32,
    y: 35,
    title: "Category Verification Architecture",
    tag: "Integrity Subsystem",
    description: "Every synthesized look is evaluated by an automated fashion classifier to enforce category agreement (target ≥ 90%) against the design brief.",
    spec: "Classification: Coat (98.4% Confidence)",
    lineCoords: { x1: 24, y1: 35, x2: 44, y2: 35 },
  },
  {
    id: "hemline-fall",
    x: 50,
    y: 78,
    title: "Grainline Balance & Hem Drop",
    tag: "Fabric Physics",
    description: "Even hem sweep balanced against garment weight and grainline drop, ensuring physical manufacture feasibility for production cutting rooms.",
    spec: "Sweep: 142cm · Blind Hem Allowance: 4.5cm",
    lineCoords: { x1: 22, y1: 78, x2: 78, y2: 78 },
  },
];

export const GarmentAnatomySection: React.FC = () => {
  const [activePinId, setActivePinId] = useState<string>("lapel-pitch");
  const [xrayMode, setXrayMode] = useState<boolean>(false);
  const activePin = PINS.find((p) => p.id === activePinId) || PINS[0];

  return (
    <section
      id="anatomy"
      className="scroll-mt-20 min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex items-center bg-luxury-sidebar/30 border-b border-atelier-border-subtle relative overflow-hidden py-8 lg:py-0"
    >
      <div className="mx-auto max-w-7xl w-full px-5 sm:px-8 lg:px-12 flex flex-col justify-center">
        {/* Section Header with X-Ray Blueprint Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-3.5 lg:mb-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card/90 px-3.5 py-1.5 shadow-hairline">
              <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-luxury-burgundy">
                04 · Technical Tailoring
              </span>
            </div>

            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-luxury-espresso leading-[1.08] tracking-tight">
              Garment Anatomy.
            </h2>

            <p className="text-xs sm:text-sm text-luxury-cocoa leading-relaxed font-light max-w-2xl">
              Weave enforces true fashion engineering. Every silhouette adheres to anatomical seam placements,
              structural dart geometry, and patternmaking metrics required by physical cutting rooms.
            </p>
          </div>

          {/* Interactive X-Ray Toggle Button */}
          <button
            type="button"
            onClick={() => setXrayMode((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-hairline ${
              xrayMode
                ? "border-cyan-500 bg-cyan-950/80 text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.4)]"
                : "border-atelier-border bg-luxury-card text-luxury-espresso hover:border-luxury-burgundy"
            }`}
          >
            {xrayMode ? <Eye className="h-3.5 w-3.5 text-cyan-400" /> : <EyeOff className="h-3.5 w-3.5 text-luxury-burgundy" />}
            <span>{xrayMode ? "X-Ray Canvas Active" : "View Interior X-Ray"}</span>
          </button>
        </div>

        {/* Interactive Anatomy Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
          {/* Garment Stage with Pulsing Interactive Pins */}
          <div className="lg:col-span-6 relative mx-auto w-full max-w-sm lg:max-w-none">
            {/* Overlapping Floating Status Pill */}
            <div className="absolute -top-3 left-6 z-20 rounded-full bg-luxury-espresso text-luxury-ivory px-3.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-widest shadow-atelier flex items-center gap-1.5 border border-luxury-cocoa/30">
              <Ruler className="h-3 w-3 text-luxury-burgundy" />
              <span>Interactive Anatomy Pins · Live Measurements</span>
            </div>

            <div className={`relative aspect-[3/4] max-h-[380px] w-full rounded-2xl lg:rounded-3xl border transition-all duration-300 p-4 shadow-atelier-elevated overflow-hidden flex items-center justify-center ${
              xrayMode ? "border-cyan-500/60 bg-[#0A121E]" : "border-atelier-border bg-luxury-card"
            }`}>
              <div className={`w-full h-full max-h-[92%] transition-all duration-300 flex items-center justify-center ${
                xrayMode ? "invert hue-rotate-180 brightness-125 contrast-150 opacity-80" : ""
              }`}>
                <GarmentArtwork
                  look="espresso-blazer"
                  variant="primary"
                  showSketchOverlay={xrayMode}
                  className="w-full h-full scale-[1.02]"
                />
              </div>

              {/* Dynamic Measuring Tape Dimension Line SVG */}
              {activePin.lineCoords && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-15">
                  <line
                    x1={`${activePin.lineCoords.x1}%`}
                    y1={`${activePin.lineCoords.y1}%`}
                    x2={`${activePin.lineCoords.x2}%`}
                    y2={`${activePin.lineCoords.y2}%`}
                    stroke={xrayMode ? "#06B6D4" : "#B98383"}
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <circle cx={`${activePin.lineCoords.x1}%`} cy={`${activePin.lineCoords.y1}%`} r="3" fill={xrayMode ? "#06B6D4" : "#664343"} />
                  <circle cx={`${activePin.lineCoords.x2}%`} cy={`${activePin.lineCoords.y2}%`} r="3" fill={xrayMode ? "#06B6D4" : "#664343"} />
                </svg>
              )}

              {/* Architectural Grid Lines Overlay */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none opacity-20 border border-dashed border-luxury-cocoa/40 m-4 rounded-xl"
              />

              {/* Pulsing Anatomy Pins */}
              {PINS.map((pin) => {
                const isActive = pin.id === activePinId;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setActivePinId(pin.id)}
                    style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 group z-20 focus:outline-none cursor-pointer"
                    aria-label={`Inspect ${pin.title}`}
                  >
                    <span className="relative flex h-6 w-6 items-center justify-center">
                      <span
                        className={`absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping ${
                          isActive ? "bg-luxury-burgundy" : "bg-luxury-cocoa"
                        }`}
                      />
                      <span
                        className={`relative inline-flex h-4.5 w-4.5 rounded-full border-2 items-center justify-center text-[9px] font-bold shadow-atelier transition-transform duration-200 group-hover:scale-110 ${
                          isActive
                            ? "bg-luxury-burgundy border-white text-white"
                            : "bg-luxury-card border-luxury-espresso text-luxury-espresso"
                        }`}
                      >
                        +
                      </span>
                    </span>
                  </button>
                );
              })}

              {/* Floating Status Pill */}
              <div className="absolute top-3 left-3 rounded-full bg-luxury-card/95 border border-atelier-border px-2.5 py-0.5 text-[9.5px] font-mono font-semibold text-luxury-espresso uppercase tracking-wider backdrop-blur-md shadow-xs">
                Specimen #04 · Tailored
              </div>
            </div>
          </div>

          {/* Pin Information Card */}
          <div className="lg:col-span-6 space-y-3">
            <motion.div
              key={activePin.id}
              initial={{ opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.22 }}
              className="rounded-2xl border border-atelier-border bg-luxury-card p-4 lg:p-5 shadow-atelier space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-2.5">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] font-semibold text-luxury-burgundy">
                  {activePin.tag}
                </span>
                <span className="font-mono text-[10.5px] text-luxury-cocoa">
                  Anatomy Callout
                </span>
              </div>

              <h3 className="font-editorial text-2xl font-medium text-luxury-espresso leading-snug">
                {activePin.title}
              </h3>

              <p className="text-xs text-luxury-cocoa leading-relaxed font-light">
                {activePin.description}
              </p>

              <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/40 p-2.5 space-y-1">
                <span className="text-[9.5px] uppercase font-mono tracking-wider text-luxury-cocoa block font-medium">
                  Patternmaking Specification
                </span>
                <span className="font-mono text-[11px] font-semibold text-luxury-espresso block">
                  {activePin.spec}
                </span>
              </div>
            </motion.div>

            {/* Quick-Switch Pill List */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {PINS.map((pin) => (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => setActivePinId(pin.id)}
                  className={`rounded-xl border px-3 py-1.5 text-left text-xs font-medium transition-all duration-150 cursor-pointer ${
                    pin.id === activePinId
                      ? "border-luxury-burgundy bg-luxury-burgundy text-white shadow-2xs"
                      : "border-atelier-border bg-luxury-card text-luxury-espresso hover:border-luxury-cocoa"
                  }`}
                >
                  <span className="block truncate text-[11px] font-mono">{pin.title}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
