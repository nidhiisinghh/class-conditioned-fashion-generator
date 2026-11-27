"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ImagePlus,
  Layers,
  PenTool,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { InlineSketchCanvas } from "./InlineSketchCanvas";
import { SUPPORTED_CATEGORIES, SUPPORTED_FABRICS } from "@/types";
import { cn } from "@/lib/utils";

interface BriefComposerProps {
  onSubmit: (payload: {
    briefText: string;
    batchSize: number;
    sketchFile: File | null;
    referenceFile: File | null;
    preserveExistingSketch?: boolean;
    preserveExistingReference?: boolean;
  }) => Promise<void>;
  isGenerating: boolean;
  initialBriefText?: string;
  initialSketchUrl?: string | null;
  initialReferenceUrl?: string | null;
  prefillVersion?: number;
}

const STARTER_PROMPTS = [
  {
    label: "Burgundy Silk Dress",
    text: "Flowing deep burgundy silk wrap dress with delicate pleats for an evening gallery celebration",
  },
  {
    label: "Cocoa Linen Coat",
    text: "Relaxed muted cocoa linen trench coat with a belted waist for crisp city mornings",
  },
  {
    label: "Obsidian Tailored Suit",
    text: "Sharp tailored obsidian double-breasted pantsuit with peak lapels and wide-leg trousers",
  },
  {
    label: "Emerald Velvet Gown",
    text: "Sculptural emerald green velvet evening gown with an asymmetrical off-shoulder neckline",
  },
  {
    label: "Ivory Organza Blouse",
    text: "Minimalist warm ivory sheer silk organza blouse with exaggerated cuffs and clean high collar",
  },
  {
    label: "Midnight Navy Blazer",
    text: "Structured midnight navy wool blazer with gold sculptural buttons and cinched waistline",
  },
  {
    label: "Terracotta Satin Slip",
    text: "Fluid terracotta satin bias-cut slip dress with a delicate cowl neckline",
  },
  {
    label: "Test Smart Question",
    text: "Something breezy in warm ivory silk for a summer evening rooftop",
  },
];

export const BriefComposer: React.FC<BriefComposerProps> = ({
  onSubmit,
  isGenerating,
  initialBriefText = "",
  initialSketchUrl = null,
  initialReferenceUrl = null,
  prefillVersion = 0,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sketchFileInputRef = useRef<HTMLInputElement>(null);
  const [briefText, setBriefText] = useState(initialBriefText);
  const [batchSize, setBatchSize] = useState(2);
  const [sketchOpen, setSketchOpen] = useState(false);
  const [showHelpers, setShowHelpers] = useState(false);

  const [sketchFile, setSketchFile] = useState<File | null>(null);
  const [sketchPreview, setSketchPreview] = useState<string | null>(initialSketchUrl);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string | null>(initialReferenceUrl);

  useEffect(() => {
    if (prefillVersion === 0) return;
    setBriefText(initialBriefText);
    setSketchFile(null);
    setReferenceFile(null);
    setSketchPreview(initialSketchUrl || null);
    setReferencePreview(initialReferenceUrl || null);
  }, [prefillVersion, initialBriefText, initialSketchUrl, initialReferenceUrl]);

  const handleAttachSketch = (file: File | null, previewUrl: string | null) => {
    setSketchFile(file);
    setSketchPreview(previewUrl);
  };

  const handleSketchFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSketchFile(file);
    const reader = new FileReader();
    reader.onload = () => setSketchPreview(String(reader.result || ""));
    reader.readAsDataURL(file);
    if (sketchFileInputRef.current) sketchFileInputRef.current.value = "";
  };

  const handleRefChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReferenceFile(file);
    const reader = new FileReader();
    reader.onload = () => setReferencePreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const appendKeyword = (word: string) => {
    const clean = word.toLowerCase();
    setBriefText((prev) =>
      prev.trim() ? `${prev.trim()} ${clean}` : `${word} silhouette`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefText.trim() || isGenerating) return;
    await onSubmit({
      briefText: briefText.trim(),
      batchSize,
      sketchFile,
      referenceFile,
      preserveExistingSketch:
        !sketchFile && Boolean(initialSketchUrl && sketchPreview === initialSketchUrl),
      preserveExistingReference:
        !referenceFile &&
        Boolean(initialReferenceUrl && referencePreview === initialReferenceUrl),
    });
  };

  return (
    <div className="relative rounded-3xl border border-[#D4AF37]/35 dark:border-[#D4AF37]/25 bg-[#FAF6EE] dark:bg-[#282020] p-6 sm:p-7 shadow-[0_20px_50px_-15px_rgba(59,48,48,0.2),0_0_35px_rgba(212,175,55,0.06)] ring-1 ring-[#D4AF37]/20 space-y-5">
      {/* Ambient Champagne / Burgundy Glow behind the card */}
      <div className="absolute -inset-2 bg-gradient-to-tr from-[#D4AF37]/15 via-luxury-burgundy/10 to-transparent blur-2xl -z-10 rounded-[32px] pointer-events-none" />

      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-luxury-burgundy/15 dark:bg-[#382323] text-luxury-burgundy dark:text-[#E8D197] border border-[#D4AF37]/25">
            <Wand2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-luxury-espresso leading-none tracking-tight">
              Describe Your Look
            </h2>
            <p className="text-xs text-luxury-cocoa/90 dark:text-[#C5B3A5] mt-1.5 font-medium">
              Type an outfit note, draw a quick outline, or attach an inspiration photo
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowHelpers((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/20 dark:border-white/10 bg-[#231A1A] dark:bg-[#140E0E] text-[#FFF0D1] hover:text-white hover:border-[#D4AF37]/50 px-3.5 py-1.5 text-xs font-medium shadow-xs transition-all cursor-pointer"
        >
          <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
          <span>{showHelpers ? "Hide Ideas" : "Garment & Fabric Guide"}</span>
        </button>
      </div>

      {/* Collapsible Wardrobe Vocabulary Helper */}
      <AnimatePresence>
        {showHelpers && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl border border-[#D4AF37]/25 dark:border-[#D4AF37]/20 bg-[#F4EDE2] dark:bg-[#161010] p-4 space-y-3 shadow-inner">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-luxury-burgundy dark:text-[#E8D197] mb-1.5">
                  Supported Garment Shapes (Click to add)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUPPORTED_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => appendKeyword(cat)}
                      className="rounded-full border border-atelier-border dark:border-[#D4AF37]/20 bg-white/70 dark:bg-[#251D1D] px-2.5 py-1 text-xs font-medium text-luxury-espresso hover:bg-luxury-sidebar dark:hover:bg-[#342626] transition-colors cursor-pointer"
                    >
                      + {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-luxury-burgundy dark:text-[#E8D197] mb-1.5">
                  Fabrics &amp; Textures
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUPPORTED_FABRICS.map((fab) => (
                    <button
                      key={fab}
                      type="button"
                      onClick={() => appendKeyword(fab)}
                      className="rounded-full border border-atelier-border dark:border-[#D4AF37]/20 bg-white/70 dark:bg-[#251D1D] px-2.5 py-1 text-xs text-luxury-cocoa dark:text-[#C5B3A5] hover:text-luxury-espresso hover:bg-luxury-sidebar dark:hover:bg-[#342626] transition-colors cursor-pointer"
                    >
                      + {fab}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Prompt Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Layer 2: Description Input Recessed Box */}
        <div className="relative group/input">
          <div className="relative rounded-2xl border border-[#D4AF37]/35 dark:border-[#D4AF37]/30 bg-[#F4EDE2] dark:bg-[#120D0D] p-3.5 sm:p-4 shadow-[inset_0_2px_4px_rgba(0,0,0,0.06)] dark:shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)] focus-within:border-[#D4AF37] focus-within:ring-2 focus-within:ring-[#D4AF37]/30 transition-all">
            <textarea
              rows={3}
              value={briefText}
              onChange={(e) => setBriefText(e.target.value)}
              placeholder="e.g. Flowing burgundy silk wrap dress with gentle pleats and a warm ivory waist ribbon..."
              className="w-full bg-transparent text-sm sm:text-base text-luxury-espresso placeholder:text-[#8E7E7E] dark:placeholder:text-[#9A8888] focus:outline-none resize-none leading-relaxed"
            />
          </div>
        </div>

        {/* Layer 2: Starter Suggestions Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-luxury-burgundy dark:text-[#E8D197] flex items-center gap-1.5 shrink-0">
            <span className="text-[#D4AF37] text-xs">✦</span>
            <span>Starters:</span>
          </span>
          {STARTER_PROMPTS.map((starter) => (
            <button
              key={starter.label}
              type="button"
              onClick={() => setBriefText(starter.text)}
              className="rounded-full border border-[#D4AF37]/25 dark:border-[#D4AF37]/20 bg-luxury-burgundy-soft/70 dark:bg-[#382323]/80 hover:bg-luxury-burgundy/25 dark:hover:bg-[#482D2D] hover:border-[#D4AF37]/60 hover:shadow-[0_0_12px_rgba(212,175,55,0.2)] px-3.5 py-1 text-xs font-medium text-luxury-espresso transition-all duration-200 cursor-pointer"
            >
              {starter.label}
            </button>
          ))}
        </div>

        {/* Attached Visual Inputs Preview Strip */}
        {(sketchPreview || referencePreview) && (
          <div className="flex flex-wrap gap-3">
            {sketchPreview && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-luxury-cocoa/35 bg-luxury-sidebar/65 p-2 pr-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sketchPreview}
                  alt="Attached silhouette sketch"
                  className="h-11 w-11 rounded-xl object-cover border border-atelier-border bg-[#FFFAF0]"
                />
                <div className="text-xs">
                  <p className="font-semibold text-luxury-espresso">
                    Outline Sketch (ControlNet)
                  </p>
                  <p className="text-[11px] text-luxury-cocoa">
                    Locks garment silhouette &amp; lines
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAttachSketch(null, null)}
                  className="rounded-full p-1 text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-card cursor-pointer"
                  aria-label="Remove sketch"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {referencePreview && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-luxury-burgundy/35 bg-luxury-burgundy-soft p-2 pr-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={referencePreview}
                  alt="Attached inspiration photo"
                  className="h-11 w-11 rounded-xl object-cover border border-atelier-border"
                />
                <div className="text-xs">
                  <p className="font-semibold text-luxury-espresso">
                    Inspiration Photo (IP-Adapter)
                  </p>
                  <p className="text-[11px] text-luxury-cocoa">
                    Guides color palette &amp; fabric texture
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReferenceFile(null);
                    setReferencePreview(null);
                  }}
                  className="rounded-full p-1 text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-card cursor-pointer"
                  aria-label="Remove photo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Inline Sketch Pad */}
        <AnimatePresence>
          {sketchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <InlineSketchCanvas
                onAttachSketch={handleAttachSketch}
                attachedPreview={sketchPreview}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Delicate Separator */}
        <div className="h-px bg-gradient-to-r from-transparent via-[#D4AF37]/35 dark:via-[#D4AF37]/25 to-transparent my-4" />

        {/* Action Footer Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Draw Outline */}
            <button
              type="button"
              onClick={() => setSketchOpen((v) => !v)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-all duration-200 cursor-pointer",
                sketchOpen || sketchPreview
                  ? "border-luxury-burgundy bg-luxury-burgundy text-white shadow-xs"
                  : "border-atelier-border dark:border-[#D4AF37]/20 bg-white/70 dark:bg-[#1A1212]/80 text-luxury-espresso hover:border-[#D4AF37]/60 hover:bg-white dark:hover:bg-[#241A1A] hover:shadow-xs"
              )}
            >
              <PenTool className="h-3.5 w-3.5 text-luxury-burgundy dark:text-[#D4AF37]" />
              <span>{sketchOpen ? "Close Sketch Pad" : "Draw Outline"}</span>
            </button>

            {/* Upload Sketch */}
            <input
              ref={sketchFileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleSketchFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => sketchFileInputRef.current?.click()}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-all duration-200 cursor-pointer",
                sketchPreview
                  ? "border-luxury-burgundy bg-luxury-burgundy text-white shadow-xs"
                  : "border-atelier-border dark:border-[#D4AF37]/20 bg-white/70 dark:bg-[#1A1212]/80 text-luxury-espresso hover:border-[#D4AF37]/60 hover:bg-white dark:hover:bg-[#241A1A] hover:shadow-xs"
              )}
              title="Upload pencil sketch or line art to lock silhouette via ControlNet"
            >
              <Upload className="h-3.5 w-3.5 text-luxury-burgundy dark:text-[#D4AF37]" />
              <span>Upload Sketch</span>
            </button>

            {/* Inspiration Photo */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleRefChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-all duration-200 cursor-pointer",
                referencePreview
                  ? "border-luxury-burgundy bg-luxury-burgundy text-white shadow-xs"
                  : "border-atelier-border dark:border-[#D4AF37]/20 bg-white/70 dark:bg-[#1A1212]/80 text-luxury-espresso hover:border-[#D4AF37]/60 hover:bg-white dark:hover:bg-[#241A1A] hover:shadow-xs"
              )}
              title="Upload reference photo for color and fabric texture conditioning"
            >
              <ImagePlus className="h-3.5 w-3.5 text-luxury-burgundy dark:text-[#D4AF37]" />
              <span>Inspiration Photo</span>
            </button>

            {/* Looks Segmented Control */}
            <div className="inline-flex items-center gap-1 rounded-full border border-atelier-border dark:border-[#D4AF37]/20 bg-[#EBE0CF] dark:bg-[#161010] p-1 text-xs shadow-inner">
              <span className="text-luxury-cocoa/90 dark:text-[#C5B3A5] text-[11px] font-semibold pl-2 pr-1 select-none">
                Looks:
              </span>
              {[2, 4, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setBatchSize(n)}
                  className={cn(
                    "h-6 w-6 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer select-none",
                    batchSize === n
                      ? "bg-[#D4AF37] text-[#1E1414] shadow-xs font-bold"
                      : "text-luxury-cocoa hover:text-luxury-espresso"
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Create Looks Hero CTA */}
          <motion.button
            type="submit"
            whileHover={{ scale: !briefText.trim() || isGenerating ? 1 : 1.02, y: -1 }}
            whileTap={{ scale: !briefText.trim() || isGenerating ? 1 : 0.98 }}
            disabled={!briefText.trim() || isGenerating}
            className={cn(
              "inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-2.5 text-xs sm:text-sm font-semibold tracking-wide transition-all duration-300 select-none cursor-pointer",
              !briefText.trim() || isGenerating
                ? "opacity-50 cursor-not-allowed bg-[#D4AF37]/50 text-[#241818]"
                : "bg-gradient-to-r from-[#D4AF37] via-[#F6E8B9] to-[#D4AF37] hover:from-[#E0B83A] hover:via-[#FFF0CA] hover:to-[#E0B83A] text-[#1E1414] shadow-[0_0_24px_rgba(212,175,55,0.45)] hover:shadow-[0_0_32px_rgba(212,175,55,0.7)]"
            )}
          >
            {isGenerating ? (
              <>
                <span className="h-4 w-4 border-2 border-[#1E1414] border-t-transparent rounded-full animate-spin" />
                <span>Designing...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[#1E1414]" />
                <span>Create Looks</span>
              </>
            )}
          </motion.button>
        </div>
      </form>
    </div>
  );
};

