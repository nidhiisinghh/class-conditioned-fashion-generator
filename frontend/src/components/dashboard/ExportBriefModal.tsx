"use client";

import React from "react";
import { motion } from "framer-motion";
import { Download, FileText, X } from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { ExportResponse } from "@/types";

interface ExportBriefModalProps {
  exportResult: ExportResponse | null;
  onClose: () => void;
}

export const ExportBriefModal: React.FC<ExportBriefModalProps> = ({
  exportResult,
  onClose,
}) => {
  if (!exportResult) return null;

  const brief = exportResult.structured_brief || {};
  const isPdfUrl = exportResult.pdf_url.toLowerCase().endsWith(".pdf");

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-lg rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-atelier-elevated space-y-5"
      >
        <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy">
              <FileText className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-luxury-espresso leading-none">
                Design Brief Ready
              </h2>
              <p className="text-xs text-luxury-cocoa mt-1">
                Compiled with specifications &amp; look evolution history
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

        <div className="rounded-2xl border border-atelier-border bg-luxury-ivory p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-luxury-burgundy">
            Garment Summary
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { k: "Category", v: brief.category },
              { k: "Color", v: brief.color },
              { k: "Fabric", v: brief.fabric },
              { k: "Style", v: brief.style },
              { k: "Mood", v: brief.mood },
            ]
              .filter((x) => x.v)
              .map((spec) => (
                <span
                  key={spec.k}
                  className="rounded-full bg-luxury-card border border-atelier-border px-3 py-1"
                >
                  <span className="text-luxury-cocoa">{spec.k}: </span>
                  <strong className="capitalize text-luxury-espresso">
                    {spec.v}
                  </strong>
                </span>
              ))}
          </div>

          {exportResult.prompt_lineage.length > 0 && (
            <div className="pt-2 border-t border-atelier-border-subtle space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-luxury-cocoa">
                Design Evolution Steps
              </p>
              <ul className="space-y-1 text-xs text-luxury-cocoa">
                {exportResult.prompt_lineage.map((step, i) => (
                  <li key={i} className="truncate">
                    {i + 1}. {step}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5">
          <AtelierButton variant="outline" onClick={onClose}>
            Done
          </AtelierButton>
          <a
            href={exportResult.pdf_url}
            target="_blank"
            rel="noopener noreferrer"
            download={isPdfUrl ? `weave_brief_${exportResult.export_id}.pdf` : undefined}
          >
            <AtelierButton variant="primary">
              <Download className="h-4 w-4" />
              <span>{isPdfUrl ? "Open & Download PDF" : "Open Look Summary"}</span>
            </AtelierButton>
          </a>
        </div>
      </motion.div>
    </div>
  );
};

