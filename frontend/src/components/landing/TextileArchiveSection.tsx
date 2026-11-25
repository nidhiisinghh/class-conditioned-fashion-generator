"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Copy, Droplets, Layers, Sparkles, Wind, Sun, Moon, Zap, Palette } from "lucide-react";

interface TextileSpec {
  id: string;
  name: string;
  gsm: number;
  weave: string;
  drapeScore: string;
  luster: string;
  suggestedCategories: string;
  description: string;
  textureType: "satin" | "crepe" | "organza" | "gabardine" | "velvet" | "linen";
}

const TEXTILES: TextileSpec[] = [
  {
    id: "duchess-satin",
    name: "Heavy Silk Duchess Satin",
    gsm: 280,
    weave: "8-End Satin Weave",
    drapeScore: "Sculptural & Voluminous",
    luster: "Subtle Pearlescent Sheen",
    suggestedCategories: "Ballgowns, Corseted Bodices, Opera Capes",
    description: "A substantial, tightly woven silk with high structural retention. Creates deep, architectural pleats that hold form without internal boning.",
    textureType: "satin",
  },
  {
    id: "wool-crepe",
    name: "Double-Faced Wool Crepe",
    gsm: 380,
    weave: "Twisted Yarn Crepe Weave",
    drapeScore: "Fluid Fluidity with Heavy Hand",
    luster: "Ultra-Matte Light Absorption",
    suggestedCategories: "Tailored Blazers, Trench Coats, Pencil Skirts",
    description: "High-twist worsted wool yarns provide natural spring and wrinkle resistance. Imparts sharp, clean shoulder lines and hemlines.",
    textureType: "crepe",
  },
  {
    id: "silk-organza",
    name: "Mulberry Silk Organza",
    gsm: 48,
    weave: "Open Plain Weave",
    drapeScore: "Crisp & Gossamer",
    luster: "Sheer Semi-Translucent",
    suggestedCategories: "Tiered Gowns, Billowing Sleeves, Sheer Overlays",
    description: "Remarkably lightweight yet naturally stiff. Perfect for building voluminous lantern sleeves and transparent overlay silhouettes.",
    textureType: "organza",
  },
  {
    id: "cotton-gabardine",
    name: "Combed Cotton Gabardine",
    gsm: 340,
    weave: "63° Steep Twill",
    drapeScore: "Structured & Weatherproof",
    luster: "Satin-Finish Twill",
    suggestedCategories: "Double-Breasted Trench Coats, Field Jackets",
    description: "Dense diagonal twill weave developed for luxury outerwear. Holds sharp storm flaps, epaulettes, and cinched belted waists.",
    textureType: "gabardine",
  },
  {
    id: "crushed-velvet",
    name: "Silk-Rayon Antique Velvet",
    gsm: 320,
    weave: "Cut Warp Pile",
    drapeScore: "Liquid & Heavy",
    luster: "Deep Chiaroscuro Gradient",
    suggestedCategories: "Evening Capes, Smoking Jackets, Floor Gowns",
    description: "Plush directional pile that refracts runway spotlighting into dramatic tonal shadows and rich jewel highlights.",
    textureType: "velvet",
  },
  {
    id: "selvedge-linen",
    name: "Irish Raw Selvedge Linen",
    gsm: 240,
    weave: "Huckaback Linen Slub",
    drapeScore: "Dry, Relaxed Roll",
    luster: "Natural Matte",
    suggestedCategories: "Summer Tailoring, Relaxed Trousers, Overshirts",
    description: "Long-staple organic flax with subtle textural slubbing. Softens organically with movement while maintaining clean crease lines.",
    textureType: "linen",
  },
];

const COLORWAYS = [
  { name: "Grand Cru Burgundy", hex: "#581825", role: "Primary Silk Crepe" },
  { name: "Imperial Emerald", hex: "#1B4D3E", role: "Evening Velvet" },
  { name: "Midnight Sapphire", hex: "#1A243D", role: "Tailored Suiting" },
  { name: "Burnished 22k Gold", hex: "#D4AF37", role: "Fine Metalwork" },
  { name: "Antique Bronze Silk", hex: "#6E4720", role: "Lining & Trims" },
  { name: "Obsidian Box Calf", hex: "#0F1420", role: "Leather Accents" },
  { name: "Warm Alabaster", hex: "#FFF0D1", role: "Atelier Base" },
];

export const TextileArchiveSection: React.FC = () => {
  const [selectedTextileId, setSelectedTextileId] = useState<string>("duchess-satin");
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [activeColorHex, setActiveColorHex] = useState<string>("#581825");
  const [activeColorName, setActiveColorName] = useState<string>("Grand Cru Burgundy");
  const [secondaryColorHex, setSecondaryColorHex] = useState<string | null>(null);
  const [isOmbre, setIsOmbre] = useState<boolean>(false);
  const [lightingSpectra, setLightingSpectra] = useState<"5500k" | "3200k" | "uv">("5500k");
  const [dyeKey, setDyeKey] = useState<number>(0);
  const [specimenMouse, setSpecimenMouse] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  const activeTextile = TEXTILES.find((t) => t.id === selectedTextileId) || TEXTILES[0];

  const handleSelectColor = (c: { name: string; hex: string }) => {
    if (isOmbre) {
      setSecondaryColorHex(c.hex);
    } else {
      setActiveColorHex(c.hex);
      setActiveColorName(c.name);
    }
    setCopiedHex(c.hex);
    setDyeKey((k) => k + 1);
    navigator.clipboard.writeText(c.hex);
    setTimeout(() => setCopiedHex(null), 1800);
  };

  const handleSpecimenMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpecimenMouse({ x, y });
  };

  // Dynamic filter for lighting spectroscopy
  const getLightingFilter = () => {
    if (lightingSpectra === "3200k") return "sepia(0.25) contrast(1.1) brightness(1.05)";
    if (lightingSpectra === "uv") return "contrast(1.35) saturate(1.5) hue-rotate(-20deg)";
    return "contrast(1.04) brightness(1.0)";
  };

  return (
    <section
      id="textiles"
      className="scroll-mt-20 min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex items-center bg-luxury-ivory border-b border-atelier-border-subtle relative overflow-hidden py-8 lg:py-0"
    >
      {/* Dynamic Ambient Room Tint (Reacts in real time to the selected couture dye) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <motion.div
          animate={{ backgroundColor: activeColorHex }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          className="absolute -top-32 right-1/4 w-[750px] h-[750px] rounded-full blur-[170px] opacity-25 dark:opacity-20"
        />
        {secondaryColorHex && isOmbre && (
          <motion.div
            animate={{ backgroundColor: secondaryColorHex }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            className="absolute -bottom-32 left-1/4 w-[650px] h-[650px] rounded-full blur-[160px] opacity-20 dark:opacity-15"
          />
        )}
      </div>

      <div className="mx-auto max-w-7xl w-full px-5 sm:px-8 lg:px-12 flex flex-col justify-center relative z-10">
        {/* Section Header with Color Laboratory Controls */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-3.5 lg:mb-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card/90 px-3.5 py-1.5 shadow-hairline">
              <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-luxury-burgundy">
                03 · Material &amp; Pigment Laboratory
              </span>
            </div>

            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-luxury-espresso leading-[1.08] tracking-tight">
              The Textile &amp; Palette Archive.
            </h2>

            <p className="text-xs sm:text-sm text-luxury-cocoa leading-relaxed font-light max-w-2xl">
              Luxury apparel begins at the yarn. Weave models authentic fabric GSM, weave architecture,
              and light refraction so generated concepts translate effortlessly into physical muslin toiles.
            </p>
          </div>

          {/* Lighting Spectroscopy Switcher */}
          <div className="flex items-center gap-1.5 bg-luxury-card/90 border border-atelier-border rounded-full p-1 text-xs self-start sm:self-end shadow-hairline">
            <button
              type="button"
              onClick={() => setLightingSpectra("5500k")}
              className={`px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                lightingSpectra === "5500k"
                  ? "bg-luxury-burgundy text-white shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              5500K Studio
            </button>
            <button
              type="button"
              onClick={() => setLightingSpectra("3200k")}
              className={`px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                lightingSpectra === "3200k"
                  ? "bg-[#A0522D] text-white shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              3200K Tungsten
            </button>
            <button
              type="button"
              onClick={() => setLightingSpectra("uv")}
              className={`px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                lightingSpectra === "uv"
                  ? "bg-indigo-900 text-indigo-200 shadow-hairline"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              }`}
            >
              UV Runway
            </button>
          </div>
        </div>

        {/* Textile Swatch Matrix */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start mb-2">
          {/* Swatch Selector Cards & Mini Palette */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {TEXTILES.map((textile) => {
                const isSelected = textile.id === selectedTextileId;
                return (
                  <button
                    key={textile.id}
                    type="button"
                    onClick={() => setSelectedTextileId(textile.id)}
                    className={`rounded-xl border p-2.5 sm:p-3 text-left transition-all duration-200 relative cursor-pointer ${
                      isSelected
                        ? "border-luxury-burgundy bg-luxury-card ring-1 ring-luxury-burgundy/30 shadow-atelier -translate-y-0.5"
                        : "border-atelier-border bg-luxury-card/70 hover:border-luxury-cocoa/40 hover:bg-luxury-card shadow-xs"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono text-luxury-cocoa mb-1">
                      <span className="font-semibold">{textile.gsm} GSM</span>
                      {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />}
                    </div>
                    <h4 className="text-xs font-semibold text-luxury-espresso line-clamp-1 leading-snug">
                      {textile.name}
                    </h4>
                    <p className="mt-0.5 text-[9.5px] font-mono uppercase tracking-wider text-luxury-burgundy font-medium">
                      {textile.weave.split(" ")[0]} Weave
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Curated Colorway Harmonies Strip with Ombré Tool */}
            <div className="rounded-xl border border-atelier-border bg-luxury-sidebar/35 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] font-semibold text-luxury-burgundy">
                  Couture Colorways · Delta-E Tolerances
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOmbre((v) => !v);
                      if (isOmbre) setSecondaryColorHex(null);
                    }}
                    className={`text-[9.5px] font-mono px-2 py-0.5 rounded-full border transition-all cursor-pointer ${
                      isOmbre
                        ? "border-luxury-burgundy bg-luxury-burgundy text-white font-semibold"
                        : "border-atelier-border bg-luxury-card text-luxury-cocoa hover:text-luxury-espresso"
                    }`}
                  >
                    {isOmbre ? "Ombré Mode: ON" : "Enable Ombré"}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {COLORWAYS.map((c) => {
                  const isPrimary = activeColorHex === c.hex;
                  const isSecondary = secondaryColorHex === c.hex;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => handleSelectColor(c)}
                      title={`${c.name} (${c.hex}) - Click to infuse dye`}
                      className={`group rounded-lg border p-1 text-center transition-all duration-200 cursor-pointer ${
                        isPrimary
                          ? "border-luxury-burgundy ring-2 ring-luxury-burgundy/60 bg-luxury-tint"
                          : isSecondary
                          ? "border-amber-500 ring-2 ring-amber-400 bg-luxury-tint"
                          : "border-atelier-border-subtle bg-luxury-card hover:border-luxury-burgundy"
                      }`}
                    >
                      <div
                        className="h-6 w-full rounded-md border border-black/10 shadow-inner"
                        style={{ backgroundColor: c.hex }}
                      />
                      <div className="mt-1 flex items-center justify-center font-mono text-[9px] text-luxury-cocoa truncate">
                        {copiedHex === c.hex ? (
                          <Check className="h-2.5 w-2.5 text-luxury-burgundy" />
                        ) : (
                          <span>{c.hex.slice(0, 4)}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Detailed Textile Inspector with Interactive Specular Sheen & Visual Draped Swatch */}
          <div className="lg:col-span-6 relative">
            {/* Overlapping Floating Specimen Tag */}
            <div className="absolute -top-3 right-6 z-20 rounded-full bg-luxury-burgundy text-white px-3.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-widest shadow-atelier flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" />
              <span>Specimen #T-{activeTextile.gsm}</span>
            </div>

            <div
              onMouseMove={handleSpecimenMouseMove}
              className="relative rounded-2xl border border-atelier-border bg-luxury-card p-4 lg:p-5 shadow-atelier overflow-hidden"
              style={{
                backgroundImage: `radial-gradient(circle at ${specimenMouse.x}% ${specimenMouse.y}%, rgba(255, 255, 255, 0.16) 0%, transparent 60%)`,
              }}
            >
              {/* Liquid Dye Wave Sweep */}
              <motion.div
                key={dyeKey}
                initial={{ scale: 0, opacity: 0.7 }}
                animate={{ scale: 3.2, opacity: 0 }}
                transition={{ duration: 1.2, ease: "easeOut" }}
                className="pointer-events-none absolute h-64 w-64 rounded-full -translate-x-1/2 -translate-y-1/2 blur-2xl"
                style={{
                  left: "50%",
                  top: "50%",
                  backgroundColor: isOmbre && secondaryColorHex ? secondaryColorHex : activeColorHex,
                }}
              />

              <div className="relative z-10">
                <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-2.5 mb-2.5">
                  <div>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] font-semibold text-luxury-burgundy">
                      Active Textile Specimen
                    </span>
                    <h3 className="font-editorial text-2xl font-medium text-luxury-espresso mt-0.5">
                      {activeTextile.name}
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-lg font-semibold text-luxury-espresso block leading-none">
                      {activeTextile.gsm}
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-luxury-cocoa">
                      Grams / M²
                    </span>
                  </div>
                </div>

                {/* Visual Draped Silk & Velvet Swatch Display (Recolors live with lighting filter) */}
                <div
                  className="relative aspect-[16/7] max-h-[140px] w-full rounded-xl border border-atelier-border-subtle overflow-hidden mb-3 flex items-center justify-center shadow-inner transition-all duration-300"
                  style={{
                    filter: getLightingFilter(),
                    background: isOmbre && secondaryColorHex
                      ? `linear-gradient(135deg, ${activeColorHex} 0%, ${secondaryColorHex} 100%)`
                      : activeColorHex,
                  }}
                >
                  {/* Realistic Fabric Pleat Draping & Shading Overlay */}
                  <svg
                    viewBox="0 0 400 140"
                    className="absolute inset-0 w-full h-full opacity-65 pointer-events-none mix-blend-multiply"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0,0 C60,40 120,10 180,60 C240,110 320,30 400,80 L400,140 L0,140 Z"
                      fill="black"
                      opacity="0.25"
                    />
                    <path
                      d="M0,0 C80,70 140,20 220,90 C300,140 360,50 400,120 L400,140 L0,140 Z"
                      fill="black"
                      opacity="0.35"
                    />
                  </svg>

                  {/* Pearlescent Highlight Sheen Curve */}
                  <div
                    className="absolute inset-0 pointer-events-none opacity-40 mix-blend-screen"
                    style={{
                      background: `radial-gradient(ellipse at ${specimenMouse.x}% ${specimenMouse.y}%, rgba(255,255,255,0.7) 0%, transparent 60%)`,
                    }}
                  />

                  {/* Live Draped Fabric Badge */}
                  <div className="absolute bottom-2 left-2 rounded-full bg-luxury-card/90 border border-atelier-border px-2.5 py-0.5 text-[9px] font-mono font-semibold text-luxury-espresso backdrop-blur-md shadow-xs">
                    {activeTextile.textureType.toUpperCase()} WEAVE · {activeColorName}
                    {isOmbre && secondaryColorHex ? " + OMBRÉ DIP" : ""}
                  </div>

                  <div className="absolute top-2 right-2 rounded-full bg-black/60 text-white/95 px-2 py-0.5 text-[8.5px] font-mono uppercase tracking-wider backdrop-blur-md">
                    ΔE &lt; 0.4 · Pant. Verified
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/40 p-2 space-y-0.5">
                    <span className="text-[9px] font-sans uppercase tracking-wider text-luxury-cocoa block">
                      Weave Construction
                    </span>
                    <span className="font-semibold text-luxury-espresso block text-[10.5px] truncate">
                      {activeTextile.weave}
                    </span>
                  </div>
                  <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/40 p-2 space-y-0.5">
                    <span className="text-[9px] font-sans uppercase tracking-wider text-luxury-cocoa block">
                      Drape Dynamic
                    </span>
                    <span className="font-semibold text-luxury-espresso block text-[10.5px] truncate">
                      {activeTextile.drapeScore}
                    </span>
                  </div>
                  <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/40 p-2 space-y-0.5">
                    <span className="text-[9px] font-sans uppercase tracking-wider text-luxury-cocoa block">
                      Specular Response
                    </span>
                    <span className="font-semibold text-luxury-espresso block text-[10.5px] truncate">
                      {activeTextile.luster}
                    </span>
                  </div>
                  <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/40 p-2 space-y-0.5">
                    <span className="text-[9px] font-sans uppercase tracking-wider text-luxury-cocoa block">
                      Couture Application
                    </span>
                    <span className="font-semibold text-luxury-burgundy block text-[10.5px] truncate">
                      {activeTextile.suggestedCategories}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
