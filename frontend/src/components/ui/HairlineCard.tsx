import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface HairlineCardProps extends React.HTMLAttributes<HTMLDivElement> {
  surface?: "card" | "ivory" | "sidebar" | "tint" | "burgundy" | "espresso";
  elevated?: boolean;
}

export const HairlineCard = forwardRef<HTMLDivElement, HairlineCardProps>(
  (
    {
      children,
      className,
      surface = "card",
      elevated = false,
      ...props
    },
    ref
  ) => {
    const surfaceStyles: Record<NonNullable<HairlineCardProps["surface"]>, string> = {
      card: "bg-luxury-card text-luxury-espresso border-atelier-border",
      ivory: "bg-luxury-ivory text-luxury-espresso border-atelier-border",
      sidebar: "bg-luxury-sidebar text-luxury-espresso border-atelier-border",
      tint: "bg-luxury-tint/75 text-luxury-espresso border-luxury-cocoa/25",
      burgundy:
        "bg-luxury-burgundy-soft text-luxury-espresso border-luxury-burgundy/25",
      espresso:
        "bg-luxury-espresso text-luxury-ivory border-luxury-cocoa/30",
    };

    return (
      <div
        ref={ref}
        className={cn(
          "border rounded-2xl transition-all duration-200",
          surfaceStyles[surface],
          elevated ? "shadow-atelier" : "shadow-hairline",
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

HairlineCard.displayName = "HairlineCard";
