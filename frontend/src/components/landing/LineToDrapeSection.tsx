"use client";

import React, { useState, useRef } from "react";
import { Compass, PenTool, Sparkles, SlidersHorizontal, Ruler, Search, Wind } from "lucide-react";
import { motion } from "framer-motion";
import { GarmentArtwork } from "./FashionArtwork";

export const LineToDrapeSection: React.FC = () => {
  const [sliderPos, setSliderPos] = useState<number>(50);
  const [activeSilhouette, setActiveSilhouette] = useState<"trench" | "dress">("trench");
  const [loupeActive, setLoupeActive] = useState<boolean>(false);
  const [loupePos, setLoupePos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [clothFlutter, setClothFlutter] = useState<number>(0);
  const stageRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setLoupePos({ x, y });
  };

  const triggerFlutter = () => {
    setClothFlutter((prev) => prev + 1);
  };

  return (
    <section
      id="drape"
      className="scroll-mt-20 min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex items-center bg-luxury-ivory/90 border-b border-atelier-border-subtle relative overflow-hidden py-8 lg:py-0"
    >
      <div className="mx-auto max-w-7xl w-full px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          {/* Left Column: Descriptive Editorial & Tailoring Intent */}
          <div className="lg:col-span-5 space-y-4 lg:space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card/90 px-3.5 py-1.5 shadow-hairline">
              <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-luxury-burgundy">
                01 · Vector To Toile
              </span>
            </div>

            <h2 className="font-editorial text-4xl sm:text-5xl font-medium text-luxury-espresso leading-[1.08] tracking-tight">
              From line to drape.
            </h2>

            <p className="text-sm sm:text-base text-luxury-cocoa leading-relaxed font-light">
              A designer’s graphite stroke carries structural intent that words alone cannot express.
              Weave anchors vector contours, lapel pitches, and seam darts—rendering authentic fabric hand,
              drape weight, and directional lighting in real time.
            </p>

            {/* Silhouette Switcher Pills & Interactive Actions */}
            <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveSilhouette("trench")}
                className={`rounded-full px-4 sm:px-5 py-2 font-medium transition-all duration-200 border cursor-pointer ${
                  activeSilhouette === "trench"
                    ? "border-luxury-burgundy bg-luxury-burgundy text-white shadow-hairline"
                    : "border-atelier-border bg-luxury-card text-luxury-espresso hover:border-luxury-cocoa"
                }`}
              >
                Sculptural Trench · 340 GSM
              </button>
              <button
                type="button"
                onClick={() => setActiveSilhouette("dress")}
                className={`rounded-full px-4 sm:px-5 py-2 font-medium transition-all duration-200 border cursor-pointer ${
                  activeSilhouette === "dress"
                    ? "border-luxury-burgundy bg-luxury-burgundy text-white shadow-hairline"
                    : "border-atelier-border bg-luxury-card text-luxury-espresso hover:border-luxury-cocoa"
                }`}
              >
                Bias-Cut Evening Gown · 48 GSM
              </button>

              {/* Artistic Interactive Tools */}
              <button
                type="button"
                onClick={() => setLoupeActive((v) => !v)}
                title="Toggle 10x Thread Weave Microscope"
                className={`rounded-full px-3.5 py-2 font-medium inline-flex items-center gap-1.5 transition-all duration-200 border cursor-pointer text-xs ${
                  loupeActive
                    ? "border-luxury-burgundy bg-luxury-burgundy/15 text-luxury-burgundy font-semibold"
                    : "border-atelier-border bg-luxury-card/80 text-luxury-cocoa hover:text-luxury-espresso"
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                <span>10x Loupe {loupeActive ? "Active" : ""}</span>
              </button>

              <button
                type="button"
                onClick={triggerFlutter}
                title="Simulate Atelier Draft Breeze"
                className="rounded-full px-3.5 py-2 font-medium inline-flex items-center gap-1.5 transition-all duration-200 border border-atelier-border bg-luxury-card/80 text-luxury-cocoa hover:text-luxury-burgundy hover:border-luxury-burgundy/50 cursor-pointer text-xs"
              >
                <Wind className="h-3.5 w-3.5" />
                <span>Flutter Drape</span>
              </button>
            </div>

            {/* Real Patternmaking Telemetry Footnote */}
            <div className="pt-3 flex flex-wrap items-center gap-3 text-[10.5px] font-mono text-luxury-cocoa border-t border-atelier-border-subtle/80 uppercase">
              <span className="flex items-center gap-1.5">
                <Ruler className="h-3.5 w-3.5 text-luxury-burgundy shrink-0" />
                <span>Gorge Pitch: 72°</span>
              </span>
              <span>·</span>
              <span>Sweep: 142cm</span>
              <span>·</span>
              <span className="font-semibold text-luxury-espresso">Seam Regularization: 99.4%</span>
            </div>
          </div>

          {/* Right Column: Interactive Comparison Stage - Physical Dimensionality */}
          <div className="lg:col-span-7 relative">
            {/* Overlapping Status Pill */}
            <div className="absolute -top-3 left-6 z-20 rounded-full bg-luxury-espresso text-luxury-ivory px-3.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-widest shadow-atelier flex items-center gap-1.5 border border-luxury-cocoa/30">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Interactive Dual Scrubber · 1:1 Live</span>
            </div>

            <div className="relative mx-auto w-full max-w-2xl rounded-2xl lg:rounded-3xl border border-atelier-border bg-luxury-card shadow-atelier-elevated p-3.5 sm:p-5 overflow-hidden">
              {/* Top Stage Control Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-atelier-border-subtle text-xs">
                <div className="flex items-center gap-3 text-luxury-espresso font-medium">
                  <span className="flex items-center gap-1.5 text-luxury-cocoa">
                    <PenTool className="h-3.5 w-3.5 text-luxury-burgundy" />
                    <span className="font-mono text-[11px]">Graphite Vector ({sliderPos}%)</span>
                  </span>
                  <span>·</span>
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-luxury-burgundy" />
                    <span className="font-mono text-[11px]">Rendered Toile ({100 - sliderPos}%)</span>
                  </span>
                </div>
                <span className="text-[10px] font-mono text-luxury-cocoa/90 uppercase tracking-widest">
                  Slide Handle To Inspect Seams
                </span>
              </div>

              {/* Interactive Split Viewport with Flutter Animation */}
              <div
                ref={stageRef}
                onMouseMove={handleMouseMove}
                className="relative aspect-[4/3] sm:aspect-[16/11] max-h-[380px] w-full rounded-xl lg:rounded-2xl overflow-hidden bg-luxury-parchment/40 select-none border border-atelier-border-subtle cursor-ew-resize"
              >
                {/* Right: Rendered Photorealistic Garment */}
                <motion.div
                  key={`cloth-render-${clothFlutter}`}
                  initial={{ rotate: 0 }}
                  animate={{
                    rotate: [0, -1.2, 1.4, -0.6, 0.4, 0],
                    skewX: [0, -1.5, 1.5, -0.8, 0],
                  }}
                  transition={{ duration: 1.2, ease: "easeOut" }}
                  className="absolute inset-0 flex items-center justify-center p-4 bg-luxury-ivory"
                >
                  <GarmentArtwork
                    look={activeSilhouette === "trench" ? "cocoa-trench" : "burgundy-dress"}
                    variant="primary"
                    showSketchOverlay={false}
                    className="w-full h-full max-h-[92%] scale-[1.03]"
                  />
                  <div className="absolute bottom-3 right-3 rounded-full bg-luxury-card/95 border border-atelier-border px-2.5 py-0.5 text-[9.5px] font-mono font-semibold text-luxury-espresso uppercase tracking-wider backdrop-blur-md shadow-xs">
                    Physical Toile Spec
                  </div>
                </motion.div>

                {/* Left: Raw Pencil Sketch Overlay clipped to slider position */}
                <div
                  className="absolute inset-0 overflow-hidden flex items-center justify-center p-4 bg-[#F3ECE1] border-r-2 border-luxury-burgundy shadow-[2px_0_12px_rgba(102,67,67,0.35)]"
                  style={{ width: `${sliderPos}%` }}
                >
                  <motion.div
                    key={`cloth-sketch-${clothFlutter}`}
                    initial={{ rotate: 0 }}
                    animate={{
                      rotate: [0, -1.2, 1.4, -0.6, 0.4, 0],
                      skewX: [0, -1.5, 1.5, -0.8, 0],
                    }}
                    transition={{ duration: 1.2, ease: "easeOut" }}
                    className="absolute inset-0 flex items-center justify-center p-4 w-[650px] max-w-none"
                  >
                    <GarmentArtwork
                      look={activeSilhouette === "trench" ? "cocoa-trench" : "burgundy-dress"}
                      variant="primary"
                      showSketchOverlay={true}
                      className="w-full h-full max-h-[92%] scale-[1.03] opacity-90 filter contrast-125"
                    />
                  </motion.div>
                  <div className="absolute bottom-3 left-3 rounded-full bg-luxury-card/95 border border-atelier-border px-2.5 py-0.5 text-[9.5px] font-mono font-semibold text-luxury-cocoa uppercase tracking-wider backdrop-blur-md shadow-xs">
                    Raw Vector Contours
                  </div>
                </div>

                {/* Scrubber Divider Line with Central Grip */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-luxury-burgundy cursor-ew-resize z-20 pointer-events-none"
                  style={{ left: `${sliderPos}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-8 w-8 rounded-full bg-luxury-card border-2 border-luxury-burgundy shadow-atelier flex items-center justify-center text-luxury-burgundy transition-transform active:scale-110">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  </div>
                </div>

                {/* Tailor's 10x Thread Loupe Overlay (When Active) */}
                {loupeActive && (
                  <div
                    className="pointer-events-none absolute z-30 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#D4AF37] bg-luxury-card/90 shadow-2xl backdrop-blur-md overflow-hidden flex flex-col items-center justify-center"
                    style={{ left: `${loupePos.x}%`, top: `${loupePos.y}%` }}
                  >
                    {/* Simulated magnified weave lattice inside loupe */}
                    <div
                      className="absolute inset-0 opacity-25"
                      style={{
                        backgroundImage: `radial-gradient(currentColor 1.5px, transparent 1.5px)`,
                        backgroundSize: "6px 6px",
                      }}
                    />
                    <div className="relative z-10 text-center px-1">
                      <span className="block text-[8px] font-mono uppercase tracking-widest text-luxury-burgundy font-semibold">
                        10x Macro Weave
                      </span>
                      <span className="block text-[9px] font-semibold text-luxury-espresso font-editorial">
                        {activeSilhouette === "trench" ? "63° Twill Weft" : "100% Silk Warp"}
                      </span>
                      <span className="block text-[7.5px] font-mono text-luxury-cocoa mt-0.5">
                        {activeSilhouette === "trench" ? "340 GSM · 240 EPI" : "48 GSM · 180 EPI"}
                      </span>
                    </div>
                  </div>
                )}

                {/* Range Input overlaid across viewport for 60fps dragging */}
                <input
                  type="range"
                  min="5"
                  max="95"
                  value={sliderPos}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  aria-label="Inspect Line to Drape comparison"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
