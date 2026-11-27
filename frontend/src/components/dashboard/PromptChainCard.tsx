"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, Variants } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Grid,
  Layers,
  LayoutTemplate,
  Loader2,
  Scissors,
  Star,
  Trash2,
  Wand2,
} from "lucide-react";
import { SavedPromptChainItem, SavedPromptStep } from "@/types";
import { AtelierImage } from "@/components/ui/AtelierImage";
import { cn, formatDate } from "@/lib/utils";

interface PromptChainCardProps {
  chain: SavedPromptChainItem;
  onCopyChain: (chain: SavedPromptChainItem) => void;
  onOpenInStudio: (chain: SavedPromptChainItem, genId?: string) => void;
  onOpenInTailor: (chain: SavedPromptChainItem, genId: string, conceptId: string) => void;
  onUnsaveChain: (rootGenId: string) => void;
  onUnstarStep: (rootGenId: string, conceptImageId?: string) => void;
  isRemoving: boolean;
  isCopied: boolean;
}

export const PromptChainCard: React.FC<PromptChainCardProps> = ({
  chain,
  onCopyChain,
  onOpenInStudio,
  onOpenInTailor,
  onUnsaveChain,
  onUnstarStep,
  isRemoving,
  isCopied,
}) => {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [viewMode, setViewMode] = useState<"slider" | "grid">("slider");

  const totalSteps = chain.steps.length;
  // Ensure safe index
  const safeIndex = Math.min(Math.max(0, activeStepIndex), Math.max(0, totalSteps - 1));
  const currentStep: SavedPromptStep | undefined = chain.steps[safeIndex];

  const handlePrev = () => {
    if (safeIndex > 0) {
      setSlideDirection(-1);
      setActiveStepIndex(safeIndex - 1);
    }
  };

  const handleNext = () => {
    if (safeIndex < totalSteps - 1) {
      setSlideDirection(1);
      setActiveStepIndex(safeIndex + 1);
    }
  };

  const handleSelectStep = (idx: number) => {
    setSlideDirection(idx > safeIndex ? 1 : -1);
    setActiveStepIndex(idx);
  };

  const getOpBadge = (step: SavedPromptStep) => {
    if (step.step_number === 1) return "Initial Silhouette";
    const op = (step.operation_type || "").toLowerCase();
    if (op === "inpaint") return "Couture Alteration";
    if (op === "variation") return "Style Variation";
    return "Regeneration";
  };

  const slideVariants: Variants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 50 : -50,
      opacity: 0,
      scale: 0.98,
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
      transition: { duration: 0.25, ease: "easeOut" },
    },
    exit: (direction: number) => ({
      x: direction > 0 ? -50 : 50,
      opacity: 0,
      scale: 0.98,
      transition: { duration: 0.2, ease: "easeIn" },
    }),
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="rounded-3xl border border-atelier-border bg-luxury-card/90 shadow-sm overflow-hidden hover:border-luxury-burgundy/40 transition-all"
    >
      {/* Prompt Card Header */}
      <div className="p-5 sm:p-6 border-b border-atelier-border-subtle bg-luxury-ivory/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-luxury-burgundy text-white">
              {chain.category}
            </span>
            {chain.fabric && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-luxury-card border border-atelier-border text-luxury-cocoa">
                {chain.fabric}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-luxury-burgundy font-semibold bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-400/40">
              <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
              <span>
                {chain.steps.length} of {chain.total_chain_steps} steps kept
              </span>
            </span>
            <span className="text-[11px] text-luxury-cocoa/75">
              · Saved {formatDate(chain.created_at)}
            </span>
          </div>

          <h2
            className="font-editorial text-lg sm:text-xl font-semibold text-luxury-espresso line-clamp-2"
            title={chain.title}
          >
            &ldquo;{chain.title}&rdquo;
          </h2>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {/* View Mode Toggle */}
          <div className="flex items-center rounded-xl border border-atelier-border bg-luxury-card p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("slider")}
              className={cn(
                "p-1.5 rounded-lg text-xs transition-colors",
                viewMode === "slider"
                  ? "bg-luxury-burgundy text-white shadow-2xs"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              )}
              title="Slider View (navigate with arrows)"
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "p-1.5 rounded-lg text-xs transition-colors",
                viewMode === "grid"
                  ? "bg-luxury-burgundy text-white shadow-2xs"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              )}
              title="Grid View (all side by side)"
            >
              <Grid className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onCopyChain(chain)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-atelier-border bg-luxury-card text-xs font-medium text-luxury-cocoa hover:text-luxury-espresso hover:border-luxury-burgundy transition-colors"
            title="Copy kept prompt chain text"
          >
            {isCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700 font-semibold">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Chain</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenInStudio(chain)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-luxury-burgundy text-white text-xs font-medium hover:bg-luxury-burgundy/90 transition-colors shadow-2xs"
            title="Open this prompt chain in Studio"
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Resume Chain</span>
            <ArrowRight className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => onUnsaveChain(chain.root_generation_id)}
            disabled={isRemoving}
            className="p-2 rounded-xl border border-atelier-border bg-luxury-card text-luxury-cocoa hover:text-red-600 hover:border-red-300 transition-colors"
            title="Remove entire prompt from Best Results"
          >
            {isRemoving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Chain Body */}
      <div className="p-5 sm:p-6 bg-luxury-card/30 space-y-4">
        {/* Navigation Toolbar */}
        <div className="flex items-center justify-between gap-3">
          <p className="text-[10px] uppercase tracking-[0.16em] font-semibold text-luxury-cocoa flex items-center gap-2">
            <span>Curated Modifications &amp; Kept Steps</span>
            <span className="font-mono text-luxury-espresso">
              ({totalSteps} {totalSteps === 1 ? "step" : "steps"})
            </span>
          </p>

          {/* Slider Arrow Controls */}
          {viewMode === "slider" && totalSteps > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-luxury-cocoa mr-1">
                Step <strong className="text-luxury-espresso">{safeIndex + 1}</strong> of{" "}
                {totalSteps}
              </span>
              <button
                type="button"
                onClick={handlePrev}
                disabled={safeIndex === 0}
                className={cn(
                  "p-1.5 rounded-xl border border-atelier-border transition-all flex items-center justify-center",
                  safeIndex === 0
                    ? "opacity-35 cursor-not-allowed bg-luxury-card text-luxury-cocoa"
                    : "bg-luxury-card text-luxury-espresso hover:border-luxury-burgundy hover:bg-luxury-burgundy-soft shadow-2xs"
                )}
                title="Previous regeneration image (Left arrow)"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={safeIndex >= totalSteps - 1}
                className={cn(
                  "p-1.5 rounded-xl border border-atelier-border transition-all flex items-center justify-center",
                  safeIndex >= totalSteps - 1
                    ? "opacity-35 cursor-not-allowed bg-luxury-card text-luxury-cocoa"
                    : "bg-luxury-card text-luxury-espresso hover:border-luxury-burgundy hover:bg-luxury-burgundy-soft shadow-2xs"
                )}
                title="Next regeneration image (Right arrow)"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* 1. SLIDER VIEW (Smooth Slide on Arrow Click) */}
        {viewMode === "slider" && currentStep && (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-2xl border border-atelier-border/80 bg-luxury-card p-4 sm:p-6 shadow-xs">
              {/* Floating Side Arrow Overlays for quick click */}
              {totalSteps > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={safeIndex === 0}
                    className={cn(
                      "absolute left-3 top-1/2 -translate-y-1/2 z-10 p-2.5 rounded-full backdrop-blur-md border border-atelier-border/80 transition-all",
                      safeIndex === 0
                        ? "opacity-0 pointer-events-none"
                        : "bg-luxury-card/90 text-luxury-espresso hover:bg-luxury-burgundy hover:text-white shadow-md hover:scale-105"
                    )}
                    title="Previous revision (Click to slide left)"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={safeIndex >= totalSteps - 1}
                    className={cn(
                      "absolute right-3 top-1/2 -translate-y-1/2 z-10 p-2.5 rounded-full backdrop-blur-md border border-atelier-border/80 transition-all",
                      safeIndex >= totalSteps - 1
                        ? "opacity-0 pointer-events-none"
                        : "bg-luxury-card/90 text-luxury-espresso hover:bg-luxury-burgundy hover:text-white shadow-md hover:scale-105"
                    )}
                    title="Next revision (Click to slide right)"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              {/* Slide Content */}
              <AnimatePresence custom={slideDirection} mode="wait">
                <motion.div
                  key={currentStep.generation_id}
                  custom={slideDirection}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
                >
                  {/* Left Column: Image on Stage */}
                  <div className="md:col-span-5 flex justify-center">
                    <div className="relative w-full max-w-[320px] aspect-[3/4] rounded-2xl overflow-hidden bg-luxury-ivory/60 border border-atelier-border shadow-md group">
                      {currentStep.images[0] ? (
                        <AtelierImage
                          src={currentStep.images[0].url}
                          alt={currentStep.prompt}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-103"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-luxury-cocoa text-xs">
                          No concept image
                        </div>
                      )}

                      {/* Top Right Star Toggle Badge */}
                      {currentStep.images[0] && (
                        <button
                          type="button"
                          onClick={() =>
                            onUnstarStep(
                              chain.root_generation_id,
                              currentStep.images[0].concept_image_id
                            )
                          }
                          className="absolute top-3 right-3 p-2 rounded-xl backdrop-blur-md bg-luxury-card/90 border border-amber-400/60 text-amber-500 hover:text-red-500 hover:border-red-300 transition-all shadow-sm"
                          title="Unstar this change from prompt (keep other good ones)"
                        >
                          <Star className="h-4 w-4 fill-amber-400 text-amber-500 hover:fill-none hover:text-red-500" />
                        </button>
                      )}

                      {/* Hover Overlay Actions */}
                      {currentStep.images[0] && (
                        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/70 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between gap-2">
                          <a
                            href={currentStep.images[0].url}
                            download={`weave-${chain.category}-step-${currentStep.step_number}.png`}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-luxury-card text-xs font-medium text-luxury-espresso hover:text-luxury-burgundy transition-colors shadow-sm"
                            title="Download high-res image"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download</span>
                          </a>

                          <button
                            type="button"
                            onClick={() =>
                              onOpenInTailor(
                                chain,
                                currentStep.generation_id,
                                currentStep.images[0].concept_image_id
                              )
                            }
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-luxury-burgundy text-xs font-medium text-white hover:bg-luxury-burgundy/90 transition-colors shadow-sm"
                            title="Alter this exact step on Tailor's Bench"
                          >
                            <Scissors className="h-3.5 w-3.5" />
                            <span>Tailor Look</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Step Details & Direction */}
                  <div className="md:col-span-7 space-y-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-luxury-ivory border border-atelier-border text-luxury-espresso">
                        Step {String(currentStep.step_number).padStart(2, "0")} of{" "}
                        {chain.total_chain_steps}
                      </span>
                      <span className="text-xs uppercase tracking-wider font-semibold text-luxury-burgundy px-2.5 py-1 rounded-lg bg-luxury-burgundy-soft">
                        {getOpBadge(currentStep)}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] uppercase tracking-wider text-luxury-cocoa font-semibold">
                        Prompt Instruction / Revision Tweak
                      </p>
                      <blockquote className="text-base sm:text-lg font-editorial italic text-luxury-espresso leading-snug border-l-2 border-luxury-burgundy/40 pl-3">
                        &ldquo;{currentStep.prompt}&rdquo;
                      </blockquote>
                    </div>

                    <div className="pt-2 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenInStudio(chain, currentStep.generation_id)}
                        className="inline-flex items-center gap-1.5 text-xs text-luxury-burgundy hover:text-luxury-espresso font-semibold transition-colors"
                      >
                        <span>Open this step in Weave Studio</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Step Progression Timeline / Mini Thumbnail Strip */}
            {totalSteps > 1 && (
              <div className="pt-1">
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none">
                  {chain.steps.map((step, idx) => {
                    const isSelected = idx === safeIndex;
                    const thumb = step.images[0]?.url;

                    return (
                      <button
                        key={step.generation_id}
                        type="button"
                        onClick={() => handleSelectStep(idx)}
                        className={cn(
                          "flex items-center gap-2 rounded-xl p-1.5 pr-3 transition-all shrink-0 border text-left",
                          isSelected
                            ? "bg-luxury-burgundy text-white border-luxury-burgundy shadow-hairline scale-102"
                            : "bg-luxury-card border-atelier-border text-luxury-cocoa hover:text-luxury-espresso hover:border-luxury-burgundy/40"
                        )}
                        title={`Slide to Step ${step.step_number}: ${step.prompt}`}
                      >
                        {thumb ? (
                          <div className="h-8 w-8 rounded-lg overflow-hidden bg-luxury-ivory/50 shrink-0 border border-white/20">
                            <img
                              src={thumb}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="h-8 w-8 rounded-lg bg-luxury-ivory flex items-center justify-center font-mono text-[10px] shrink-0">
                            {step.step_number}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p
                            className={cn(
                              "text-[10px] font-mono leading-none font-semibold",
                              isSelected ? "text-white" : "text-luxury-espresso"
                            )}
                          >
                            Step {String(step.step_number).padStart(2, "0")}
                          </p>
                          <p
                            className={cn(
                              "text-[10px] truncate max-w-[120px] mt-0.5",
                              isSelected ? "text-white/80" : "text-luxury-cocoa"
                            )}
                          >
                            {step.prompt}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. GRID VIEW (All side-by-side) */}
        {viewMode === "grid" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {chain.steps.map((step) => {
              const primaryImg = step.images[0];
              const opBadge = getOpBadge(step);

              return (
                <div
                  key={step.generation_id}
                  className="relative flex flex-col rounded-2xl border border-atelier-border/80 bg-luxury-card p-3.5 shadow-2xs hover:border-luxury-burgundy/50 transition-all group"
                >
                  {/* Step Header with Unstar toggle */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-luxury-ivory border border-atelier-border text-luxury-espresso">
                      Step {String(step.step_number).padStart(2, "0")}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] uppercase tracking-wider font-semibold text-luxury-burgundy">
                        {opBadge}
                      </span>
                      {primaryImg && (
                        <button
                          type="button"
                          onClick={() =>
                            onUnstarStep(
                              chain.root_generation_id,
                              primaryImg.concept_image_id
                            )
                          }
                          className="p-1 rounded-md hover:bg-luxury-ivory text-amber-500 hover:text-red-500 transition-colors"
                          title="Unstar this change from prompt"
                        >
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500 hover:fill-none hover:text-red-500" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Step Image Thumbnail */}
                  <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-luxury-ivory/50 border border-atelier-border-subtle mb-2.5">
                    {primaryImg ? (
                      <AtelierImage
                        src={primaryImg.url}
                        alt={step.prompt}
                        className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-luxury-cocoa text-xs">
                        No image
                      </div>
                    )}

                    {primaryImg && (
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                        <a
                          href={primaryImg.url}
                          download={`weave-${chain.category}-step-${step.step_number}.png`}
                          className="p-2 rounded-xl bg-luxury-card text-luxury-espresso hover:text-luxury-burgundy transition-colors shadow-sm"
                          title="Download image"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenInTailor(
                              chain,
                              step.generation_id,
                              primaryImg.concept_image_id
                            )
                          }
                          className="p-2 rounded-xl bg-luxury-burgundy text-white hover:bg-luxury-burgundy/90 transition-colors shadow-sm"
                          title="Alter this exact step on Tailor's Bench"
                        >
                          <Scissors className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Prompt text */}
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-xs text-luxury-espresso font-medium line-clamp-3 leading-snug"
                      title={step.prompt}
                    >
                      {step.prompt}
                    </p>
                  </div>

                  {/* Jump to this step */}
                  <button
                    type="button"
                    onClick={() => onOpenInStudio(chain, step.generation_id)}
                    className="mt-2 text-[10px] text-luxury-cocoa hover:text-luxury-burgundy font-medium flex items-center gap-1 transition-colors"
                  >
                    <span>Inspect in Studio</span>
                    <ArrowRight className="h-2.5 w-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
};
