"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { CopyCheck, Sparkles, X } from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { ConceptImage } from "@/types";

interface VariationsModalProps {
  concept: ConceptImage | null;
  onClose: () => void;
  onGenerateVariations: (strength: number, count: number) => Promise<void>;
  isSubmitting: boolean;
}

export const VariationsModal: React.FC<VariationsModalProps> = ({
  concept,
  onClose,
  onGenerateVariations,
  isSubmitting,
}) => {
  const [strength, setStrength] = useState(0.35);
  const [count, setCount] = useState(4);

  if (!concept) return null;

  const strengthLabel =
    strength <= 0.25
      ? "Very Close Match"
      : strength <= 0.55
        ? "Balanced Refresh"
        : "Bold Reimagining";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-atelier-elevated space-y-5"
      >
        <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy">
              <CopyCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-luxury-espresso leading-none">
                More Like This
              </h2>
              <p className="text-xs text-luxury-cocoa mt-1">
                Explore fresh takes around this outfit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-atelier-border-subtle bg-luxury-ivory p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={concept.url}
            alt="Base concept"
            className="h-20 w-16 rounded-xl object-cover border border-atelier-border"
          />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-luxury-espresso">
              Starting from {concept.predicted_category}
            </p>
            <p className="text-luxury-cocoa">
              Choose how closely the new options stay to this look.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="font-semibold uppercase tracking-wider text-luxury-burgundy">
              Creative Freedom
            </span>
            <span className="font-semibold text-luxury-espresso">
              {strengthLabel} ({Math.round(strength * 100)}%)
            </span>
          </div>
          <input
            type="range"
            min={0.15}
            max={0.85}
            step={0.05}
            value={strength}
            onChange={(e) => setStrength(Number(e.target.value))}
            className="w-full accent-luxury-burgundy"
          />
          <div className="flex justify-between text-[11px] text-luxury-cocoa">
            <span>Subtle details</span>
            <span>Fresh angles</span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-luxury-burgundy">
            Number of Options
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[2, 4, 6].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCount(n)}
                className={`rounded-full py-2 text-xs font-semibold border transition-colors ${
                  count === n
                    ? "bg-luxury-burgundy text-luxury-card border-luxury-burgundy"
                    : "bg-luxury-ivory text-luxury-espresso border-atelier-border hover:bg-luxury-sidebar"
                }`}
              >
                {n} Looks
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <AtelierButton variant="outline" onClick={onClose}>
            Cancel
          </AtelierButton>
          <AtelierButton
            variant="primary"
            isLoading={isSubmitting}
            onClick={() => onGenerateVariations(strength, count)}
          >
            <Sparkles className="h-4 w-4" />
            <span>Create Variations</span>
          </AtelierButton>
        </div>
      </motion.div>
    </div>
  );
};

