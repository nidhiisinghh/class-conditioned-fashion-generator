"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  staggerContainerVariants,
  conceptCardVariants,
  getMotionOrReduced,
} from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface StaggerContainerProps {
  children: React.ReactNode;
  className?: string;
}

export const StaggerContainer: React.FC<StaggerContainerProps> = ({
  children,
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const variants = getMotionOrReduced(
    staggerContainerVariants,
    !!shouldReduceMotion
  );

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={variants}
      className={cn("w-full", className)}
    >
      {children}
    </motion.div>
  );
};

export interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
}

export const StaggerItem: React.FC<StaggerItemProps> = ({
  children,
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const variants = getMotionOrReduced(conceptCardVariants, !!shouldReduceMotion);

  return (
    <motion.div variants={variants} className={cn("w-full", className)}>
      {children}
    </motion.div>
  );
};
