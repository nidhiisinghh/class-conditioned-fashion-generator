"use client";

import React, { useCallback, useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Compass,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { Cloth3DResponse, ConceptImage, StructuredBrief, TryOnResponse } from "@/types";
import { api } from "@/lib/api";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { Atelier3DCanvas } from "@/components/dashboard/Atelier3DCanvas";
import { cn } from "@/lib/utils";

interface VirtualFittingModalProps {
  concept: ConceptImage | null;
  brief?: StructuredBrief | null;
  lookIndex?: number;
  onClose: () => void;
}

type FittingMode = "3d_viewer" | "try_on";

interface MannequinPresetItem {
  id: string;
  name: string;
  desc: string;
  tag: string;
}

const PRESET_MANNEQUINS: MannequinPresetItem[] = [
  { id: "editorial_atelier", name: "Runway Editorial", desc: "178cm Runway Standard", tag: "Balanced Drape" },
  { id: "minimalist_tall", name: "Tall Architectural", desc: "182cm Column Silhouette", tag: "Outerwear & Capes" },
  { id: "curvy_couture", name: "Curvy Silhouette", desc: "Hourglass Proportion", tag: "Waist Suppression" },
  { id: "petite_runway", name: "Petite Couture", desc: "165cm Dynamic Posture", tag: "Cropped Balance" },
];

export const VirtualFittingModal: React.FC<VirtualFittingModalProps> = ({
  concept,
  brief,
  lookIndex = 1,
  onClose,
}) => {
  const [activeMode, setActiveMode] = useState<FittingMode>("3d_viewer");

  // 3D Cloth Enabler State
  const [cloth3DData, setCloth3DData] = useState<Cloth3DResponse | null>(null);
  const [currentAngle, setCurrentAngle] = useState<number>(0);

  // Virtual Try-On State
  const [selectedPreset, setSelectedPreset] = useState<string>("editorial_atelier");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [isFitting, setIsFitting] = useState(false);
  const [tryOnError, setTryOnError] = useState<string | null>(null);
  const [tryOnResult, setTryOnResult] = useState<TryOnResponse | null>(null);
  const [splitSliderPos, setSplitSliderPos] = useState<number>(50);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAngleChange = useCallback((deg: number) => {
    setCurrentAngle(deg);
  }, []);

  // Fetch 3D cloth frames
  useEffect(() => {
    if (!concept) {
      setCloth3DData(null);
      setTryOnResult(null);
      setTryOnError(null);
      return;
    }

    let isCancelled = false;

    api
      .getConceptCloth3D(concept.concept_image_id)
      .then((res) => {
        if (!isCancelled) {
          setCloth3DData(res);
        }
      })
      .catch((err) => {
        console.warn("[Weave Fitting] Backend 3D fetch error, using client fallback:", err);
        if (!isCancelled) {
          // Client fallback orbital frames
          setCloth3DData({
            concept_id: concept.concept_image_id,
            look_title: `Look ${lookIndex}: ${concept.predicted_category}`,
            category: concept.predicted_category,
            fabric: brief?.fabric || "Silk Organza",
            angles: [
              { angle: 0, name: "Front View (0°)", image_url: concept.url, notes: "Direct frontal runway perspective" },
              { angle: 90, name: "Side Profile (90°)", image_url: concept.url, notes: "Lateral silhouette curve and sleeve pitch" },
              { angle: 180, name: "Back View (180°)", image_url: concept.url, notes: "Rear spine line and zipper closure" },
              { angle: 270, name: "Lateral Profile (270°)", image_url: concept.url, notes: "Reverse profile perspective" },
            ],
            garment_specs: {
              gsm: 320,
              closure: "Concealed French Zipper",
              seam_allowance: "1.5cm French Seams",
              drape_pitch: "True Bias Grainline",
            },
          });
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [concept, lookIndex, brief]);

  if (!concept) return null;

  // Find active 3D angle image
  const angles = cloth3DData?.angles || [];
  const activeAngleObj = angles.find((a) => a.angle === currentAngle) || angles[0];

  // Handle File Upload for Try-On
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      const url = URL.createObjectURL(file);
      setUploadedPreviewUrl(url);
      setTryOnResult(null);
      setTryOnError(null);
    }
  };

  // Execute Try-On
  const handleExecuteTryOn = async () => {
    setIsFitting(true);
    setTryOnError(null);
    try {
      const res = await api.tryOnConcept(concept.concept_image_id, {
        file: uploadedFile || undefined,
        mannequin_preset: uploadedFile ? undefined : selectedPreset,
      });
      setTryOnResult(res);
      setSplitSliderPos(50);
    } catch (err) {
      console.error("[Weave Fitting] Try-on error:", err);
      setTryOnError(
        err instanceof Error
          ? err.message
          : "Virtual fitting failed. Ensure the backend server is running and try again."
      );
    } finally {
      setIsFitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 lg:p-7 bg-black/60 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl rounded-3xl border border-atelier-border bg-luxury-card shadow-atelier-elevated overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Top Atelier Bar */}
        <div className="flex items-center justify-between border-b border-atelier-border-subtle px-6 py-4 bg-luxury-sidebar/50">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-burgundy-soft border border-luxury-burgundy/25 text-luxury-burgundy">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-editorial text-xl font-semibold text-luxury-espresso">
                  Digital Fitting Room
                </span>
                <span className="rounded-full bg-luxury-card border border-atelier-border px-2.5 py-0.5 text-[10px] font-mono text-luxury-burgundy">
                  Look {lookIndex}
                </span>
              </div>
              <p className="text-[11px] text-luxury-cocoa">
                {concept.predicted_category} · {brief?.fabric || "Silk Organza"}
              </p>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex items-center gap-1 rounded-full border border-atelier-border bg-luxury-card p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveMode("3d_viewer")}
              className={cn(
                "rounded-full px-4 py-1.5 font-medium transition-colors flex items-center gap-1.5",
                activeMode === "3d_viewer"
                  ? "bg-luxury-burgundy text-white shadow-xs"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              )}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>3D Cloth Enabler (WebGL)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode("try_on")}
              className={cn(
                "rounded-full px-4 py-1.5 font-medium transition-colors flex items-center gap-1.5",
                activeMode === "try_on"
                  ? "bg-luxury-burgundy text-white shadow-xs"
                  : "text-luxury-cocoa hover:text-luxury-espresso"
              )}
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Virtual Fitting Room</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-atelier-border bg-luxury-card text-luxury-cocoa hover:text-luxury-espresso hover:border-luxury-burgundy/50 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Main Viewport */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {/* ========================================================= */}
          {/* TAB 1: 3D CLOTH ENABLER & 360° TURNTABLE                   */}
          {/* ========================================================= */}
          {activeMode === "3d_viewer" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Left Stage: Real Interactive Three.js WebGL 3D Canvas */}
              <div className="lg:col-span-7 space-y-4">
                <Atelier3DCanvas
                  garmentName={concept.predicted_category}
                  category={concept.predicted_category}
                  fabricName={brief?.fabric || "Heavy Wool"}
                  colorName={
                    brief?.color ||
                    brief?.concept_colors?.[lookIndex - 1] ||
                    brief?.concept_colors?.[0] ||
                    "Midnight Navy"
                  }
                  isSleeveless={Boolean(
                    brief?.negative_constraints?.some((c) =>
                      c.toLowerCase().includes("sleeve")
                    ) ||
                      brief?.user_description?.toLowerCase().includes("sleeveless")
                  )}
                  gsm={
                    typeof cloth3DData?.garment_specs?.gsm === "number"
                      ? cloth3DData.garment_specs.gsm
                      : undefined
                  }
                  onAngleChange={handleAngleChange}
                />
              </div>

              {/* Right Stage: Technical Construction Breakdown */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl border border-atelier-border bg-luxury-card p-5 space-y-4 shadow-xs">
                  <div className="border-b border-atelier-border-subtle pb-3">
                    <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-luxury-burgundy block">
                      3D Silhouette Physics
                    </span>
                    <h4 className="font-editorial text-2xl text-luxury-espresso mt-1">
                      {cloth3DData?.look_title || "Garment 3D Volume"}
                    </h4>
                  </div>

                  <p className="text-xs text-luxury-cocoa leading-relaxed font-light">
                    {activeAngleObj?.notes ||
                      "Inspect silhouette curvature, sleeve pitch, and waist suppression in 360° orbital balance."}
                  </p>

                  <div className="space-y-2.5 font-mono text-xs">
                    <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/40 p-3 flex items-center justify-between">
                      <span className="text-luxury-cocoa">Textile Weight</span>
                      <span className="font-semibold text-luxury-espresso">
                        {cloth3DData?.garment_specs?.gsm || 320} GSM
                      </span>
                    </div>
                    <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/40 p-3 flex items-center justify-between">
                      <span className="text-luxury-cocoa">Closure System</span>
                      <span className="font-semibold text-luxury-espresso">
                        {cloth3DData?.garment_specs?.closure || "Invisible Back Zipper"}
                      </span>
                    </div>
                    <div className="rounded-xl border border-atelier-border-subtle bg-luxury-sidebar/40 p-3 flex items-center justify-between">
                      <span className="text-luxury-cocoa">Grainline Pitch</span>
                      <span className="font-semibold text-luxury-burgundy">
                        {cloth3DData?.garment_specs?.grainline_pitch || "True Bias Cut"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-luxury-burgundy/30 bg-luxury-burgundy-soft/40 flex items-center justify-between">
                  <div className="text-xs">
                    <span className="font-semibold text-luxury-espresso block">Ready for Fitting?</span>
                    <span className="text-luxury-cocoa text-[11px]">Upload a photo or choose a model.</span>
                  </div>
                  <AtelierButton
                    variant="burgundy"
                    size="sm"
                    onClick={() => setActiveMode("try_on")}
                    className="text-xs uppercase tracking-wider"
                  >
                    <span>Proceed to Try-On</span>
                    <ArrowRight className="h-3 w-3 ml-1" />
                  </AtelierButton>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: PERSONALIZED VIRTUAL TRY-ON                        */}
          {/* ========================================================= */}
          {activeMode === "try_on" && (
            <div className="space-y-6">
              {/* Step 1: Input Selection (Upload Photo OR Preset Mannequin) */}
              {!tryOnResult && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Upload Box */}
                  <div className="lg:col-span-6 space-y-3">
                    <span className="text-xs font-semibold text-luxury-espresso uppercase tracking-wider block">
                      Option A: Upload Your Photo
                    </span>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className={cn(
                        "cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 flex flex-col items-center justify-center min-h-[200px]",
                        uploadedFile
                          ? "border-luxury-burgundy bg-luxury-burgundy-soft/20"
                          : "border-atelier-border hover:border-luxury-burgundy/50 bg-luxury-sidebar/20"
                      )}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handleFileSelect}
                      />
                      {uploadedPreviewUrl ? (
                        <div className="space-y-2">
                          <div className="h-28 w-24 mx-auto rounded-xl overflow-hidden border border-atelier-border shadow-xs">
                            <img src={uploadedPreviewUrl} alt="Upload" className="h-full w-full object-cover" />
                          </div>
                          <span className="text-xs font-semibold text-luxury-espresso block truncate max-w-[200px]">
                            {uploadedFile?.name}
                          </span>
                          <span className="text-[10px] text-luxury-burgundy underline">Click to change</span>
                        </div>
                      ) : (
                        <div className="space-y-2 text-luxury-cocoa">
                          <Camera className="h-8 w-8 mx-auto text-luxury-burgundy" />
                          <span className="text-xs font-semibold text-luxury-espresso block">
                            Drop full-body or portrait photo here
                          </span>
                          <span className="text-[10px] block">PNG, JPG or WebP (Faces & limbs preserved)</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Preset Model Avatars */}
                  <div className="lg:col-span-6 space-y-3">
                    <span className="text-xs font-semibold text-luxury-espresso uppercase tracking-wider block">
                      Option B: Choose Studio Mannequin Profile
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      {PRESET_MANNEQUINS.map((m) => {
                        const isChosen = selectedPreset === m.id && !uploadedFile;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setSelectedPreset(m.id);
                              setUploadedFile(null);
                              setUploadedPreviewUrl(null);
                            }}
                            className={cn(
                              "rounded-2xl border p-3.5 text-left transition-all duration-150",
                              isChosen
                                ? "border-luxury-burgundy bg-luxury-burgundy-soft/40 ring-1 ring-luxury-burgundy/30 shadow-xs"
                                : "border-atelier-border bg-luxury-card hover:border-luxury-cocoa/40"
                            )}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-semibold text-luxury-espresso">{m.name}</span>
                              {isChosen && <Check className="h-3 w-3 text-luxury-burgundy" />}
                            </div>
                            <span className="text-[10px] text-luxury-cocoa block font-mono">{m.desc}</span>
                            <span className="text-[9px] uppercase tracking-wider text-luxury-burgundy font-medium mt-1.5 block">
                              {m.tag}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Action Trigger Button */}
              {!tryOnResult && (
                <div className="space-y-3 pt-2 text-center">
                  {tryOnError && (
                    <div className="mx-auto max-w-md rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-center justify-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{tryOnError}</span>
                    </div>
                  )}
                  <AtelierButton
                    variant="primary"
                    size="lg"
                    isLoading={isFitting}
                    onClick={handleExecuteTryOn}
                    className="uppercase tracking-wider text-xs shadow-atelier"
                  >
                    <span>Fit Garment to Person</span>
                    <Sparkles className="h-4 w-4 ml-2 text-luxury-burgundy" />
                  </AtelierButton>
                </div>
              )}

              {/* Step 2: Interactive Before/After Split-Screen Viewport */}
              {tryOnResult && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-luxury-burgundy px-3 py-1 text-[10px] font-semibold text-white uppercase tracking-widest">
                        Fitted Output
                      </span>
                      <span className="text-xs font-semibold text-luxury-espresso">
                        Fit Confidence: {Math.round(tryOnResult.fit_confidence * 100)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTryOnResult(null)}
                      className="text-xs text-luxury-burgundy font-semibold hover:underline flex items-center gap-1"
                    >
                      <ArrowLeft className="h-3 w-3" /> Try Another Photo
                    </button>
                  </div>

                  {/* Interactive Scrubbable Split-Screen */}
                  <div className="relative aspect-[3/4] max-w-md mx-auto rounded-3xl border border-atelier-border bg-luxury-ivory overflow-hidden shadow-atelier-elevated select-none">
                    {/* Fitted After Image (Full width background) */}
                    <div className="absolute inset-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tryOnResult.fitted_image_url}
                        alt="Fitted Look"
                        className="h-full w-full object-contain"
                      />
                      <span className="absolute bottom-4 right-4 rounded-full bg-luxury-burgundy text-white px-3 py-1 text-[10px] font-semibold uppercase tracking-wider shadow-xs">
                        Wearing Look {lookIndex}
                      </span>
                    </div>

                    {/* Original Before Image (Clipped smoothly via clipPath at any screen size) */}
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        clipPath: `inset(0 ${100 - splitSliderPos}% 0 0)`,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tryOnResult.original_person_url}
                        alt="Original Person"
                        className="h-full w-full object-contain"
                      />
                      <span className="absolute bottom-4 left-4 rounded-full bg-luxury-card/95 border border-atelier-border text-luxury-espresso px-3 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-md shadow-xs">
                        Original Photo
                      </span>
                    </div>

                    {/* Scrubber Line */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-luxury-burgundy cursor-ew-resize z-20 pointer-events-none"
                      style={{ left: `${splitSliderPos}%` }}
                    >
                      <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-7 w-7 rounded-full bg-luxury-card border-2 border-luxury-burgundy shadow-atelier flex items-center justify-center text-luxury-burgundy">
                        <SlidersHorizontal className="h-3 w-3" />
                      </div>
                    </div>

                    {/* Invisible Scrub Input */}
                    <input
                      type="range"
                      min="5"
                      max="95"
                      value={splitSliderPos}
                      onChange={(e) => setSplitSliderPos(Number(e.target.value))}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
                    />
                  </div>

                  <p className="text-center text-xs text-luxury-cocoa font-mono">
                    Drag the center slider left/right to compare drape against the original photo.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

