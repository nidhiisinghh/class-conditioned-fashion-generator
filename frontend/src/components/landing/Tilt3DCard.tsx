"use client";

import React, { useRef } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { cn } from "@/lib/utils";

export interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  wrapperClassName?: string;
  intensity?: number;
  glareColor?: string;
}

export const Tilt3DCard: React.FC<Tilt3DCardProps> = ({
  children,
  className,
  wrapperClassName,
  intensity = 10,
  glareColor = "rgba(245, 226, 236, 0.55)",
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 180, damping: 22, mass: 0.6 });
  const rotateY = useSpring(rawRotateY, { stiffness: 180, damping: 22, mass: 0.6 });
  const smoothGlareOpacity = useSpring(glareOpacity, { stiffness: 200, damping: 28 });

  const glareBackground = useMotionTemplate`radial-gradient(360px circle at ${glareX}% ${glareY}%, ${glareColor}, transparent 70%)`;

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    rawRotateY.set((px - 0.5) * intensity * 2);
    rawRotateX.set((0.5 - py) * intensity * 2);
    glareX.set(px * 100);
    glareY.set(py * 100);
    glareOpacity.set(1);
  };

  const handleMouseLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    glareOpacity.set(0);
  };

  return (
    <div className={cn("perspective-1400 w-full h-full", wrapperClassName)}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={
          shouldReduceMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
        }
        className={cn("relative will-change-transform", className)}
      >
        {children}
        {!shouldReduceMotion && (
          <motion.div
            aria-hidden="true"
            style={{
              background: glareBackground,
              opacity: smoothGlareOpacity,
            }}
            className="pointer-events-none absolute inset-0 rounded-[inherit]"
          />
        )}
      </motion.div>
    </div>
  );
};
