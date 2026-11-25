import type { FashionLookId } from "@/components/landing/FashionArtwork";

/**
 * Auth bypass toggle. Defaults to false (live auth enabled).
 * Set NEXT_PUBLIC_AUTH_DISABLED=true only when offline sandbox mode is explicitly requested.
 */
export const AUTH_DISABLED =
  process.env.NEXT_PUBLIC_AUTH_DISABLED === "true";

export interface StudioVibeOption {
  id: FashionLookId;
  name: string;
  swatchHex: string;
  tagline: string;
}

export const STUDIO_VIBES: StudioVibeOption[] = [
  {
    id: "burgundy-dress",
    name: "Burgundy Silk",
    swatchHex: "#664343",
    tagline: "Soft draped silhouettes & evening silk",
  },
  {
    id: "cocoa-trench",
    name: "Muted Cocoa",
    swatchHex: "#795757",
    tagline: "Airy coats & relaxed morning tailoring",
  },
  {
    id: "espresso-blazer",
    name: "Dark Espresso",
    swatchHex: "#3B3030",
    tagline: "Structured jackets & crisp layering",
  },
  {
    id: "ivory-set",
    name: "Warm Ivory",
    swatchHex: "#FFF0D1",
    tagline: "Effortless linen matching sets",
  },
];

export const DESIGN_FOCUSES = [
  "Everyday Capsule",
  "Dresses & Bridal",
  "Coats & Suiting",
  "Visual Moodboards",
] as const;

export type DesignFocus = (typeof DESIGN_FOCUSES)[number];

