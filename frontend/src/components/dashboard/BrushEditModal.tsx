"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Eraser, Paintbrush, RotateCcw, Sparkles, Undo2, X } from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { ConceptImage } from "@/types";
import { cn } from "@/lib/utils";

interface BrushEditModalProps {
  concept: ConceptImage | null;
  onClose: () => void;
  onApplyEdit: (instruction: string, maskFile: File) => Promise<void>;
  isSubmitting: boolean;
}

const REGION_PRESETS = [
  {
    label: "Collar / Neck",
    x: 256,
    y: 122,
    rx: 68,
    ry: 46,
    hint: "Refine the collar and neckline with softer tailoring",
  },
  {
    label: "Sleeves",
    x: 256,
    y: 205,
    rx: 155,
    ry: 72,
    hint: "Convert the sleeves into short tailored cap sleeves",
  },
  {
    label: "Waist / Belt",
    x: 256,
    y: 265,
    rx: 82,
    ry: 38,
    hint: "Sculpt a cinched waistline with a tonal belt",
  },
  {
    label: "Hemline",
    x: 256,
    y: 410,
    rx: 128,
    ry: 52,
    hint: "Finish the hemline with clean architectural pleats",
  },
];

interface CanvasSnapshot {
  display: ImageData;
  mask: ImageData;
  hasMask: boolean;
}

export const BrushEditModal: React.FC<BrushEditModalProps> = ({
  concept,
  onClose,
  onApplyEdit,
  isSubmitting,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<CanvasSnapshot[]>([]);

  const [isDrawing, setIsDrawing] = useState(false);
  const [toolMode, setToolMode] = useState<"brush" | "eraser">("brush");
  const [brushSize, setBrushSize] = useState(34);
  const [instruction, setInstruction] = useState("");
  const [hasStrokes, setHasStrokes] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null
  );

  const checkMaskHasPixels = useCallback((): boolean => {
    const mCanvas = maskCanvasRef.current;
    if (!mCanvas) return false;
    const mCtx = mCanvas.getContext("2d", { willReadFrequently: true });
    if (!mCtx) return false;
    const data = mCtx.getImageData(0, 0, mCanvas.width, mCanvas.height).data;
    for (let i = 0; i < data.length; i += 16) {
      if (data[i] > 30) return true;
    }
    return false;
  }, []);

  const pushSnapshot = useCallback(() => {
    const dCanvas = displayCanvasRef.current;
    const mCanvas = maskCanvasRef.current;
    if (!dCanvas || !mCanvas) return;
    const dCtx = dCanvas.getContext("2d", { willReadFrequently: true });
    const mCtx = mCanvas.getContext("2d", { willReadFrequently: true });
    if (!dCtx || !mCtx) return;

    historyRef.current = [
      ...historyRef.current.slice(-19),
      {
        display: dCtx.getImageData(0, 0, dCanvas.width, dCanvas.height),
        mask: mCtx.getImageData(0, 0, mCanvas.width, mCanvas.height),
        hasMask: checkMaskHasPixels(),
      },
    ];
    setCanUndo(true);
  }, [checkMaskHasPixels]);

  const handleUndo = () => {
    const snap = historyRef.current.pop();
    if (!snap) return;
    const dCtx = displayCanvasRef.current?.getContext("2d", { willReadFrequently: true });
    const mCtx = maskCanvasRef.current?.getContext("2d", { willReadFrequently: true });
    if (dCtx && mCtx) {
      dCtx.putImageData(snap.display, 0, 0);
      mCtx.putImageData(snap.mask, 0, 0);
    }
    setHasStrokes(snap.hasMask);
    setCanUndo(historyRef.current.length > 0);
  };

  const clearMask = useCallback(() => {
    const dCanvas = displayCanvasRef.current;
    const mCanvas = maskCanvasRef.current;
    if (dCanvas) {
      const dCtx = dCanvas.getContext("2d", { willReadFrequently: true });
      dCtx?.clearRect(0, 0, dCanvas.width, dCanvas.height);
    }
    if (mCanvas) {
      const mCtx = mCanvas.getContext("2d", { willReadFrequently: true });
      if (mCtx) {
        mCtx.fillStyle = "#000000";
        mCtx.fillRect(0, 0, mCanvas.width, mCanvas.height);
      }
    }
    lastPointRef.current = null;
    historyRef.current = [];
    setCanUndo(false);
    setHasStrokes(false);
  }, []);

  useEffect(() => {
    if (concept) {
      clearMask();
      setInstruction("");
      setToolMode("brush");
      setCursorPos(null);
    }
  }, [concept, clearMask]);

  if (!concept) return null;

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      displayX: e.clientX - rect.left,
      displayY: e.clientY - rect.top,
      rectWidth: rect.width,
    };
  };

  const paintSegment = (x: number, y: number, isMove: boolean) => {
    const dCtx = displayCanvasRef.current?.getContext("2d", { willReadFrequently: true });
    const mCtx = maskCanvasRef.current?.getContext("2d", { willReadFrequently: true });
    if (!dCtx || !mCtx) return;

    const prev = isMove && lastPointRef.current ? lastPointRef.current : { x, y };

    // Display layer: opaque solid brush on an opacity-55 canvas prevents dark overlap blotches
    dCtx.save();
    dCtx.globalCompositeOperation =
      toolMode === "eraser" ? "destination-out" : "source-over";
    dCtx.strokeStyle = "#9E3B42";
    dCtx.fillStyle = "#9E3B42";
    dCtx.lineWidth = brushSize;
    dCtx.lineCap = "round";
    dCtx.lineJoin = "round";
    if (isMove) {
      dCtx.beginPath();
      dCtx.moveTo(prev.x, prev.y);
      dCtx.lineTo(x, y);
      dCtx.stroke();
    } else {
      dCtx.beginPath();
      dCtx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      dCtx.fill();
    }
    dCtx.restore();

    // Binary mask layer: white (#FFFFFF) = edit region, black (#000000) = preserve
    mCtx.save();
    const maskColor = toolMode === "eraser" ? "#000000" : "#FFFFFF";
    mCtx.strokeStyle = maskColor;
    mCtx.fillStyle = maskColor;
    mCtx.lineWidth = brushSize;
    mCtx.lineCap = "round";
    mCtx.lineJoin = "round";
    if (isMove) {
      mCtx.beginPath();
      mCtx.moveTo(prev.x, prev.y);
      mCtx.lineTo(x, y);
      mCtx.stroke();
    } else {
      mCtx.beginPath();
      mCtx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      mCtx.fill();
    }
    mCtx.restore();

    lastPointRef.current = { x, y };
  };

  const applyPresetRegion = (preset: (typeof REGION_PRESETS)[number]) => {
    pushSnapshot();
    const dCtx = displayCanvasRef.current?.getContext("2d", { willReadFrequently: true });
    const mCtx = maskCanvasRef.current?.getContext("2d", { willReadFrequently: true });
    if (!dCtx || !mCtx) return;

    dCtx.save();
    dCtx.globalCompositeOperation = "source-over";
    dCtx.fillStyle = "#9E3B42";
    dCtx.beginPath();
    dCtx.ellipse(preset.x, preset.y, preset.rx, preset.ry, 0, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.restore();

    mCtx.fillStyle = "#FFFFFF";
    mCtx.beginPath();
    mCtx.ellipse(preset.x, preset.y, preset.rx, preset.ry, 0, 0, Math.PI * 2);
    mCtx.fill();

    setHasStrokes(true);
    if (!instruction.trim()) {
      setInstruction(preset.hint);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasStrokes || !instruction.trim() || !maskCanvasRef.current) return;
    if (!checkMaskHasPixels()) {
      setHasStrokes(false);
      return;
    }

    const maskFile = await new Promise<File | null>((resolve) => {
      maskCanvasRef.current?.toBlob((blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        resolve(new File([blob], "brush_mask.png", { type: "image/png" }));
      }, "image/png");
    });

    if (!maskFile) return;
    await onApplyEdit(instruction.trim(), maskFile);
  };

  const displayScale = displayCanvasRef.current
    ? displayCanvasRef.current.getBoundingClientRect().width / 512
    : 340 / 512;
  const previewCursorPx = Math.max(8, brushSize * displayScale);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="w-full max-w-3xl rounded-3xl border border-atelier-border bg-luxury-card p-5 sm:p-7 shadow-atelier-elevated max-h-[92vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between pb-4 border-b border-atelier-border-subtle">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy">
                <Paintbrush className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-luxury-espresso leading-none">
                  Brush &amp; Edit a Part
                </h2>
                <p className="text-xs text-luxury-cocoa mt-1">
                  Paint generously over the garment area you want changed (covers the full target piece for seamless blending)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-luxury-cocoa hover:bg-luxury-sidebar hover:text-luxury-espresso"
              aria-label="Close brush modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Image + Canvas Overlay */}
            <div className="md:col-span-6 flex flex-col items-center">
              <div
                onPointerLeave={() => setCursorPos(null)}
                className="relative w-full max-w-[340px] aspect-square rounded-2xl overflow-hidden border border-atelier-border bg-luxury-ivory select-none"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={concept.url}
                  alt="Garment for editing"
                  className="h-full w-full object-cover pointer-events-none"
                />
                <canvas
                  ref={displayCanvasRef}
                  width={512}
                  height={512}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pushSnapshot();
                    const { x, y, displayX, displayY } = getCoords(e);
                    setCursorPos({ x: displayX, y: displayY });
                    setIsDrawing(true);
                    paintSegment(x, y, false);
                    if (toolMode === "brush") setHasStrokes(true);
                  }}
                  onPointerMove={(e) => {
                    const { x, y, displayX, displayY } = getCoords(e);
                    setCursorPos({ x: displayX, y: displayY });
                    if (!isDrawing) return;
                    paintSegment(x, y, true);
                  }}
                  onPointerUp={() => {
                    setIsDrawing(false);
                    lastPointRef.current = null;
                    setHasStrokes(checkMaskHasPixels());
                  }}
                  onPointerCancel={() => {
                    setIsDrawing(false);
                    lastPointRef.current = null;
                  }}
                  className="absolute inset-0 h-full w-full touch-none cursor-none opacity-55"
                />
                {cursorPos && (
                  <div
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm"
                    style={{
                      left: cursorPos.x,
                      top: cursorPos.y,
                      width: previewCursorPx,
                      height: previewCursorPx,
                      borderColor:
                        toolMode === "eraser" ? "#1C1917" : "#FFF0D1",
                      backgroundColor:
                        toolMode === "eraser"
                          ? "rgba(255,255,255,0.35)"
                          : "rgba(158,59,66,0.28)",
                    }}
                  />
                )}
                <canvas
                  ref={maskCanvasRef}
                  width={512}
                  height={512}
                  className="hidden"
                />
              </div>

              {/* Brush / Eraser / Undo Controls */}
              <div className="mt-3 flex w-full max-w-[340px] flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-full border border-atelier-border bg-luxury-ivory p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setToolMode("brush")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-colors",
                        toolMode === "brush"
                          ? "bg-luxury-burgundy text-white"
                          : "text-luxury-cocoa hover:text-luxury-espresso"
                      )}
                    >
                      <Paintbrush className="h-3 w-3" />
                      <span>Brush</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setToolMode("eraser")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-colors",
                        toolMode === "eraser"
                          ? "bg-luxury-espresso text-white"
                          : "text-luxury-cocoa hover:text-luxury-espresso"
                      )}
                    >
                      <Eraser className="h-3 w-3" />
                      <span>Eraser</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={!canUndo}
                      className="inline-flex items-center gap-1 rounded-full border border-atelier-border bg-luxury-ivory px-2.5 py-1 text-xs font-medium text-luxury-espresso hover:bg-luxury-sidebar disabled:opacity-40"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span>Undo</span>
                    </button>
                    <button
                      type="button"
                      onClick={clearMask}
                      className="inline-flex items-center gap-1 rounded-full border border-atelier-border bg-luxury-ivory px-2.5 py-1 text-xs font-medium text-luxury-espresso hover:bg-luxury-sidebar"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-luxury-cocoa">
                  <span>Size</span>
                  <input
                    type="range"
                    min={16}
                    max={72}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full accent-luxury-burgundy"
                  />
                  <span className="font-mono text-[11px] w-8 text-right">
                    {brushSize}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Controls */}
            <form onSubmit={handleSubmit} className="md:col-span-6 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-luxury-burgundy">
                  Quick Area Highlights
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {REGION_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPresetRegion(preset)}
                      className="rounded-full border border-atelier-border bg-luxury-ivory px-3 py-2 text-xs font-medium text-luxury-espresso hover:bg-luxury-sidebar transition-colors"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="brush-instruction"
                  className="block text-xs font-semibold uppercase tracking-wider text-luxury-burgundy"
                >
                  What should change in that spot?
                </label>
                <textarea
                  id="brush-instruction"
                  rows={3}
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  placeholder="e.g. Remove the bow tie and add a clean crisp ivory Mandarin collar..."
                  className="w-full rounded-2xl border border-atelier-border bg-luxury-ivory px-3.5 py-2.5 text-sm text-luxury-espresso placeholder:text-luxury-cocoa/55 focus:outline-none focus:border-luxury-burgundy focus:ring-2 focus:ring-luxury-burgundy/25 resize-none"
                />
                <p className="text-[11px] text-luxury-cocoa">
                  Tip: Paint slightly wider than the detail (e.g. cover the entire bow tie or sleeve) so the model blends surrounding fabric cleanly.
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                <AtelierButton type="button" variant="outline" onClick={onClose}>
                  Cancel
                </AtelierButton>
                <AtelierButton
                  type="submit"
                  variant="primary"
                  isLoading={isSubmitting}
                  disabled={!hasStrokes || !instruction.trim() || isSubmitting}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Apply Spot Edit</span>
                </AtelierButton>
              </div>
            </form>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
