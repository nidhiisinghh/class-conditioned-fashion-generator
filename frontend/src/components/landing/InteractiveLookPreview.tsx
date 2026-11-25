/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Brush,
  PenTool,
  Scissors,
  Sparkles,
} from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import {
  FashionLookId,
  GarmentArtwork,
} from "./FashionArtwork";
import { Tilt3DCard } from "./Tilt3DCard";

const LOOKBOOK_IMAGES: Record<string, string> = {};

interface StylePromptExample {
  id: string;
  chipLabel: string;
  noteText: string;
  occasion: string;
  primaryLook: FashionLookId;
  variations: {
    look: FashionLookId;
    label: string;
    detail: string;
  }[];
}

const PROMPT_EXAMPLES: StylePromptExample[] = [
  {
    id: "salon",
    chipLabel: "Evening Silk Dress",
    noteText:
      "A deep burgundy wrap dress with gentle pleats and an ivory waist ribbon for a late afternoon gallery reception.",
    occasion: "Salon & Cocktail Edit",
    primaryLook: "burgundy-dress",
    variations: [
      { look: "burgundy-dress", label: "Classic Wrap", detail: "Burgundy silk & ribbon" },
      { look: "ivory-set", label: "Warm Ivory Edit", detail: "Soft linen two-piece" },
      { look: "cocoa-trench", label: "Evening Layer", detail: "Paired with cocoa coat" },
    ],
  },
  {
    id: "city",
    chipLabel: "Muted Cocoa Trench",
    noteText:
      "An airy cocoa-toned belted trench coat worn over relaxed warm ivory trousers for crisp morning errands.",
    occasion: "Everyday Tailoring",
    primaryLook: "cocoa-trench",
    variations: [
      { look: "cocoa-trench", label: "Belted Silhouette", detail: "Muted cocoa cotton" },
      { look: "espresso-blazer", label: "Structured Option", detail: "Crisp espresso blazer" },
      { look: "ivory-set", label: "Under Layer", detail: "Clean ivory matching set" },
    ],
  },
  {
    id: "studio",
    chipLabel: "Espresso Blazer",
    noteText:
      "A tailored dark espresso jacket with pearl buttons layered neatly over an ivory silk blouse and flowing skirt.",
    occasion: "Editorial & Gallery Ready",
    primaryLook: "espresso-blazer",
    variations: [
      { look: "espresso-blazer", label: "Hero Jacket", detail: "Dark espresso tailoring" },
      { look: "cocoa-trench", label: "Long Coat Mood", detail: "Softened cocoa shade" },
      { look: "burgundy-dress", label: "Dinner Switch", detail: "Flowy evening burgundy" },
    ],
  },
];

export const InteractiveLookPreview: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();
  const [selectedPromptId, setSelectedPromptId] = useState<string>("salon");
  const [showSketch, setShowSketch] = useState<boolean>(true);
  const [sleevelessMode, setSleevelessMode] = useState<boolean>(false);

  const activeExample =
    PROMPT_EXAMPLES.find((p) => p.id === selectedPromptId) || PROMPT_EXAMPLES[0];

  return (
    <section id="try-it" className="relative py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        {/* Centered Header */}
        <div className="mx-auto max-w-2xl text-center space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-luxury-burgundy/25 bg-luxury-burgundy-soft/40 px-3.5 py-1 text-[10px] uppercase tracking-[0.24em] font-semibold text-luxury-burgundy shadow-hairline">
            <Sparkles className="h-3 w-3" />
            <span>01 / The Silhouette Canvas</span>
          </div>
          <h2 className="font-editorial text-4xl sm:text-5xl font-medium text-luxury-espresso leading-tight">
            Articulate the silhouette.{" "}
            <span className="italic text-luxury-burgundy font-normal">
              Shape every seam.
            </span>
          </h2>
          <p className="text-base sm:text-lg text-luxury-cocoa font-light leading-relaxed">
            Select an atelier brief below to preview how conversational prompts, spot adjustments, and inpainting evolve into coordinated lookbook plates.
          </p>
        </div>

        {/* Interactive Split Studio Panel */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
          {/* Left Side: Designer Note Card & Interactive Quick Toggles */}
          <div className="lg:col-span-5 h-full">
            <Tilt3DCard
              intensity={5}
              className="h-full rounded-3xl border border-atelier-border bg-luxury-card p-6 sm:p-7 shadow-atelier flex flex-col justify-between"
            >
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-luxury-burgundy">
                  1. Choose an example idea
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {PROMPT_EXAMPLES.map((example) => {
                    const active = example.id === activeExample.id;
                    return (
                      <button
                        key={example.id}
                        type="button"
                        onClick={() => setSelectedPromptId(example.id)}
                        className={`rounded-full px-3.5 py-2 text-xs font-medium transition-all border ${
                          active
                            ? "bg-luxury-burgundy text-luxury-card border-luxury-burgundy shadow-hairline"
                            : "bg-luxury-ivory text-luxury-espresso border-atelier-border hover:bg-luxury-sidebar"
                        }`}
                      >
                        {example.chipLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Plain Fashion Note Box */}
              <div className="rounded-2xl border border-luxury-cocoa/30 bg-luxury-sidebar/65 p-4">
                <div className="flex items-center justify-between text-xs text-luxury-burgundy font-medium mb-2">
                  <span>Your outfit note</span>
                  <span>{activeExample.occasion}</span>
                </div>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={activeExample.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25 }}
                    className="font-editorial text-xl sm:text-2xl leading-snug text-luxury-espresso"
                  >
                    &ldquo;{activeExample.noteText}&rdquo;
                  </motion.p>
                </AnimatePresence>
              </div>

              {/* Playful Direct Edits */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-luxury-burgundy">
                  2. Try instant adjustments
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowSketch((v) => !v)}
                    className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left text-xs font-medium transition-all ${
                      showSketch
                        ? "border-luxury-burgundy bg-luxury-burgundy-soft text-luxury-espresso"
                        : "border-atelier-border bg-luxury-ivory text-luxury-cocoa hover:bg-luxury-sidebar"
                    }`}
                  >
                    <PenTool className="h-4 w-4 text-luxury-burgundy shrink-0" />
                    <span>
                      {showSketch ? "Sketch Outline: On" : "Add Sketch Outline"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSleevelessMode((v) => !v)}
                    className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left text-xs font-medium transition-all ${
                      sleevelessMode
                        ? "border-luxury-burgundy bg-luxury-burgundy text-luxury-card"
                        : "border-atelier-border bg-luxury-ivory text-luxury-cocoa hover:bg-luxury-sidebar"
                    }`}
                  >
                    <Scissors className="h-4 w-4 shrink-0" />
                    <span>
                      {sleevelessMode
                        ? "Sleeves Removed (Undo)"
                        : "Test Without Sleeves"}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-7 pt-5 border-t border-atelier-border-subtle flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-luxury-cocoa">
                <Brush className="h-4 w-4 text-luxury-burgundy" />
                <span>Brush &amp; word edits included in your studio</span>
              </div>
              <Link href="/signup" prefetch={false}>
                <AtelierButton variant="primary" size="sm">
                  <span>Try Yours</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </AtelierButton>
              </Link>
            </div>
            </Tilt3DCard>
          </div>

          {/* Right Side: 3D Fanned Look Variations Showcase */}
          <div className="lg:col-span-7 relative rounded-3xl border border-atelier-border bg-gradient-to-br from-luxury-sidebar via-luxury-ivory to-luxury-card p-6 sm:p-8 shadow-atelier flex flex-col justify-center gap-6 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
              <div>
                <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-luxury-espresso">
                  Ready-to-compare look options
                </h3>
                <p className="text-sm text-luxury-cocoa">
                  Hover any card to tilt &amp; inspect the silhouette
                </p>
              </div>
              <span className="rounded-full bg-luxury-card border border-atelier-border px-3 py-1 text-xs font-medium text-luxury-espresso">
                3 Curated Looks
              </span>
            </div>

            {/* 3D Card Trio */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeExample.id}-${sleevelessMode}`}
                initial={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: 16, scale: 0.97 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -12, scale: 0.97 }
                }
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center"
              >
                {activeExample.variations.map((item, idx) => {
                  const isCenter = idx === 0;
                  return (
                    <Tilt3DCard
                      key={`${item.look}-${item.label}`}
                      intensity={11}
                      className={`rounded-2xl border bg-luxury-card p-3 shadow-atelier transition-transform ${
                        isCenter
                          ? "border-luxury-burgundy sm:-translate-y-2 ring-2 ring-luxury-burgundy/25"
                          : "border-atelier-border"
                      }`}
                    >
                      <div className="relative aspect-[3/3.8] w-full overflow-hidden rounded-xl bg-luxury-sidebar p-1 border border-atelier-border-subtle shadow-inner">
                        <div className="relative h-full w-full overflow-hidden rounded-lg bg-luxury-ivory">
                          {LOOKBOOK_IMAGES[item.look] ? (
                            <img
                              src={
                                sleevelessMode && item.look === "burgundy-dress"
                                  ? LOOKBOOK_IMAGES["burgundy-dress-sleeveless"]
                                  : LOOKBOOK_IMAGES[item.look]
                              }
                              alt={item.label}
                              className="h-full w-full object-cover object-top transition-transform duration-500 hover:scale-105"
                            />
                          ) : (
                            <GarmentArtwork
                              look={item.look}
                              variant={sleevelessMode ? "Sleeveless" : "primary"}
                              showSketchOverlay={isCenter && showSketch}
                            />
                          )}
                          {isCenter && showSketch && (
                            <div className="pointer-events-none absolute inset-0 border border-luxury-burgundy/50 m-2 flex items-center justify-center">
                              <span className="bg-luxury-espresso/80 text-white font-mono text-[8px] px-1.5 py-0.5 rounded tracking-widest uppercase">
                                SEAM LINES
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 px-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-editorial text-lg font-semibold text-luxury-espresso leading-tight">
                            {item.label}
                          </p>
                          {isCenter && (
                            <span className="rounded-full bg-luxury-burgundy px-2 py-0.5 text-[10px] font-semibold text-luxury-card">
                              Main
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-luxury-cocoa mt-0.5">
                          {item.detail}
                        </p>
                      </div>
                    </Tilt3DCard>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};

