"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { pageVariants, getMotionOrReduced } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface PageMotionWrapperProps {
  children: React.ReactNode;
  className?: string;
}

export const PageMotionWrapper: React.FC<PageMotionWrapperProps> = ({
  children,
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const variants = getMotionOrReduced(pageVariants, !!shouldReduceMotion);

  return (
    <motion.div
      initial="initial"
      animate="animate"
      exit="exit"
      variants={variants}
      className={cn("w-full", className)}
    >
      {children}
    </motion.div>
  );
};
