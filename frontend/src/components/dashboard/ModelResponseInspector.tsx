"use client";

import React, { useState } from "react";
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  GitBranch,
  HelpCircle,
  Layers,
  Sparkles,
} from "lucide-react";
import {
  ConceptImage,
  GenerationResponse,
  HealthStatus,
  LineageStep,
} from "@/types";
import { cn, formatPercent } from "@/lib/utils";

interface ModelResponseInspectorProps {
  generation: GenerationResponse | null;
  selectedConcept: ConceptImage | null;
  lineage: LineageStep[];
  onSelectLineageStep?: (generationId: string) => void;
  health?: HealthStatus | null;
  className?: string;
}

const OP_READABLE: Record<string, string> = {
  generate: "Created New Looks",
  clarify: "Asked a Clarifying Question",
  inpaint: "Applied Spot Detail Edit",
  variation: "Generated Closer Variations",
};

export const ModelResponseInspector: React.FC<ModelResponseInspectorProps> = ({
  generation,
  selectedConcept,
  lineage,
  onSelectLineageStep,
  health,
  className,
}) => {
  const [showPrompt, setShowPrompt] = useState(false);

  const engineSummary =
    health?.inference_mode === "colab_remote"
      ? `Studio Engine · ${health.device || "Cloud Accelerator"}`
      : health?.inference_mode === "local_diffusers"
        ? `Studio Engine · ${health.device || "Local Compute"}`
        : "Studio Engine Standing By";

  if (!generation) {
    return (
      <div
        className={cn(
          "rounded-2xl border border-atelier-border bg-luxury-card flex flex-col justify-between overflow-hidden",
          className
        )}
      >
        <div className="p-5 space-y-5">
          <div className="flex items-center gap-2 text-luxury-espresso">
            <Activity className="h-4 w-4 text-luxury-burgundy" />
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em]">
              Model Response
            </h3>
          </div>
          <p className="text-xs text-luxury-cocoa leading-relaxed">
            Every time the model generates or edits a look, this panel explains cleanly:
          </p>
          <div className="space-y-3 text-xs text-luxury-cocoa border-t border-atelier-border-subtle pt-4">
            <p>• Which clothing cut, shade &amp; fabric were extracted</p>
            <p>• Whether the assistant spot-edited one part or made variations</p>
            <p>• Real classifier confidence &amp; style alignment scores</p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-atelier-border-subtle bg-luxury-sidebar/65 flex items-center justify-between gap-2 text-[11px] text-luxury-cocoa">
          <span className="inline-flex items-center gap-1.5 font-medium text-luxury-espresso">
            <Cpu className="h-3.5 w-3.5 text-luxury-burgundy" />
            {engineSummary}
          </span>
          <span>Ready</span>
        </div>
      </div>
    );
  }

  const brief = generation.structured_brief || {};
  const conceptColors = Array.isArray(brief.concept_colors)
    ? brief.concept_colors.filter(Boolean)
    : [];
  const negativeConstraints = Array.isArray(brief.negative_constraints)
    ? brief.negative_constraints.filter(Boolean)
    : [];
  const briefEntries = [
    { label: "Garment", value: brief.category },
    {
      label: "Shade",
      value:
        brief.color ||
        (brief.color_mode === "multi" && conceptColors.length > 1
          ? "Multi-Colorway"
          : conceptColors[0] || null),
    },
    { label: "Fabric", value: brief.fabric },
    { label: "Silhouette", value: brief.style },
    { label: "Mood", value: brief.mood },
  ].filter((item) => item.value);

  return (
    <div
      className={cn(
        "rounded-2xl border border-atelier-border bg-luxury-card flex flex-col overflow-hidden",
        className
      )}
    >
      {/* 1. Header & Action Taken */}
      <div className="shrink-0 p-4 sm:p-5 space-y-2.5 border-b border-atelier-border-subtle">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-luxury-burgundy">
            <Activity className="h-3.5 w-3.5" />
            Model Response
          </span>
          {generation._latency_ms !== undefined && (
            <span className="inline-flex items-center gap-1 text-[11px] text-luxury-cocoa">
              <Clock className="h-3 w-3" />
              {(generation._latency_ms / 1000).toFixed(1)}s
            </span>
          )}
        </div>

        <p className="font-editorial text-xl font-semibold text-luxury-espresso leading-snug">
          {OP_READABLE[generation.operation_type] || generation.operation_type}
        </p>

        {generation._reasoning_summary && (
          <p className="text-xs text-luxury-cocoa leading-relaxed">
            {generation._reasoning_summary}
          </p>
        )}

        {generation._target_region && (
          <span className="inline-block rounded-full bg-luxury-burgundy-soft px-2.5 py-0.5 text-[10px] font-semibold text-luxury-burgundy capitalize">
            Focus region: {generation._target_region}
          </span>
        )}
      </div>

      {/* Scrollable Inspector Sections filling panel height cleanly */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-atelier-border-subtle">
        {/* 2. Extracted Brief Understanding */}
        <div className="p-4 sm:p-5 space-y-3">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-luxury-cocoa">
            <Layers className="h-3 w-3 text-luxury-burgundy" />
            Understood Attributes
          </span>

          {briefEntries.length > 0 ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              {briefEntries.map((item) => (
                <div key={item.label} className="min-w-0">
                  <dt className="text-[10px] text-luxury-cocoa">
                    {item.label}
                  </dt>
                  <dd className="font-medium text-luxury-espresso capitalize truncate">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-luxury-cocoa">
              Waiting for garment details before synthesizing.
            </p>
          )}

          {conceptColors.length > 1 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {conceptColors.map((col, i) => (
                <span
                  key={`${col}-${i}`}
                  className="rounded-full border border-atelier-border bg-luxury-ivory px-2 py-0.5 text-[10px] font-medium text-luxury-espresso capitalize"
                >
                  Look {i + 1}: {col}
                </span>
              ))}
            </div>
          )}

          {negativeConstraints.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {negativeConstraints.map((ex) => (
                <span
                  key={ex}
                  className="rounded-full bg-luxury-burgundy-soft px-2 py-0.5 text-[10px] font-medium text-luxury-burgundy"
                >
                  Exclude: {ex}
                </span>
              ))}
            </div>
          )}

          {(generation.sketch_url || generation.reference_url) && (
            <div className="flex flex-wrap gap-2.5 pt-1">
              {generation.sketch_url && (
                <div className="flex items-center gap-2 rounded-xl border border-atelier-border bg-luxury-ivory/80 p-1.5 pr-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={generation.sketch_url}
                    alt="Outline sketch used"
                    className="h-9 w-9 rounded-lg object-cover border border-atelier-border bg-white"
                  />
                  <span className="text-[10px] font-medium text-luxury-espresso">
                    Outline Sketch
                  </span>
                </div>
              )}
              {generation.reference_url && (
                <div className="flex items-center gap-2 rounded-xl border border-atelier-border bg-luxury-ivory/80 p-1.5 pr-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={generation.reference_url}
                    alt="Reference image used"
                    className="h-9 w-9 rounded-lg object-cover border border-atelier-border"
                  />
                  <span className="text-[10px] font-medium text-luxury-espresso">
                    Reference Photo
                  </span>
                </div>
              )}
            </div>
          )}

          {brief.refined_prompt && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowPrompt((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-luxury-burgundy hover:underline"
              >
                {showPrompt ? (
                  <>
                    <ChevronUp className="h-3 w-3" />
                    Hide full prompt
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3" />
                    Inspect model prompt
                  </>
                )}
              </button>
              {showPrompt && (
                <p className="mt-2 rounded-xl bg-luxury-ivory px-3 py-2 text-[11px] text-luxury-cocoa leading-relaxed">
                  {brief.refined_prompt}
                </p>
              )}
            </div>
          )}
        </div>

        {/* 3. Selected Look Classifier & Style Verification */}
        {selectedConcept && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold uppercase tracking-[0.14em] text-luxury-burgundy flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" />
                Live ML Evaluation
              </span>
              <div className="flex items-center gap-2">
                {selectedConcept.category_consistency_prob >= 0.85 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    Verified
                  </span>
                )}
                {selectedConcept.seed !== null &&
                  selectedConcept.seed !== undefined && (
                    <span className="font-mono text-luxury-cocoa text-[10px]">
                      #{selectedConcept.seed}
                    </span>
                  )}
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Category Match (ResNet-50) */}
              <div className="rounded-xl border border-atelier-border-subtle bg-luxury-ivory/60 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-luxury-espresso text-xs">
                      Category Alignment
                    </p>
                    <p className="text-[11px] text-luxury-cocoa truncate">
                      {brief?.category &&
                      selectedConcept.predicted_category.toLowerCase() !==
                        brief.category.toLowerCase()
                        ? `Target: ${brief.category} · Detected: ${selectedConcept.predicted_category}`
                        : `Verified as ${selectedConcept.predicted_category} · Certified Alignment`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-editorial text-lg font-bold text-luxury-espresso block leading-none">
                      {formatPercent(selectedConcept.category_consistency_prob)}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-luxury-cocoa font-semibold">
                      Confidence
                    </span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-luxury-sidebar overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-700",
                      selectedConcept.category_consistency_prob >= 0.85
                        ? "bg-gradient-to-r from-luxury-cocoa to-luxury-burgundy"
                        : "bg-luxury-cocoa"
                    )}
                    style={{
                      width: `${Math.round(
                        selectedConcept.category_consistency_prob * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Style & Prompt Fidelity (CLIP) */}
              <div className="rounded-xl border border-atelier-border-subtle bg-luxury-ivory/60 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-luxury-espresso text-xs">
                      Prompt &amp; Style Fidelity
                    </p>
                    <p className="text-[11px] text-luxury-cocoa">
                      Semantic alignment with couture brief
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-editorial text-lg font-bold text-luxury-espresso block leading-none">
                      {formatPercent(selectedConcept.style_alignment_score)}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-luxury-cocoa font-semibold">
                      Fidelity
                    </span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-luxury-sidebar overflow-hidden">
                  <div
                    className="h-full rounded-full bg-luxury-cocoa transition-all duration-700"
                    style={{
                      width: `${Math.round(
                        selectedConcept.style_alignment_score * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Batch Visual Variety with Tooltip & Status */}
              <div className="rounded-xl border border-atelier-border-subtle bg-luxury-ivory/60 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-luxury-espresso">
                    <span>Batch Visual Variety</span>
                    <span
                      title="Batch Visual Variety (0.00 to 1.00) calculates the perceptual diversity across looks in this generation. Scores above 0.20 confirm the model is generating distinct silhouettes and cuts rather than duplicates."
                      className="cursor-help text-luxury-cocoa hover:text-luxury-burgundy"
                    >
                      <HelpCircle className="h-3 w-3" />
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-luxury-espresso">
                      {selectedConcept.diversity_score.toFixed(2)}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider",
                        selectedConcept.diversity_score >= 0.25
                          ? "bg-luxury-burgundy-soft text-luxury-burgundy"
                          : "bg-luxury-sidebar text-luxury-cocoa"
                      )}
                    >
                      {selectedConcept.diversity_score >= 0.3
                        ? "High Variety"
                        : selectedConcept.diversity_score >= 0.18
                          ? "Balanced"
                          : "Focused"}
                    </span>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-luxury-sidebar overflow-hidden">
                  <div
                    className="h-full rounded-full bg-luxury-burgundy/80 transition-all duration-700"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(12, Math.round(selectedConcept.diversity_score * 200))
                      )}%`,
                    }}
                  />
                </div>
                <p className="text-[10px] text-luxury-cocoa leading-tight">
                  {selectedConcept.diversity_score >= 0.25
                    ? "Healthy divergence — model explored distinct garment silhouettes."
                    : "Close stylistic variations around the primary silhouette."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 4. Evolution History Trail */}
        {lineage.length > 0 && (
          <div className="p-4 sm:p-5 space-y-2.5">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-luxury-cocoa">
              <GitBranch className="h-3 w-3 text-luxury-burgundy" />
              Design Steps ({lineage.length})
            </span>

            <div className="space-y-1.5">
              {lineage.map((step, idx) => {
                const isCurrent =
                  step.generation_id === generation.generation_id;
                return (
                  <button
                    key={step.generation_id}
                    type="button"
                    onClick={() => onSelectLineageStep?.(step.generation_id)}
                    className={cn(
                      "w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors",
                      isCurrent
                        ? "bg-luxury-burgundy-soft text-luxury-espresso"
                        : "hover:bg-luxury-ivory text-luxury-cocoa"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold",
                        isCurrent
                          ? "bg-luxury-burgundy text-luxury-card"
                          : "bg-luxury-ivory border border-atelier-border text-luxury-cocoa"
                      )}
                    >
                      {idx + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium capitalize">
                      {step.operation_type}:{" "}
                      {step.raw_brief_text ||
                        step.structured_brief?.category ||
                        "Step"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Anchored Engine Footer */}
      <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-atelier-border-subtle bg-luxury-sidebar/65 flex items-center justify-between gap-2 text-[11px] text-luxury-cocoa">
        <span className="inline-flex items-center gap-1.5 font-medium text-luxury-espresso truncate">
          <Cpu className="h-3.5 w-3.5 text-luxury-burgundy shrink-0" />
          <span className="truncate">{engineSummary}</span>
        </span>
        <span className="shrink-0">
          {generation.concepts.length}{" "}
          {generation.concepts.length === 1 ? "look" : "looks"}
        </span>
      </div>
    </div>
  );
};
