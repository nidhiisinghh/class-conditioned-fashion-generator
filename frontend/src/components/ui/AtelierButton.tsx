"use client";

import React, { forwardRef } from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

export interface AtelierButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
  variant?:
    | "primary"
    | "espresso"
    | "burgundy"
    | "cocoa"
    | "ivory"
    | "outline"
    | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

export const AtelierButton = forwardRef<HTMLButtonElement, AtelierButtonProps>(
  (
    {
      children,
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-sans font-medium tracking-wide whitespace-nowrap transition-all duration-200 focus-ring disabled:opacity-50 disabled:cursor-not-allowed select-none cursor-pointer rounded-full";

    const variantStyles: Record<NonNullable<AtelierButtonProps["variant"]>, string> = {
      primary:
        "bg-luxury-btn-bg text-luxury-btn-text hover:bg-luxury-btn-hover shadow-hairline",
      espresso:
        "bg-luxury-btn-bg text-luxury-btn-text hover:bg-luxury-btn-hover shadow-atelier",
      burgundy:
        "bg-luxury-burgundy text-luxury-card hover:bg-luxury-espresso shadow-hairline",
      cocoa:
        "bg-luxury-tint text-luxury-espresso border border-luxury-cocoa/30 hover:bg-luxury-parchment/75 shadow-hairline",
      ivory:
        "bg-luxury-ivory text-luxury-espresso border border-luxury-cocoa/30 hover:bg-luxury-sidebar shadow-hairline",
      outline:
        "border border-luxury-cocoa/35 bg-luxury-card/90 text-luxury-espresso hover:bg-luxury-tint/65 hover:border-luxury-burgundy/50",
      ghost: "text-luxury-espresso hover:bg-luxury-tint/60",
    };

    const sizeStyles = {
      sm: "text-xs px-5 py-2.5 gap-2",
      md: "text-xs sm:text-sm px-6 py-2.5 gap-2.5",
      lg: "text-sm sm:text-base px-7 py-3.5 gap-3",
    };

    return (
      <motion.button
        ref={ref}
        whileHover={{ y: disabled || isLoading ? 0 : -1 }}
        whileTap={{ scale: disabled || isLoading ? 1 : 0.98 }}
        disabled={disabled || isLoading}
        className={cn(
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {isLoading && (
          <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin mr-1" />
        )}
        {children}
      </motion.button>
    );
  }
);

AtelierButton.displayName = "AtelierButton";
