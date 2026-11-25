/* eslint-disable @next/next/no-img-element */
"use client";

import React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  FileText,
  Layers,
  MessageCircleHeart,
  Paintbrush,
  Pin,
  Sparkles,
} from "lucide-react";
import { AtelierBadge } from "@/components/ui/AtelierBadge";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { GarmentArtwork, PaletteFourSwatch } from "./FashionArtwork";
import { Tilt3DCard } from "./Tilt3DCard";

const RIBBON_TOP = [
  "Fluid Silk Organza Gowns",
  "Double-Faced Wool Tailoring",
  "Warm Alabaster Linen",
  "Sculptural Espresso Outerwear",
  "Evening Salon Capsule",
  "Raw Silk Crepe de Chine",
];

const RIBBON_BOTTOM = [
  "Conversational Inpainting",
  "Technical CAD Seam Overlays",
  "Precision Brush Spot-Refinements",
  "Couture Lookbook Curation",
  "Printable Patternmaker Briefs",
  "ResNet-50 Silhouette Verification",
];

export const KineticFashionRibbon: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="relative overflow-hidden border-y border-atelier-border bg-luxury-sidebar py-4 select-none">
      <div className="space-y-2">
        <div className="flex overflow-hidden">
          <motion.div
            animate={shouldReduceMotion ? undefined : { x: ["0%", "-50%"] }}
            transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
            className="flex shrink-0 items-center gap-6 pr-6 whitespace-nowrap"
          >
            {[...RIBBON_TOP, ...RIBBON_TOP].map((label, i) => (
              <span
                key={`top-${i}`}
                className="inline-flex items-center gap-4 font-editorial text-xl sm:text-2xl text-luxury-espresso"
              >
                <span>{label}</span>
                <span className="h-2 w-2 rounded-full bg-luxury-burgundy" />
              </span>
            ))}
          </motion.div>
        </div>

        <div className="flex overflow-hidden">
          <motion.div
            animate={shouldReduceMotion ? undefined : { x: ["-50%", "0%"] }}
            transition={{ duration: 32, repeat: Infinity, ease: "linear" }}
            className="flex shrink-0 items-center gap-6 pr-6 whitespace-nowrap"
          >
            {[...RIBBON_BOTTOM, ...RIBBON_BOTTOM].map((label, i) => (
              <span
                key={`bottom-${i}`}
                className="inline-flex items-center gap-4 text-xs sm:text-sm uppercase tracking-[0.2em] font-medium text-luxury-cocoa"
              >
                <span>{label}</span>
                <span className="h-1.5 w-1.5 rounded-full bg-luxury-cocoa/60" />
              </span>
            ))}
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export const BotanicalMoodboardSection: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  const steps = [
    {
      num: "I",
      title: "Articulate the Silhouette Brief",
      description:
        "Compose your garment idea in natural conversational prose, attach visual references, or draw a gesture doodle. Weave automatically structures fabric, category, and drape parameters.",
      tag: "Brief Composition",
      bg: "bg-luxury-card border-atelier-border",
      icon: MessageCircleHeart,
      iconBg: "bg-luxury-sidebar text-luxury-burgundy",
    },
    {
      num: "II",
      title: "Conversational Inpainting & Seam Refinement",
      description:
        "Tweak collar lapels, shorten sleeves to cap cuts, cinched waists, and hem lengths with spot-level precision. Inpainting modifies targeted sub-elements while locking the approved silhouette.",
      tag: "Localized Precision",
      bg: "bg-luxury-card border-atelier-border",
      icon: Paintbrush,
      iconBg: "bg-luxury-burgundy-soft text-luxury-burgundy",
    },
    {
      num: "III",
      title: "Curate Haute Couture Lookbooks",
      description:
        "Assemble cohesive collections on physical-style moodboards alongside Pantone palette swatches and export technical production briefs ready for master tailors.",
      tag: "Atelier Lineage",
      bg: "bg-luxury-card border-atelier-border",
      icon: Layers,
      iconBg: "bg-luxury-espresso text-luxury-card",
    },
  ];

  return (
    <>
      {/* Section: 3 Disciplined Atelier Steps */}
      <section id="how-it-works" className="py-20 sm:py-28 bg-luxury-sidebar/55 border-y border-atelier-border-subtle">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-luxury-burgundy/25 bg-luxury-burgundy-soft/40 px-3.5 py-1 text-[10px] uppercase tracking-[0.24em] font-semibold text-luxury-burgundy shadow-hairline">
              <Sparkles className="h-3 w-3" />
              <span>02 / The Atelier Process</span>
            </div>
            <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-medium text-luxury-espresso leading-tight">
              Three disciplined movements from{" "}
              <span className="italic text-luxury-burgundy font-normal">
                concept to lookbook.
              </span>
            </h2>
            <p className="text-base sm:text-lg text-luxury-cocoa font-light leading-relaxed">
              Every interaction mirrors the tactile workflow of a physical couture house — deliberate, visual, and architecturally precise.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.num}
                  initial={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 24 }
                  }
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: 0.5,
                    delay: index * 0.1,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <Tilt3DCard
                    intensity={8}
                    className={`h-full rounded-3xl border p-6 sm:p-7 shadow-hairline hover:shadow-atelier transition-shadow ${step.bg}`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-hairline ${step.iconBg}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-editorial text-3xl font-semibold text-luxury-espresso/30">
                        {step.num}
                      </span>
                    </div>

                    <div className="mt-6 space-y-2.5">
                      <span className="inline-block rounded-full bg-luxury-ivory px-2.5 py-0.5 text-[11px] font-medium text-luxury-cocoa border border-atelier-border-subtle">
                        {step.tag}
                      </span>
                      <h3 className="font-editorial text-2xl font-semibold text-luxury-espresso leading-snug">
                        {step.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-luxury-cocoa">
                        {step.description}
                      </p>
                    </div>
                  </Tilt3DCard>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section: 3D Tactile Moodboard & Printable Brief Showcase */}
      <section id="moodboards" className="relative py-20 sm:py-28 overflow-hidden">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Left Interactive 3D Corkboard / Moodboard Preview */}
            <div className="lg:col-span-7 relative">
              <div className="relative rounded-[28px] border border-luxury-cocoa/25 bg-gradient-to-br from-luxury-ivory via-luxury-card to-luxury-sidebar p-5 sm:p-8 shadow-atelier-elevated">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-card text-luxury-burgundy shadow-hairline">
                      <Bookmark className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-luxury-espresso">
                        Autumn &amp; Salon Edit Board
                      </p>
                      <p className="text-[11px] text-luxury-cocoa">
                        3 pinned outfits · Shared palette notes
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-luxury-burgundy text-luxury-card px-3 py-1 text-[11px] font-medium">
                    Moodboard
                  </span>
                </div>

                {/* Pinned Look Polaroids */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                  <Tilt3DCard
                    intensity={10}
                    className="rounded-2xl bg-luxury-card p-2.5 border border-atelier-border shadow-atelier sm:-rotate-2"
                  >
                    <div className="flex justify-center -mt-4 mb-1">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-luxury-burgundy text-luxury-card shadow-hairline">
                        <Pin className="h-3 w-3" />
                      </span>
                    </div>
                    <div className="aspect-[4/4.8] rounded-xl overflow-hidden bg-luxury-sidebar p-1 border border-atelier-border-subtle">
                      <div className="h-full w-full rounded-lg overflow-hidden bg-luxury-ivory">
                        <GarmentArtwork look="burgundy-dress" className="h-full w-full" />
                      </div>
                    </div>
                    <p className="mt-2.5 px-1 font-editorial text-base font-semibold text-luxury-espresso">
                      Burgundy Silk Dress
                    </p>
                    <p className="px-1 text-[11px] text-luxury-cocoa uppercase tracking-wider">
                      Couture Evening Wrap · 120 GSM
                    </p>
                  </Tilt3DCard>

                  <Tilt3DCard
                    intensity={10}
                    className="rounded-2xl bg-luxury-card p-2.5 border border-atelier-border shadow-atelier sm:translate-y-4"
                  >
                    <div className="flex justify-center -mt-4 mb-1">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-luxury-espresso text-luxury-card shadow-hairline">
                        <Pin className="h-3 w-3" />
                      </span>
                    </div>
                    <div className="aspect-[4/4.8] rounded-xl overflow-hidden bg-luxury-sidebar p-1 border border-atelier-border-subtle">
                      <div className="h-full w-full rounded-lg overflow-hidden bg-luxury-ivory">
                        <GarmentArtwork look="cocoa-trench" className="h-full w-full" />
                      </div>
                    </div>
                    <p className="mt-2.5 px-1 font-editorial text-base font-semibold text-luxury-espresso">
                      Cocoa Belted Trench
                    </p>
                    <p className="px-1 text-[11px] text-luxury-cocoa uppercase tracking-wider">
                      320 GSM Raw Linen
                    </p>
                  </Tilt3DCard>

                  <Tilt3DCard
                    intensity={10}
                    className="rounded-2xl bg-luxury-card p-2.5 border border-atelier-border shadow-atelier sm:rotate-2"
                  >
                    <div className="flex justify-center -mt-4 mb-1">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-luxury-cocoa text-luxury-card shadow-hairline">
                        <Pin className="h-3 w-3" />
                      </span>
                    </div>
                    <div className="aspect-[4/4.8] rounded-xl overflow-hidden bg-luxury-sidebar p-1 border border-atelier-border-subtle">
                      <div className="h-full w-full rounded-lg overflow-hidden bg-luxury-ivory">
                        <GarmentArtwork look="espresso-blazer" className="h-full w-full" />
                      </div>
                    </div>
                    <p className="mt-2.5 px-1 font-editorial text-base font-semibold text-luxury-espresso">
                      Obsidian Wool Suit
                    </p>
                    <p className="px-1 text-[11px] text-luxury-cocoa uppercase tracking-wider">
                      Bespoke Tailoring
                    </p>
                  </Tilt3DCard>
                </div>

                {/* Bottom Floating Design Brief Mini-Sheet */}
                <motion.div
                  whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                  className="mt-6 rounded-2xl border border-luxury-cocoa/25 bg-luxury-card/95 p-4 shadow-atelier flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    <PaletteFourSwatch className="w-24 shrink-0" />
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-luxury-burgundy">
                        <FileText className="h-3.5 w-3.5" />
                        <span>Design Brief Sheet Ready</span>
                      </div>
                      <p className="font-editorial text-xl font-medium text-luxury-espresso mt-0.5">
                        One clean PDF with your look &amp; fabric notes
                      </p>
                      <p className="text-xs text-luxury-cocoa">
                        Easy to hand directly to a dressmaker, studio, or friend.
                      </p>
                    </div>
                  </div>
                  <Link href="/signup" prefetch={false} className="shrink-0">
                    <AtelierButton variant="burgundy" size="sm">
                      <span>Create Board</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </AtelierButton>
                  </Link>
                </motion.div>
              </div>
            </div>

            {/* Right Editorial Explanation Column */}
            <div className="lg:col-span-5 space-y-6">
              <AtelierBadge variant="cream">
                <Bookmark className="h-3.5 w-3.5" />
                <span>Boards &amp; Lookbooks</span>
              </AtelierBadge>

              <h2 className="font-editorial text-4xl sm:text-5xl font-medium text-luxury-espresso leading-tight">
                Organize collections you can{" "}
                <span className="italic text-luxury-burgundy">
                  share right away.
                </span>
              </h2>

              <p className="text-base leading-relaxed text-luxury-cocoa">
                Instead of scattered screenshots and messy notes, keep every look
                together on themed visual moodboards. Add fitting notes, arrange
                favorite variations side by side, and download a neat Design
                Brief whenever you are ready.
              </p>

              <ul className="space-y-3 pt-1">
                {[
                  "Keep seasonal looks and bridal ideas neatly grouped",
                  "Save matching fabric and color notes under every outfit",
                  "Download a ready-to-print brief sheet in a single click",
                ].map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 text-sm text-luxury-espresso"
                  >
                    <span className="mt-1 h-2 w-2 rounded-full bg-luxury-burgundy shrink-0" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link href="/signup" prefetch={false}>
                  <AtelierButton variant="primary" size="lg">
                    <span>Open Your Free Studio</span>
                    <ArrowRight className="h-4 w-4" />
                  </AtelierButton>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

