"use client";

import React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, Sparkles } from "lucide-react";
import { SpatialFashionStage } from "./SpatialFashionStage";

export const EditorialHero: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="relative overflow-hidden min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex items-center bg-luxury-ivory border-b border-atelier-border-subtle py-8 lg:py-0">
      {/* Luminous Living Atelier Silk Mesh Background - Calibrated for Daylight & Evening */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        {/* Grand Cru Rose & Burgundy Radiant Stage Bloom (Centered Behind 3D Stage & Mannequin) */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, 20, -15, 0],
                  y: [0, -15, 20, 0],
                  scale: [1, 1.08, 0.96, 1],
                }
          }
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] sm:w-[980px] h-[850px] sm:h-[980px] rounded-full blur-[130px] opacity-75 dark:opacity-60"
          style={{
            background:
              "radial-gradient(circle, rgba(225, 145, 145, 0.38) 0%, rgba(195, 115, 115, 0.22) 40%, rgba(212, 175, 55, 0.12) 65%, transparent 75%)",
          }}
        />

        {/* Dynamic Dark Mode Enhanced Bloom Layer */}
        <div
          className="hidden dark:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] sm:w-[980px] h-[850px] sm:h-[980px] rounded-full blur-[130px] opacity-60"
          style={{
            background:
              "radial-gradient(circle, rgba(185, 131, 131, 0.55) 0%, rgba(102, 67, 67, 0.32) 45%, transparent 72%)",
          }}
        />

        {/* Top-Left Amber & Champagne Golden Sunlight (Daylight Radiance) */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, -25, 20, 0],
                  y: [0, 25, -20, 0],
                  scale: [1, 0.94, 1.06, 1],
                }
          }
          transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-24 -left-20 w-[700px] h-[700px] rounded-full blur-[140px] opacity-70 dark:opacity-45"
          style={{
            background:
              "radial-gradient(circle, rgba(235, 185, 105, 0.36) 0%, rgba(212, 175, 55, 0.20) 48%, rgba(255, 235, 195, 0.10) 65%, transparent 75%)",
          }}
        />

        {/* Bottom-Right Velvet Cocoa & Warm Rose Floor Drape */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, 20, -25, 0],
                  y: [0, -20, 20, 0],
                  scale: [1, 1.05, 0.95, 1],
                }
          }
          transition={{ duration: 30, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-28 -right-24 w-[750px] h-[750px] rounded-full blur-[150px] opacity-65 dark:opacity-40"
          style={{
            background:
              "radial-gradient(circle, rgba(175, 120, 120, 0.28) 0%, rgba(121, 87, 87, 0.16) 50%, transparent 75%)",
          }}
        />

        {/* Center Warm Peach/Blush Organic Drape Mesh */}
        <div
          className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[620px] h-[620px] rounded-full blur-[125px] opacity-50 dark:opacity-30"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(235, 175, 160, 0.32) 0%, rgba(212, 175, 55, 0.14) 50%, transparent 75%)",
          }}
        />

        {/* Architectural Textile Warp & Weft Lattice Grid - Clear in Light & Dark Mode */}
        <div
          className="absolute inset-0 opacity-[0.055] dark:opacity-[0.10] text-[#3B3030] dark:text-[#FFF0D1]"
          style={{
            backgroundImage: `
              linear-gradient(to right, currentColor 1px, transparent 1px),
              linear-gradient(to bottom, currentColor 1px, transparent 1px)
            `,
            backgroundSize: "36px 36px",
            maskImage:
              "radial-gradient(ellipse 90% 85% at 50% 50%, black 50%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 90% 85% at 50% 50%, black 50%, transparent 100%)",
          }}
        />

        {/* Subtle Atelier Drafting Dot Grid */}
        <div
          className="absolute inset-0 opacity-[0.045] dark:opacity-[0.07] text-[#795757] dark:text-[#CDB8A6]"
          style={{
            backgroundImage: `radial-gradient(currentColor 1.2px, transparent 1.2px)`,
            backgroundSize: "24px 24px",
          }}
        />

        {/* Grounding Salon Floor Vignette */}
        <div
          className="absolute bottom-0 inset-x-0 h-40 opacity-50 dark:opacity-75"
          style={{
            background:
              "linear-gradient(to top, rgba(121, 87, 87, 0.18) 0%, rgba(212, 175, 55, 0.05) 50%, transparent 100%)",
          }}
        />
      </div>

      {/* Full-Bleed 3D Spatial Canvas with Centered Editorial Content */}
      <SpatialFashionStage variant="full-bleed" className="z-10">
        <div className="max-w-4xl mx-auto text-center space-y-4 lg:space-y-5 py-4 pointer-events-auto">
          {/* Minimal High-Fashion Kicker Tag */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card/90 backdrop-blur-md px-4 py-1.5 shadow-hairline select-none"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy animate-pulse" />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-luxury-burgundy">
              AI Fashion Design Studio
            </span>
          </motion.div>

          {/* Main Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="font-editorial text-4xl sm:text-6xl lg:text-7xl xl:text-[76px] font-medium text-luxury-espresso leading-[1.02] tracking-tight drop-shadow-sm select-none"
          >
            Silhouettes sculpted{" "}
            <span className="italic font-normal text-luxury-burgundy block sm:inline">
              from thought.
            </span>
          </motion.h1>

          {/* Human Editorial Copy - Approachable, Creative */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl mx-auto text-sm sm:text-base text-luxury-cocoa leading-relaxed font-light"
          >
            Turn your sketches and creative ideas into production-ready fashion collections in seconds.
            Explore authentic fabric movement, refine silhouette seams, and generate complete tech packs
            ready for making.
          </motion.p>

          {/* Action Row - Haute Couture Frosted Glass CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="pt-2 flex flex-wrap justify-center items-center gap-3 sm:gap-4"
          >
            {/* Primary CTA: High-Contrast Espresso in Daylight, Champagne Gold Glass in Evening */}
            <Link href="/signup" className="select-none">
              <motion.button
                type="button"
                whileHover={{ y: -1.5, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="group inline-flex items-center justify-center gap-2.5 h-11 px-7 rounded-full bg-luxury-espresso hover:bg-luxury-burgundy text-[#FFF0D1] border border-luxury-espresso/80 hover:border-luxury-burgundy shadow-[0_4px_20px_rgba(59,48,48,0.22)] dark:bg-gradient-to-r dark:from-[#FFF0D1]/95 dark:via-[#F9EBD8]/90 dark:to-[#FFF0D1]/95 dark:hover:from-[#FFF0D1] dark:hover:to-[#FFF0D1] dark:text-[#241C1C] dark:border-[#D4AF37]/60 dark:shadow-[0_4px_24px_rgba(212,175,55,0.22)] backdrop-blur-xl text-xs font-semibold uppercase tracking-[0.16em] transition-all duration-300 cursor-pointer"
              >
                <span>Launch Studio Space</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37] dark:text-luxury-burgundy transition-transform duration-200 group-hover:translate-x-1" />
              </motion.button>
            </Link>

            {/* Secondary CTA: Translucent Pearl Pill in Daylight, Smoked Glass in Evening */}
            <motion.a
              href="#workspace"
              whileHover={{ y: -1.5, scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="group inline-flex items-center justify-center gap-2 h-11 px-7 rounded-full bg-white/80 hover:bg-white text-luxury-espresso border border-luxury-cocoa/30 hover:border-luxury-burgundy shadow-[0_4px_16px_rgba(59,48,48,0.08)] dark:bg-[#1C1616]/45 dark:hover:bg-[#1C1616]/70 dark:text-[#FFF0D1]/90 dark:border-[#FFF0D1]/15 dark:hover:border-[#D4AF37]/50 dark:shadow-[0_4px_20px_rgba(0,0,0,0.28)] backdrop-blur-xl text-xs font-semibold uppercase tracking-[0.16em] transition-all duration-300 cursor-pointer select-none"
            >
              <span>View Workspace</span>
              <ArrowDown className="h-3.5 w-3.5 text-luxury-cocoa group-hover:text-luxury-burgundy transition-all duration-200 group-hover:translate-y-0.5" />
            </motion.a>
          </motion.div>

          {/* User-Oriented Creative Capability Footnote */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.35 }}
            className="pt-3 flex flex-wrap justify-center items-center gap-3 text-[10.5px] font-mono text-luxury-cocoa tracking-wider uppercase"
          >
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-luxury-burgundy" />
              From Sketch to Concept
            </span>
            <span>·</span>
            <span>Real Fabric Draping</span>
            <span>·</span>
            <span>Ready-to-Sew Patterns</span>
          </motion.div>
        </div>
      </SpatialFashionStage>
    </section>
  );
};
