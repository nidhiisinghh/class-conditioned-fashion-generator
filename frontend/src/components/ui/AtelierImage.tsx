"use client";

import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export interface AtelierImageProps {
  src: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
  fill?: boolean;
  aspectRatio?: string;
  onLoad?: () => void;
}

export const AtelierImage: React.FC<AtelierImageProps> = ({
  src,
  alt,
  className,
  priority = false,
  aspectRatio = "aspect-[4/5]",
  onLoad,
}) => {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
  }, [src]);

  // Keep /media/... relative so Next.js rewrites proxy seamlessly
  const normalizedSrc = src;

  const handleLoaded = () => {
    setIsLoaded(true);
    onLoad?.();
  };

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-luxury-sidebar/55 select-none",
        aspectRatio,
        className
      )}
    >
      {!isLoaded && (
        <div className="absolute inset-0 z-10 overflow-hidden bg-luxury-sidebar/50">
          <motion.div
            className="w-full h-full bg-gradient-to-r from-transparent via-luxury-card/75 to-transparent"
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{
              repeat: Infinity,
              duration: 1.6,
              ease: "easeInOut",
            }}
          />
        </div>
      )}

      {/* Generated fashion imagery rendered cleanly with zero color overlays or filters */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={normalizedSrc}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        onLoad={handleLoaded}
        onError={handleLoaded}
        className={cn(
          "w-full h-full object-cover transition-opacity duration-300",
          isLoaded ? "opacity-100" : "opacity-0"
        )}
      />
    </div>
  );
};
