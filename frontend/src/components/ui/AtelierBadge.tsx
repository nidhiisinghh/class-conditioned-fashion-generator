import React from "react";
import { cn } from "@/lib/utils";

export interface AtelierBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "ivory" | "cream" | "burgundy" | "cocoa" | "espresso" | "outline";
  size?: "sm" | "md";
}

export const AtelierBadge: React.FC<AtelierBadgeProps> = ({
  children,
  variant = "ivory",
  size = "md",
  className,
  ...props
}) => {
  const variantStyles: Record<NonNullable<AtelierBadgeProps["variant"]>, string> = {
    ivory:
      "bg-luxury-card text-luxury-espresso border border-atelier-border",
    cream:
      "bg-luxury-tint/85 text-luxury-espresso border border-luxury-cocoa/25",
    burgundy:
      "bg-luxury-burgundy-soft text-luxury-burgundy border border-luxury-burgundy/30",
    cocoa:
      "bg-luxury-sidebar text-luxury-cocoa border border-luxury-cocoa/25",
    espresso:
      "bg-luxury-espresso text-luxury-card border border-luxury-espresso",
    outline:
      "bg-transparent text-luxury-cocoa border border-atelier-border",
  };

  const sizeStyles = {
    sm: "text-[11px] px-2.5 py-0.5 tracking-wide font-medium",
    md: "text-xs px-3 py-1 tracking-wide font-medium",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full select-none",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
