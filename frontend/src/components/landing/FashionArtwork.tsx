"use client";

import React, { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type FashionLookId =
  | "burgundy-dress"
  | "cocoa-trench"
  | "espresso-blazer"
  | "ivory-set";

interface GarmentArtworkProps {
  look: FashionLookId;
  variant?: "primary" | "Sleeveless" | "cropped" | "evening";
  showSketchOverlay?: boolean;
  className?: string;
}

export const GarmentArtwork: React.FC<GarmentArtworkProps> = ({
  look,
  variant = "primary",
  showSketchOverlay = false,
  className,
}) => {
  const uid = useId().replace(/:/g, "");
  const shouldReduceMotion = useReducedMotion();
  const isSleeveless = variant === "Sleeveless";

  const configs: Record<
    FashionLookId,
    {
      backdropTop: string;
      backdropBottom: string;
      fabricMain: string;
      fabricShadow: string;
      fabricAccent: string;
      trimColor: string;
    }
  > = {
    "burgundy-dress": {
      backdropTop: "#FFFAF0",
      backdropBottom: "#F5E5CC",
      fabricMain: "#664343",
      fabricShadow: "#4F3131",
      fabricAccent: "#FFF0D1",
      trimColor: "#3B3030",
    },
    "cocoa-trench": {
      backdropTop: "#FFFAF0",
      backdropBottom: "#F5E5CC",
      fabricMain: "#795757",
      fabricShadow: "#664343",
      fabricAccent: "#FFF0D1",
      trimColor: "#3B3030",
    },
    "espresso-blazer": {
      backdropTop: "#FFF0D1",
      backdropBottom: "#F5E5CC",
      fabricMain: "#3B3030",
      fabricShadow: "#282020",
      fabricAccent: "#F5E5CC",
      trimColor: "#3B3030",
    },
    "ivory-set": {
      backdropTop: "#F5E5CC",
      backdropBottom: "#FFFAF0",
      fabricMain: "#FFF0D1",
      fabricShadow: "#E5D2B5",
      fabricAccent: "#664343",
      trimColor: "#3B3030",
    },
  };

  const normalizedLook: FashionLookId =
    look in configs ? look : "burgundy-dress";
  const c = configs[normalizedLook];

  return (
    <div
      className={cn(
        "relative w-full h-full overflow-hidden rounded-2xl select-none",
        className
      )}
    >
      <svg
        viewBox="0 0 320 400"
        className="w-full h-full block"
        role="img"
        aria-label={`Fashion illustration for ${look}`}
      >
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={c.backdropTop} />
            <stop offset="100%" stopColor={c.backdropBottom} />
          </linearGradient>
          <linearGradient id={`garment-${uid}`} x1="0%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor={c.fabricMain} />
            <stop offset="65%" stopColor={c.fabricMain} />
            <stop offset="100%" stopColor={c.fabricShadow} />
          </linearGradient>
          <radialGradient id={`halo-${uid}`} cx="50%" cy="42%" r="46%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft Studio Canvas Background */}
        <rect width="320" height="400" fill={`url(#bg-${uid})`} />

        {/* Organic Arch & Studio Halo */}
        <ellipse cx="160" cy="195" rx="115" ry="145" fill={`url(#halo-${uid})`} />
        <path
          d="M 55 360 L 55 155 C 55 82 265 82 265 155 L 265 360 Z"
          fill="none"
          stroke={c.trimColor}
          strokeOpacity="0.1"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        {/* Dressmaker Form Neck Stand */}
        <path
          d="M 150 56 L 150 74 Q 160 80 170 74 L 170 56 Z"
          fill={c.fabricAccent}
          opacity="0.7"
        />
        <line
          x1="160"
          y1="38"
          x2="160"
          y2="56"
          stroke={c.trimColor}
          strokeWidth="2"
          strokeOpacity="0.45"
        />
        <circle cx="160" cy="36" r="5" fill={c.trimColor} opacity="0.55" />

        {/* Silhouette variations */}
        {normalizedLook === "burgundy-dress" && (
          <g>
            {/* Optional Flowing Sleeves */}
            {!isSleeveless && (
              <>
                <path
                  d="M 122 86 C 95 92 84 148 92 204 L 114 198 C 110 156 116 118 126 104 Z"
                  fill={`url(#garment-${uid})`}
                  stroke={c.trimColor}
                  strokeWidth="1.5"
                  strokeOpacity="0.5"
                />
                <path
                  d="M 198 86 C 225 92 236 148 228 204 L 206 198 C 210 156 204 118 194 104 Z"
                  fill={`url(#garment-${uid})`}
                  stroke={c.trimColor}
                  strokeWidth="1.5"
                  strokeOpacity="0.5"
                />
              </>
            )}

            {/* Wrap Bodice */}
            <path
              d="M 122 86 Q 160 98 198 86 L 186 172 Q 160 178 134 172 Z"
              fill={`url(#garment-${uid})`}
              stroke={c.trimColor}
              strokeWidth="1.6"
              strokeOpacity="0.6"
            />
            {/* Wrap V-Neck Fold */}
            <path
              d="M 136 86 L 164 148 L 190 88"
              fill="none"
              stroke={c.trimColor}
              strokeWidth="1.5"
              strokeOpacity="0.55"
            />

            {/* Pleated A-Line Skirt */}
            <path
              d="M 134 172 L 88 338 Q 160 356 234 338 L 186 172 Z"
              fill={`url(#garment-${uid})`}
              stroke={c.trimColor}
              strokeWidth="1.6"
              strokeOpacity="0.6"
            />
            {/* Drape folds */}
            <path
              d="M 145 178 L 122 338 M 162 178 L 160 344 M 176 178 L 198 336"
              fill="none"
              stroke={c.trimColor}
              strokeWidth="1"
              strokeOpacity="0.25"
            />
            {/* Silk Waist Ribbon */}
            <rect
              x="130"
              y="165"
              width="60"
              height="12"
              rx="4"
              fill={c.fabricAccent}
              stroke={c.trimColor}
              strokeWidth="1.2"
              strokeOpacity="0.5"
            />
            <path
              d="M 178 175 L 194 226 L 184 230 L 172 177"
              fill={c.fabricAccent}
              stroke={c.trimColor}
              strokeWidth="1"
              strokeOpacity="0.45"
            />
          </g>
        )}

        {normalizedLook === "cocoa-trench" && (
          <g>
            {/* Outer Sleeves */}
            {!isSleeveless && (
              <>
                <path
                  d="M 112 88 L 78 214 L 104 220 L 126 122 Z"
                  fill={`url(#garment-${uid})`}
                  stroke={c.trimColor}
                  strokeWidth="1.6"
                  strokeOpacity="0.55"
                />
                <path
                  d="M 208 88 L 242 214 L 216 220 L 194 122 Z"
                  fill={`url(#garment-${uid})`}
                  stroke={c.trimColor}
                  strokeWidth="1.6"
                  strokeOpacity="0.55"
                />
              </>
            )}

            {/* Ivory Under-Trousers peeking below coat */}
            <path
              d="M 130 318 L 124 362 L 154 362 L 158 318 Z"
              fill="#FFF0D1"
              stroke={c.trimColor}
              strokeWidth="1.3"
              strokeOpacity="0.45"
            />
            <path
              d="M 162 318 L 166 362 L 196 362 L 190 318 Z"
              fill="#FFF0D1"
              stroke={c.trimColor}
              strokeWidth="1.3"
              strokeOpacity="0.45"
            />

            {/* Belted Trench Coat Body */}
            <path
              d="M 112 88 Q 160 80 208 88 L 222 322 Q 160 332 98 322 Z"
              fill={`url(#garment-${uid})`}
              stroke={c.trimColor}
              strokeWidth="1.6"
              strokeOpacity="0.6"
            />
            {/* Double-breasted Lapels */}
            <path
              d="M 134 86 L 160 144 L 122 132 Z M 186 86 L 160 144 L 198 132 Z"
              fill={c.fabricShadow}
              fillOpacity="0.55"
              stroke={c.trimColor}
              strokeWidth="1.2"
              strokeOpacity="0.5"
            />
            {/* Buttons */}
            {[155, 198, 224].map((yPos) => (
              <React.Fragment key={yPos}>
                <circle cx="146" cy={yPos} r="3.5" fill={c.trimColor} opacity="0.55" />
                <circle cx="174" cy={yPos} r="3.5" fill={c.trimColor} opacity="0.55" />
              </React.Fragment>
            ))}
            {/* Ivory Fabric Belt */}
            <rect
              x="114"
              y="172"
              width="92"
              height="13"
              rx="4"
              fill={c.fabricAccent}
              stroke={c.trimColor}
              strokeWidth="1.2"
              strokeOpacity="0.5"
            />
            <rect
              x="153"
              y="170"
              width="14"
              height="17"
              rx="3"
              fill="none"
              stroke={c.trimColor}
              strokeWidth="1.6"
              strokeOpacity="0.7"
            />
          </g>
        )}

        {normalizedLook === "espresso-blazer" && (
          <g>
            {/* Flowing Cream Skirt / Wide Trousers Underneath */}
            <path
              d="M 118 228 L 96 356 L 224 356 L 202 228 Z"
              fill="#FFF0D1"
              stroke={c.trimColor}
              strokeWidth="1.4"
              strokeOpacity="0.45"
            />
            {/* Center pleat */}
            <line
              x1="160"
              y1="242"
              x2="160"
              y2="354"
              stroke={c.trimColor}
              strokeWidth="1"
              strokeOpacity="0.2"
            />

            {/* Structured Sleeves */}
            {!isSleeveless && (
              <>
                <path
                  d="M 108 90 L 82 212 L 106 216 L 122 126 Z"
                  fill={`url(#garment-${uid})`}
                  stroke={c.trimColor}
                  strokeWidth="1.6"
                  strokeOpacity="0.6"
                />
                <path
                  d="M 212 90 L 238 212 L 214 216 L 198 126 Z"
                  fill={`url(#garment-${uid})`}
                  stroke={c.trimColor}
                  strokeWidth="1.6"
                  strokeOpacity="0.6"
                />
              </>
            )}

            {/* Tailored Jacket */}
            <path
              d="M 108 90 Q 160 80 212 90 L 202 246 Q 160 256 118 246 Z"
              fill={`url(#garment-${uid})`}
              stroke={c.trimColor}
              strokeWidth="1.7"
              strokeOpacity="0.65"
            />
            {/* Cream Silk Blouse V */}
            <path
              d="M 136 86 L 160 158 L 184 86 Z"
              fill="#FFFAF0"
              stroke={c.trimColor}
              strokeWidth="1.2"
              strokeOpacity="0.45"
            />
            {/* Peak Lapels */}
            <path
              d="M 136 86 L 160 162 L 124 140 Z M 184 86 L 160 162 L 196 140 Z"
              fill={c.fabricShadow}
              stroke={c.trimColor}
              strokeWidth="1.2"
              strokeOpacity="0.55"
            />
            {/* Pocket & Pearl Buttons */}
            <rect
              x="126"
              y="188"
              width="24"
              height="6"
              rx="2"
              fill={c.fabricShadow}
              stroke={c.trimColor}
              strokeWidth="1"
              strokeOpacity="0.45"
            />
            <rect
              x="170"
              y="188"
              width="24"
              height="6"
              rx="2"
              fill={c.fabricShadow}
              stroke={c.trimColor}
              strokeWidth="1"
              strokeOpacity="0.45"
            />
            <circle cx="160" cy="176" r="4" fill="#FFF0D1" stroke={c.trimColor} strokeWidth="1.2" />
            <circle cx="160" cy="204" r="4" fill="#FFF0D1" stroke={c.trimColor} strokeWidth="1.2" />
          </g>
        )}

        {normalizedLook === "ivory-set" && (
          <g>
            {/* Sleeves */}
            {!isSleeveless && (
              <>
                <path
                  d="M 120 90 L 92 178 L 114 182 L 128 118 Z"
                  fill={`url(#garment-${uid})`}
                  stroke={c.trimColor}
                  strokeWidth="1.5"
                  strokeOpacity="0.55"
                />
                <path
                  d="M 200 90 L 228 178 L 206 182 L 192 118 Z"
                  fill={`url(#garment-${uid})`}
                  stroke={c.trimColor}
                  strokeWidth="1.5"
                  strokeOpacity="0.55"
                />
              </>
            )}
            {/* Cropped Boxy Top */}
            <path
              d="M 120 90 Q 160 84 200 90 L 204 182 Q 160 188 116 182 Z"
              fill={`url(#garment-${uid})`}
              stroke={c.trimColor}
              strokeWidth="1.5"
              strokeOpacity="0.6"
            />
            {/* Wide-leg Flowing Skirt/Trouser Set */}
            <path
              d="M 118 192 L 94 348 L 154 348 L 160 236 L 166 348 L 226 348 L 202 192 Z"
              fill={`url(#garment-${uid})`}
              stroke={c.trimColor}
              strokeWidth="1.5"
              strokeOpacity="0.6"
            />
            {/* Burgundy Waistband */}
            <rect
              x="118"
              y="188"
              width="84"
              height="10"
              rx="3"
              fill={c.fabricAccent}
              stroke={c.trimColor}
              strokeWidth="1.2"
              strokeOpacity="0.5"
            />
          </g>
        )}

        {/* Optional Animated Dressmaker Pencil Sketch Guide Overlay */}
        {showSketchOverlay && (
          <g>
            <motion.path
              d="M 114 82 Q 160 72 206 82 L 240 345 Q 160 364 80 345 Z"
              fill="none"
              stroke="#795757"
              strokeWidth="2"
              strokeDasharray="6 5"
              initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.1, ease: "easeInOut" }}
            />
            <motion.path
              d="M 92 168 L 228 168"
              fill="none"
              stroke="#664343"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.7, delay: 0.25 }}
            />
          </g>
        )}
      </svg>
    </div>
  );
};

export const PaletteFourSwatch: React.FC<{ className?: string }> = ({
  className,
}) => {
  const swatches = [
    { name: "Warm Ivory", hex: "#FFF0D1", textDark: true },
    { name: "Muted Cocoa", hex: "#795757", textDark: false },
    { name: "Burgundy Brown", hex: "#664343", textDark: false },
    { name: "Dark Espresso", hex: "#3B3030", textDark: false },
  ];

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-atelier-border shadow-hairline bg-luxury-card",
        className
      )}
    >
      {swatches.map((band) => (
        <div
          key={band.name}
          style={{ backgroundColor: band.hex }}
          className="px-3 py-1.5 flex items-center justify-between text-[10px] font-medium tracking-wide"
        >
          <span className={band.textDark ? "text-[#3B3030]" : "text-[#FFFAF0]"}>
            {band.name}
          </span>
        </div>
      ))}
    </div>
  );
};

