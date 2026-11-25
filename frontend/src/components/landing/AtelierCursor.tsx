"use client";

import React, { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

export const AtelierCursor: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [cursorType, setCursorType] = useState<"default" | "canvas" | "card">("default");

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const springConfig = { damping: 28, stiffness: 280, mass: 0.4 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  useEffect(() => {
    // Only enable custom cursor on mouse-capable devices
    if (window.matchMedia("(pointer: coarse)").matches) return;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      if (!isVisible) setIsVisible(true);

      const target = e.target as HTMLElement | null;
      if (target?.closest("canvas")) {
        setCursorType("canvas");
      } else if (target?.closest("[data-cursor='card']") || target?.closest("button, a")) {
        setCursorType("card");
      } else {
        setCursorType("default");
      }
    };

    const handleMouseLeave = () => {
      setIsVisible(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [mouseX, mouseY, isVisible]);

  if (!isVisible) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden select-none">
      {/* Outer Smooth Trailing Ring */}
      <motion.div
        style={{
          x: smoothX,
          y: smoothY,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          scale: cursorType === "canvas" ? 2.4 : cursorType === "card" ? 1.6 : 1,
          borderColor:
            cursorType === "canvas"
              ? "rgba(180, 20, 50, 0.85)"
              : cursorType === "card"
              ? "rgba(212, 175, 55, 0.85)"
              : "rgba(100, 100, 110, 0.35)",
        }}
        transition={{ type: "spring", damping: 20, stiffness: 300 }}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed backdrop-blur-xs"
      >
        {cursorType === "canvas" && (
          <span className="text-[7px] font-mono tracking-widest text-luxury-burgundy uppercase font-semibold">
            3D
          </span>
        )}
      </motion.div>

      {/* Center Precise Dot */}
      <motion.div
        style={{
          x: mouseX,
          y: mouseY,
          translateX: "-50%",
          translateY: "-50%",
        }}
        className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy"
      />
    </div>
  );
};

