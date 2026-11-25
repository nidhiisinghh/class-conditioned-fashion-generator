"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Compass,
  Copy,
  Crown,
  Download,
  Eye,
  Gem,
  Loader2,
  Printer,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { ConceptImage, CoutureStylingFolio, StructuredBrief } from "@/types";
import { api } from "@/lib/api";
import { generateClientFolio } from "@/lib/stylingFolio";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { AtelierImage } from "@/components/ui/AtelierImage";
import { cn } from "@/lib/utils";

interface CoutureStylingFolioModalProps {
  concept: ConceptImage | null;
  brief?: StructuredBrief | null;
  lookIndex?: number;
  onClose: () => void;
}

type TabType = "all" | "jewelry" | "footwear_bag" | "beauty";

export const CoutureStylingFolioModal: React.FC<CoutureStylingFolioModalProps> = ({
  concept,
  brief,
  lookIndex = 1,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>("all");
  const [folio, setFolio] = useState<CoutureStylingFolio | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Initialize or fetch styling folio
  useEffect(() => {
    if (!concept) {
      setFolio(null);
      return;
    }

    // Immediate client-side hydration so the user sees instant editorial layout
    const initialFolio = generateClientFolio(concept, brief, lookIndex);
    setFolio(initialFolio);

    // Sync with backend API in the background
    let isCancelled = false;
    api
      .getConceptStylingFolio(concept.concept_image_id)
      .then((serverFolio) => {
        if (!isCancelled && serverFolio) {
          setFolio(serverFolio);
        }
      })
      .catch((err) => {
        console.warn("Using client-computed styling folio:", err);
      });

    return () => {
      isCancelled = true;
    };
  }, [concept, brief, lookIndex]);

  if (!concept || !folio) return null;

  const handleCopyHex = (hex: string) => {
    navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 2000);
  };

  const handleExportPdf = async () => {
    if (!concept) return;
    setIsExporting(true);
    try {
      const res = await api.exportConceptStylingFolio(concept.concept_image_id);
      window.open(res.pdf_url, "_blank");
    } catch (err) {
      console.error("PDF export failed:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
      {/* Print-specific style overrides */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #couture-folio-modal,
          #couture-folio-modal * {
            visibility: visible !important;
          }
          #couture-folio-modal {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #fff !important;
            color: #000 !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <motion.div
        id="couture-folio-modal"
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        className="relative w-full max-w-5xl rounded-3xl border border-atelier-border bg-luxury-card p-4 sm:p-6 shadow-atelier-elevated my-auto max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Editorial Haute Couture Header */}
        <div className="flex items-center justify-between border-b border-atelier-border pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy border border-luxury-burgundy/25 shadow-xs">
              <Crown className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-luxury-burgundy">
                  Salon Edition &bull; Haute Couture Folio
                </span>
                <span className="rounded-full bg-luxury-sidebar px-2.5 py-0.5 text-[11px] font-semibold text-luxury-espresso border border-atelier-border-subtle">
                  Look {folio.look_index}
                </span>
              </div>
              <h2 className="font-editorial text-2xl font-semibold text-luxury-espresso leading-tight">
                {folio.look_title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-full border border-atelier-border bg-luxury-ivory px-3 py-1.5 text-xs font-medium text-luxury-espresso hover:bg-luxury-sidebar transition-colors shadow-2xs"
              title="Print Runway Call Sheet"
            >
              <Printer className="h-3.5 w-3.5 text-luxury-cocoa" />
              <span className="hidden sm:inline">Print Sheet</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 rounded-full border border-luxury-burgundy/30 bg-luxury-burgundy-soft px-3.5 py-1.5 text-xs font-semibold text-luxury-burgundy hover:bg-luxury-sidebar transition-colors shadow-2xs disabled:opacity-50"
              title="Download Styling Folio PDF"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {isExporting ? "Compiling..." : "Export PDF"}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar transition-colors"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Screen only) */}
        <div className="flex items-center gap-1.5 pt-3 pb-2 border-b border-atelier-border-subtle no-print overflow-x-auto text-xs shrink-0">
          {[
            { id: "all", label: "Complete Runway Package", icon: Sparkles },
            { id: "jewelry", label: "Haute Joaillerie", icon: Gem },
            { id: "footwear_bag", label: "Souliers & Minaudière", icon: Crown },
            { id: "beauty", label: "Runway Direction & Beauty", icon: Eye },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as TabType)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all shrink-0",
                  isActive
                    ? "bg-luxury-burgundy text-white shadow-xs"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Folio Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Garment Render + Color Harmony Palette + Salon Context */}
            <div className="lg:col-span-5 space-y-4">
              {/* Garment Image Showcase */}
              <div className="relative rounded-2xl overflow-hidden bg-luxury-ivory border border-atelier-border shadow-atelier">
                <AtelierImage
                  src={concept.url}
                  alt={folio.look_title}
                  aspectRatio="aspect-square"
                />
                <div className="absolute top-2.5 left-2.5 rounded-full bg-black/60 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs">
                  {folio.garment_specs.silhouette} &bull; {folio.garment_specs.fabric}
                </div>
              </div>

              {/* Curated Colorway Harmonies */}
              <div className="rounded-2xl border border-atelier-border bg-luxury-sidebar/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-luxury-burgundy">
                    Curated Runway Palette
                  </span>
                  <span className="text-[10px] text-luxury-cocoa">
                    Click hex to copy
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {folio.palette.map((swatch) => (
                    <button
                      key={swatch.role}
                      type="button"
                      onClick={() => handleCopyHex(swatch.hex)}
                      className="group flex items-center gap-2.5 p-2 rounded-xl bg-luxury-card border border-atelier-border-subtle hover:border-luxury-burgundy transition-all text-left"
                    >
                      <span
                        className="h-7 w-7 rounded-lg border border-black/10 shrink-0 shadow-2xs"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-luxury-espresso truncate leading-tight">
                          {swatch.name}
                        </p>
                        <p className="text-[10px] text-luxury-cocoa truncate flex items-center gap-1 font-mono">
                          {swatch.hex}
                          {copiedHex === swatch.hex ? (
                            <Check className="h-2.5 w-2.5 text-emerald-600 inline" />
                          ) : (
                            <Copy className="h-2.5 w-2.5 opacity-0 group-hover:opacity-100 inline" />
                          )}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Garment Specifications Deck */}
              <div className="rounded-2xl border border-atelier-border bg-luxury-card p-3.5 space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-luxury-cocoa">
                  Garment Construction
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-luxury-cocoa block">
                      Category
                    </span>
                    <strong className="text-luxury-espresso">
                      {folio.garment_specs.category}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-luxury-cocoa block">
                      Fabric
                    </span>
                    <strong className="text-luxury-espresso">
                      {folio.garment_specs.fabric}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-luxury-cocoa block">
                      Color Tone
                    </span>
                    <strong className="text-luxury-espresso capitalize">
                      {folio.garment_specs.color}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-luxury-cocoa block">
                      Mood
                    </span>
                    <strong className="text-luxury-espresso">
                      {folio.garment_specs.mood}
                    </strong>
                  </div>
                </div>
                {folio.garment_specs.drape_note && (
                  <p className="text-[11px] text-luxury-cocoa/90 italic pt-1 border-t border-atelier-border-subtle">
                    {folio.garment_specs.drape_note}
                  </p>
                )}
              </div>

              {/* Salon Presentation Context */}
              <div className="rounded-2xl border border-atelier-border bg-luxury-ivory p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-luxury-burgundy">
                  <Compass className="h-3.5 w-3.5" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider">
                    Salon Presentation Context
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="text-[10px] text-luxury-cocoa block">
                      Venue
                    </span>
                    <p className="text-luxury-espresso font-medium">
                      {folio.salon_context.venue}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-luxury-cocoa block">
                      Runway Cadence
                    </span>
                    <p className="text-luxury-espresso">
                      {folio.salon_context.cadence}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1 text-[11px] text-luxury-cocoa">
                    <Volume2 className="h-3 w-3 text-luxury-burgundy shrink-0" />
                    <span>{folio.salon_context.music_tempo}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Editorial Styling Details (Jewelry, Footwear, Bag, Beauty) */}
            <div className="lg:col-span-7 space-y-4">
              {/* SECTION 1: HAUTE JOAILLERIE */}
              {(activeTab === "all" || activeTab === "jewelry") && (
                <div className="rounded-3xl border border-atelier-border bg-luxury-card p-4 sm:p-5 shadow-atelier space-y-3.5">
                  <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy">
                        <Gem className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-editorial text-lg font-semibold text-luxury-espresso leading-none">
                          Haute Joaillerie
                        </h3>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">
                          {folio.jewelry.headline}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Atelier Placement Guide Alert */}
                  <div className="rounded-2xl bg-luxury-sidebar/70 border border-atelier-border p-3 text-xs text-luxury-espresso leading-relaxed">
                    <span className="font-semibold text-luxury-burgundy uppercase text-[10px] tracking-wider block mb-0.5">
                      Atelier Placement Guide
                    </span>
                    {folio.jewelry.placement_guide}
                  </div>

                  {/* Curated Jewelry Pieces */}
                  <div className="space-y-2.5">
                    {folio.jewelry.pieces.map((piece, i) => (
                      <div
                        key={i}
                        className="rounded-2xl border border-atelier-border bg-luxury-ivory p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-xs font-semibold text-luxury-espresso">
                            {piece.name}
                          </strong>
                          <span className="rounded-full bg-luxury-card border border-atelier-border px-2 py-0.5 text-[10px] font-medium text-luxury-burgundy shrink-0">
                            {piece.type}
                          </span>
                        </div>
                        <p className="text-[11px] text-luxury-cocoa">
                          <span className="font-medium text-luxury-espresso">
                            Materials:
                          </span>{" "}
                          {piece.materials}
                        </p>
                        <p className="text-[11px] text-luxury-cocoa/90 italic">
                          {piece.notes}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION 2: SOULIERS & LA MAROQUINERIE */}
              {(activeTab === "all" || activeTab === "footwear_bag") && (
                <div className="rounded-3xl border border-atelier-border bg-luxury-card p-4 sm:p-5 shadow-atelier space-y-3.5">
                  <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy">
                        <Crown className="h-4 w-4" />
                      </span>
                      <h3 className="font-editorial text-lg font-semibold text-luxury-espresso leading-none">
                        Souliers &amp; La Maroquinerie
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Footwear Card */}
                    <div className="rounded-2xl border border-atelier-border bg-luxury-ivory p-3.5 space-y-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy block">
                        Footwear Direction
                      </span>
                      <div>
                        <strong className="text-xs text-luxury-espresso block">
                          {folio.footwear.headline}
                        </strong>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">
                          {folio.footwear.heel_height} &bull; {folio.footwear.colorway}
                        </p>
                      </div>
                      <p className="text-[11px] text-luxury-cocoa">
                        <span className="font-medium text-luxury-espresso">
                          Material:
                        </span>{" "}
                        {folio.footwear.material}
                      </p>
                      <p className="text-[11px] text-luxury-cocoa/90 italic pt-1 border-t border-atelier-border-subtle">
                        {folio.footwear.notes}
                      </p>
                    </div>

                    {/* Minaudière / Bag Card */}
                    <div className="rounded-2xl border border-atelier-border bg-luxury-ivory p-3.5 space-y-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy block">
                        Evening Minaudière
                      </span>
                      <div>
                        <strong className="text-xs text-luxury-espresso block">
                          {folio.bag.headline}
                        </strong>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">
                          Silhouette: {folio.bag.silhouette}
                        </p>
                      </div>
                      <p className="text-[11px] text-luxury-cocoa">
                        <span className="font-medium text-luxury-espresso">
                          Hardware:
                        </span>{" "}
                        {folio.bag.hardware}
                      </p>
                      <p className="text-[11px] text-luxury-cocoa/90 italic pt-1 border-t border-atelier-border-subtle">
                        {folio.bag.notes}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 3: RUNWAY DIRECTION & BEAUTY */}
              {(activeTab === "all" || activeTab === "beauty") && (
                <div className="rounded-3xl border border-atelier-border bg-luxury-card p-4 sm:p-5 shadow-atelier space-y-3.5">
                  <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy">
                        <Eye className="h-4 w-4" />
                      </span>
                      <h3 className="font-editorial text-lg font-semibold text-luxury-espresso leading-none">
                        Runway Direction &amp; Beauty
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="rounded-2xl border border-atelier-border bg-luxury-ivory p-3 space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy block">
                        Coiffure &bull; Hair Direction
                      </span>
                      <p className="text-luxury-espresso">
                        {folio.beauty.hair}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <div className="rounded-2xl border border-atelier-border bg-luxury-ivory p-3 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy block">
                          Complexion &amp; Contour
                        </span>
                        <p className="text-luxury-espresso">
                          {folio.beauty.complexion}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-atelier-border bg-luxury-ivory p-3 space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy block">
                          Lèvres &bull; Lip Pigment
                        </span>
                        <p className="text-luxury-espresso">
                          {folio.beauty.lip}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-atelier-border bg-luxury-sidebar/60 p-3 flex items-start gap-2.5">
                      <Sparkles className="h-4 w-4 text-luxury-burgundy shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy block">
                          Catwalk Lighting Spectroscopy
                        </span>
                        <p className="text-[11px] text-luxury-espresso mt-0.5">
                          {folio.beauty.runway_lighting}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-atelier-border shrink-0 no-print">
          <div className="text-xs text-luxury-cocoa hidden sm:flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-600 inline-block" />
            <span>Complete Head-to-Toe Styling Ready for Haute Couture Runway</span>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <AtelierButton variant="outline" size="sm" onClick={onClose}>
              Done
            </AtelierButton>
            <AtelierButton
              variant="primary"
              size="sm"
              onClick={handleExportPdf}
              disabled={isExporting}
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Generating PDF...
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  Download Folio PDF
                </>
              )}
            </AtelierButton>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
