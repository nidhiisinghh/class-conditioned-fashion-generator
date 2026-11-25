"use client";

import React, { useEffect, useRef, useState } from "react";
import { Eraser, PenTool, RotateCcw, Sparkles, Upload } from "lucide-react";

interface InlineSketchCanvasProps {
  onAttachSketch: (file: File | null, previewUrl: string | null) => void;
  attachedPreview: string | null;
}

export const InlineSketchCanvas: React.FC<InlineSketchCanvasProps> = ({
  onAttachSketch,
  attachedPreview,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const lastExportedUrlRef = useRef<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokeWidth, setStrokeWidth] = useState<number>(3);
  const [hasDrawn, setHasDrawn] = useState(false);

  const resetPaper = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Keep the exported bitmap pure white so guide crosshairs never leak into ControlNet edges
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    lastExportedUrlRef.current = null;
    setHasDrawn(false);
    onAttachSketch(null, null);
  };

  useEffect(() => {
    if (!attachedPreview) {
      resetPaper();
      return;
    }
    if (attachedPreview === lastExportedUrlRef.current) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min((canvas.width - 16) / img.width, (canvas.height - 16) / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (canvas.width - w) / 2;
      const y = (canvas.height - h) / 2;
      ctx.drawImage(img, x, y, w, h);
      setHasDrawn(true);
    };
    img.src = attachedPreview;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attachedPreview]);

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const scale = Math.min((canvas.width - 16) / img.width, (canvas.height - 16) / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const x = (canvas.width - w) / 2;
        const y = (canvas.height - h) / 2;
        ctx.drawImage(img, x, y, w, h);
        setHasDrawn(true);

        const exportedUrl = canvas.toDataURL("image/png");
        lastExportedUrlRef.current = exportedUrl;
        onAttachSketch(file, exportedUrl);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    if (uploadInputRef.current) uploadInputRef.current.value = "";
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = "#3B3030";
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const exportSketch = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], "silhouette_sketch.png", {
        type: "image/png",
      });
      const url = canvas.toDataURL("image/png");
      lastExportedUrlRef.current = url;
      onAttachSketch(file, url);
    }, "image/png");
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    exportSketch();
  };

  return (
    <div className="rounded-2xl border border-luxury-cocoa/35 bg-luxury-tint/55 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-luxury-espresso">
          <PenTool className="h-3.5 w-3.5 text-luxury-burgundy" />
          <span>Draw a rough silhouette outline</span>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUploadFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-full bg-luxury-card border border-atelier-border px-2.5 py-1 text-[11px] font-medium text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar transition-colors"
          >
            <Upload className="h-3 w-3" />
            <span>Upload Sketch File</span>
          </button>
          {[2, 4, 7].map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setStrokeWidth(w)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                strokeWidth === w
                  ? "bg-luxury-burgundy text-luxury-card border-luxury-burgundy"
                  : "bg-luxury-card text-luxury-cocoa border-atelier-border"
              }`}
            >
              {w === 2 ? "Fine" : w === 4 ? "Medium" : "Bold"}
            </button>
          ))}
          <button
            type="button"
            onClick={resetPaper}
            className="inline-flex items-center gap-1 rounded-full bg-luxury-card border border-atelier-border px-2.5 py-1 text-[11px] font-medium text-luxury-cocoa hover:text-luxury-espresso"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative h-52 w-52 shrink-0 overflow-hidden rounded-2xl border border-atelier-border bg-white shadow-hairline">
          <canvas
            ref={canvasRef}
            width={260}
            height={260}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="h-full w-full touch-none cursor-crosshair bg-white"
          />
          <svg
            viewBox="0 0 260 260"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <line
              x1="130"
              y1="16"
              x2="130"
              y2="244"
              stroke="rgba(121, 87, 87, 0.28)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <line
              x1="64"
              y1="70"
              x2="196"
              y2="70"
              stroke="rgba(121, 87, 87, 0.28)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          </svg>
        </div>

        <div className="flex-1 space-y-2.5 text-xs text-luxury-cocoa">
          <p className="leading-relaxed">
            Upload your pencil drawing or draw directly on the canvas. Weave processes your sketch through <strong>ControlNet Scribble</strong> to structurally enforce the exact silhouette, neckline, and bow wings.
          </p>
          {attachedPreview ? (
            <div className="inline-flex items-center gap-2 rounded-full bg-luxury-burgundy-soft px-3 py-1.5 text-luxury-burgundy font-medium">
              <Sparkles className="h-3.5 w-3.5 text-luxury-burgundy" />
              <span>Outline sketch active (ControlNet)</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-[11px] text-luxury-cocoa">
              <Eraser className="h-3.5 w-3.5" />
              <span>Draw on the pad or upload a pencil sketch</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

