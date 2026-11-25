import { Variants, Transition } from "framer-motion";

/**
 * Weave Atelier - Centralized Motion & Spring Architecture
 * Provides purposeful, museum-grade springs and instant-reduced-motion fallbacks.
 */

// Luxury physics spring transitions
export const atelierSpring: Transition = {
  type: "spring",
  stiffness: 160,
  damping: 24,
  mass: 0.9,
};

export const snappySpring: Transition = {
  type: "spring",
  stiffness: 240,
  damping: 26,
};

export const gentleEase: Transition = {
  duration: 0.45,
  ease: [0.22, 1, 0.36, 1], // Cubic bezier for quiet luxury editorial glide
};

// Page and panel transitions
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: gentleEase,
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.2 },
  },
};

// Drawer / Sheet sliding motion (left & right workstation panels on mobile)
export const slideLeftSheetVariants: Variants = {
  closed: { x: "-100%", opacity: 0, transition: atelierSpring },
  open: { x: 0, opacity: 1, transition: atelierSpring },
};

export const slideRightSheetVariants: Variants = {
  closed: { x: "100%", opacity: 0, transition: atelierSpring },
  open: { x: 0, opacity: 1, transition: atelierSpring },
};

// Stagger container for concept runway grid
export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.05,
    },
  },
};

// Individual concept card entrance
export const conceptCardVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: atelierSpring,
  },
};

// Fade & gentle scale for overlays / modals
export const modalOverlayVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.25 } },
  exit: { opacity: 0, transition: { duration: 0.18 } },
};

export const modalContentVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: { opacity: 1, scale: 1, y: 0, transition: atelierSpring },
  exit: { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.15 } },
};

// Textile weave indeterminate shimmer animation
export const textileShimmerVariants: Variants = {
  initial: { x: "-100%" },
  animate: {
    x: "100%",
    transition: {
      repeat: Infinity,
      duration: 1.8,
      ease: "easeInOut",
    },
  },
};

/**
 * Helper to produce instantaneous fallback transitions when prefers-reduced-motion is active.
 */
export function getMotionOrReduced<T extends Variants>(variants: T, shouldReduce: boolean): Variants {
  if (!shouldReduce) return variants;

  const reduced: Variants = {};
  for (const key of Object.keys(variants)) {
    reduced[key] = {
      opacity: key === "hidden" || key === "closed" ? 0 : 1,
      x: 0,
      y: 0,
      scale: 1,
      transition: { duration: 0 },
    };
  }
  return reduced;
}
