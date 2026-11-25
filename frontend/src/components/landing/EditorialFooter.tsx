"use client";

import React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";

export const EditorialFooter: React.FC = () => {
  return (
    <footer className="border-t border-atelier-border bg-luxury-sidebar/80 py-12 text-luxury-cocoa transition-colors">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 pb-8 border-b border-atelier-border-subtle">
          {/* Brand mark */}
          <div className="flex flex-col items-center md:items-start space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="font-editorial text-2xl font-semibold text-luxury-espresso tracking-[0.08em]">
                W E A V E
              </span>
              <span className="text-luxury-cocoa/50">·</span>
              <span className="text-[10px] uppercase tracking-[0.24em] font-medium text-luxury-cocoa">
                Digital Atelier
              </span>
            </div>
            <p className="text-xs font-light text-luxury-cocoa/90">
              Multimodal Generative Apparel Synthesis & Creative Direction
            </p>
          </div>

          {/* Quick Anchor Links */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-[11px] font-semibold uppercase tracking-[0.16em]">
            <a href="#drape" className="hover:text-luxury-espresso transition-colors">
              01 / Drape
            </a>
            <a href="#process" className="hover:text-luxury-espresso transition-colors">
              02 / Process
            </a>
            <a href="#textiles" className="hover:text-luxury-espresso transition-colors">
              03 / Textiles
            </a>
            <a href="#anatomy" className="hover:text-luxury-espresso transition-colors">
              04 / Anatomy
            </a>
            <a href="#workspace" className="hover:text-luxury-espresso transition-colors">
              05 / Workspace
            </a>
            <a href="#collections" className="hover:text-luxury-espresso transition-colors">
              06 / Collections
            </a>
            <Link href="/login" className="text-luxury-burgundy hover:underline">
              Sign In
            </Link>
          </div>
        </div>

        {/* Lower Colophon Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-mono text-luxury-cocoa/70">
          <div>
            <span>© 2026 Weave Fashion AI. Engineered with PyTorch, Diffusers & Next.js.</span>
          </div>
          <div className="flex items-center gap-4">
            <span>Stable Diffusion 1.5 LoRA</span>
            <span>·</span>
            <span>ResNet-50 Consistency Verification</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

