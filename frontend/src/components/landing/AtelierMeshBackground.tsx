"use client";

import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export const AtelierMeshBackground: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();
  const [mousePos, setMousePos] = useState({ x: 50, y: 30 });

  useEffect(() => {
    if (shouldReduceMotion) return;
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      setMousePos({ x, y });
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [shouldReduceMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* 1. Living Multi-Point Silk Mesh Gradients */}
      <div className="absolute inset-0 opacity-80 dark:opacity-60 transition-opacity duration-700">
        {/* Grand Cru Burgundy Ambient Bloom */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, 30, -20, 0],
                  y: [0, -25, 20, 0],
                  scale: [1, 1.1, 0.95, 1],
                }
          }
          transition={{ duration: 24, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-32 right-1/4 h-[650px] w-[650px] rounded-full blur-[140px]"
          style={{
            background:
              "radial-gradient(circle, rgba(210, 140, 140, 0.36) 0%, rgba(185, 105, 105, 0.22) 45%, transparent 75%)",
          }}
        />

        {/* Warm Champagne Amber Radiance */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, -35, 25, 0],
                  y: [0, 30, -20, 0],
                  scale: [1, 0.95, 1.08, 1],
                }
          }
          transition={{ duration: 28, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/3 -left-28 h-[700px] w-[700px] rounded-full blur-[150px]"
          style={{
            background:
              "radial-gradient(circle, rgba(230, 185, 105, 0.34) 0%, rgba(212, 175, 55, 0.18) 50%, transparent 75%)",
          }}
        />

        {/* Velvet Cocoa Deep Drape Floor */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, 25, -30, 0],
                  y: [0, -20, 25, 0],
                  scale: [1, 1.05, 0.98, 1],
                }
          }
          transition={{ duration: 32, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-36 right-1/3 h-[750px] w-[750px] rounded-full blur-[160px]"
          style={{
            background:
              "radial-gradient(circle, rgba(160, 115, 115, 0.25) 0%, rgba(121, 87, 87, 0.16) 50%, transparent 75%)",
          }}
        />

        {/* Interactive Subtle Cursor Luminescence */}
        <div
          className="absolute h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px] transition-all duration-500 ease-out opacity-40 dark:opacity-25"
          style={{
            left: `${mousePos.x}%`,
            top: `${mousePos.y}%`,
            background:
              "radial-gradient(circle, rgba(235, 185, 110, 0.32) 0%, rgba(185, 131, 131, 0.15) 45%, transparent 70%)",
          }}
        />
      </div>

      {/* 2. Architectural Textile Warp & Weft Lattice Grid */}
      <div
        className="absolute inset-0 opacity-[0.05] dark:opacity-[0.07] text-[#3B3030] dark:text-[#FFF0D1]"
        style={{
          backgroundImage: `
            linear-gradient(to right, currentColor 1px, transparent 1px),
            linear-gradient(to bottom, currentColor 1px, transparent 1px)
          `,
          backgroundSize: "36px 36px",
          maskImage:
            "radial-gradient(ellipse 90% 80% at 50% 50%, black 40%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 90% 80% at 50% 50%, black 40%, transparent 100%)",
        }}
      />

      {/* 3. Subtle Archival Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 0%, rgba(28, 22, 22, 0.18) 100%)",
        }}
      />
    </div>
  );
};

