"use client";

import React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { SpatialFashionStage } from "./SpatialFashionStage";

export const Hero3DStage: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="relative overflow-hidden pt-8 pb-16 sm:pt-12 sm:pb-20 lg:pt-14 lg:pb-24">
      {/* Ambient Architectural Atelier Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, 20, -10, 0],
                  y: [0, -15, 12, 0],
                  scale: [1, 1.05, 0.98, 1],
                }
          }
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-24 -left-20 h-[450px] w-[450px] rounded-full bg-luxury-sidebar/60 blur-3xl"
        />
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, -20, 12, 0],
                  y: [0, 18, -12, 0],
                  scale: [1, 0.96, 1.04, 1],
                }
          }
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-28 right-[-80px] h-[480px] w-[480px] rounded-full bg-luxury-burgundy/10 blur-3xl"
        />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Copy Column */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 space-y-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-luxury-burgundy/25 bg-luxury-burgundy-soft/40 px-3.5 py-1 text-[10px] uppercase tracking-[0.24em] font-semibold text-luxury-burgundy shadow-hairline">
              <Sparkles className="h-3 w-3" />
              <span>Haute Couture Spatial Atelier · 2026</span>
            </div>

            <h1 className="font-editorial text-5xl sm:text-6xl lg:text-[68px] font-medium leading-[1.03] tracking-tight text-luxury-espresso">
              From gesture sketch to{" "}
              <span className="relative inline-block italic text-luxury-burgundy font-normal">
                couture silhouette.
                <motion.span
                  aria-hidden="true"
                  initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.9, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute -bottom-1 left-0 right-0 h-2 origin-left rounded-full bg-luxury-sidebar -z-10"
                />
              </span>
            </h1>

            <p className="max-w-xl text-base sm:text-lg leading-relaxed text-luxury-cocoa font-light">
              Weave translates conversational design briefs and freehand sketches into hyper-tactile 3D garment ideation, precise pattern lineage, and ready-to-tailor lookbooks.
            </p>

            {/* Primary Calls to Action */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link href="/signup" prefetch={false}>
                <AtelierButton variant="primary" size="lg" className="group shadow-atelier uppercase tracking-wider text-xs">
                  <span>Enter the Studio</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </AtelierButton>
              </Link>
              <a href="#runway-hologram">
                <AtelierButton variant="outline" size="lg" className="border-atelier-border uppercase tracking-wider text-xs">
                  <span>View 3D Runway</span>
                </AtelierButton>
              </a>
            </div>

            {/* Architectural Atelier Specification Strip */}
            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] uppercase tracking-[0.16em] font-medium text-luxury-cocoa/80 border-t border-atelier-border-subtle pt-4">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
                100% Silk Crepe &amp; Organza
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-luxury-cocoa" />
                380 GSM Wool Gabardine
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                ResNet-50 Evaluator
              </span>
            </div>
          </motion.div>

          {/* Right Dynamic 3D WebGL Fashion Stage */}
          <div className="lg:col-span-7 relative flex justify-center py-2 sm:py-4">
            <SpatialFashionStage />
          </div>
        </div>
      </div>
    </section>
  );
};
