"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Sparkles, CheckCircle2, ShieldCheck, Compass } from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";

export const StudioInvitationSection: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();
  const [sealHovered, setSealHovered] = useState<boolean>(false);

  return (
    <section className="min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex items-center justify-center bg-luxury-ivory relative overflow-hidden py-8 lg:py-0 border-b border-atelier-border-subtle">
      {/* 1. Luminous Living Atelier Silk Mesh Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        {/* Central Theatrical Grand Cru Burgundy Glow */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  scale: [1, 1.1, 0.95, 1],
                  opacity: [0.45, 0.6, 0.4, 0.45],
                }
          }
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[680px] w-[680px] rounded-full blur-[140px]"
          style={{
            background:
              "radial-gradient(circle, rgba(185, 131, 131, 0.48) 0%, rgba(102, 67, 67, 0.22) 50%, transparent 75%)",
          }}
        />

        {/* Champagne Amber Radiant Flare (Top-Right) */}
        <div
          className="absolute -top-20 right-1/4 h-[550px] w-[550px] rounded-full blur-[130px] opacity-40 dark:opacity-30"
          style={{
            background:
              "radial-gradient(circle, rgba(255, 240, 209, 0.5) 0%, rgba(212, 175, 55, 0.18) 50%, transparent 75%)",
          }}
        />

        {/* Architectural Textile Warp & Weft Lattice Grid */}
        <div
          className="absolute inset-0 opacity-[0.05] dark:opacity-[0.09] mix-blend-overlay"
          style={{
            backgroundImage: `
              linear-gradient(to right, currentColor 1px, transparent 1px),
              linear-gradient(to bottom, currentColor 1px, transparent 1px)
            `,
            backgroundSize: "32px 32px",
            maskImage:
              "radial-gradient(ellipse 85% 75% at 50% 50%, black 45%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 85% 75% at 50% 50%, black 45%, transparent 100%)",
          }}
        />

        {/* Soft Floor Vignette Grounding */}
        <div
          className="absolute bottom-0 inset-x-0 h-36 opacity-50 dark:opacity-75"
          style={{
            background:
              "linear-gradient(to top, rgba(28, 22, 22, 0.55) 0%, transparent 100%)",
          }}
        />
      </div>

      <div className="relative mx-auto max-w-4xl w-full px-5 sm:px-8 lg:px-12 z-10">
        {/* VIP Couture Salon Invitation Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative rounded-3xl border border-[#D4AF37]/35 bg-gradient-to-b from-luxury-card/95 via-luxury-card to-luxury-sidebar/70 p-6 sm:p-10 lg:p-12 text-center shadow-atelier-elevated overflow-hidden backdrop-blur-xl ring-1 ring-luxury-burgundy/20"
        >
          {/* Architectural Tailor Corner Crosshairs (+) */}
          <span className="absolute top-3.5 left-3.5 font-mono text-xs text-[#D4AF37]/60 select-none">+</span>
          <span className="absolute top-3.5 right-3.5 font-mono text-xs text-[#D4AF37]/60 select-none">+</span>
          <span className="absolute bottom-3.5 left-3.5 font-mono text-xs text-[#D4AF37]/60 select-none">+</span>
          <span className="absolute bottom-3.5 right-3.5 font-mono text-xs text-[#D4AF37]/60 select-none">+</span>

          {/* Top Archival Foil Serial Number Badge */}
          <div className="absolute top-4 right-8 hidden sm:flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#D4AF37]">
            <Sparkles className="h-2.5 w-2.5 text-[#D4AF37]" />
            <span>INVITATION № 0824 · SS27</span>
          </div>

          <div className="relative mx-auto max-w-2xl space-y-4 lg:space-y-5">
            {/* Interactive Embossed Wax Seal Badge */}
            <motion.div
              onMouseEnter={() => setSealHovered(true)}
              onMouseLeave={() => setSealHovered(false)}
              animate={sealHovered ? { scale: 1.08, rotate: 6 } : { scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 20 }}
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#852538] via-luxury-burgundy to-[#42101B] border-2 border-[#D4AF37]/70 shadow-atelier cursor-pointer select-none"
              title="Weave Atelier Wax Seal"
            >
              <span className="font-editorial text-xl font-bold text-[#FFF0D1] tracking-wider drop-shadow-sm">
                W
              </span>
            </motion.div>

            {/* Kicker Tag */}
            <div className="inline-flex items-center gap-2 rounded-full border border-luxury-burgundy/30 bg-luxury-burgundy/10 px-3.5 py-1 text-[10px] uppercase tracking-[0.24em] font-semibold text-luxury-burgundy shadow-hairline">
              <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy animate-pulse" />
              <span>Exclusive Studio Invitation</span>
            </div>

            {/* Main Invitation Headline */}
            <h2 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-medium text-luxury-espresso leading-[1.05] tracking-tight">
              Begin your collection.{" "}
              <span className="italic font-normal text-luxury-burgundy block sm:inline">
                Craft without boundaries.
              </span>
            </h2>

            {/* Editorial Invitation Prose */}
            <p className="text-xs sm:text-sm text-luxury-cocoa leading-relaxed font-light max-w-lg mx-auto">
              Step inside your generative fashion sanctuary. Turn ideas into verified silhouettes,
              authentic fabric drape, and complete factory patterns ready to make.
            </p>

            {/* Atelier Feature Badges Strip */}
            <div className="pt-1 flex flex-wrap justify-center items-center gap-2 text-[10.5px] font-mono text-luxury-cocoa uppercase tracking-wider">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-luxury-sidebar/50 border border-atelier-border-subtle">
                <CheckCircle2 className="h-3 w-3 text-luxury-burgundy" />
                <span>Instant Silhouette Design</span>
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-luxury-sidebar/50 border border-atelier-border-subtle">
                <CheckCircle2 className="h-3 w-3 text-luxury-burgundy" />
                <span>Complete Ready-to-Sew Patterns</span>
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-luxury-sidebar/50 border border-atelier-border-subtle">
                <ShieldCheck className="h-3 w-3 text-emerald-500" />
                <span>Instant Free Access</span>
              </span>
            </div>

            {/* Action Button Row */}
            <div className="pt-2 sm:pt-3 flex flex-wrap justify-center items-center gap-3">
              <Link href="/signup">
                <AtelierButton
                  variant="primary"
                  size="sm"
                  className="group h-10 px-6 uppercase tracking-[0.16em] text-[11px] font-semibold cursor-pointer shadow-hairline hover:shadow-atelier transition-all duration-200"
                >
                  <span>Launch Studio Space</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </AtelierButton>
              </Link>
              <Link href="/login">
                <AtelierButton
                  variant="outline"
                  size="sm"
                  className="h-10 px-6 uppercase tracking-[0.16em] text-[11px] font-semibold cursor-pointer border-atelier-border bg-luxury-card/60 hover:bg-luxury-burgundy/10 hover:border-luxury-burgundy/50 transition-all duration-200"
                >
                  <span>Member Sign In</span>
                </AtelierButton>
              </Link>
            </div>

            {/* Micro Colophon Tag */}
            <p className="text-[9.5px] font-mono text-luxury-cocoa/70 tracking-[0.22em] uppercase mt-4 pt-3 border-t border-atelier-border-subtle/70 max-w-xs sm:max-w-sm mx-auto">
              Autonomous Fashion Studio · Built for Designers
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
