"use client";

import React from "react";
import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "./ThemeProvider";

export interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  compact = false,
  className,
}) => {
  const { theme, toggleTheme, mounted } = useTheme();
  const isDark = mounted && theme === "dark";

  return (
    <motion.button
      type="button"
      onClick={toggleTheme}
      whileTap={{ scale: 0.96 }}
      aria-label={isDark ? "Switch to Ivory Daylight mode" : "Switch to Evening Espresso mode"}
      title={isDark ? "Switch to Ivory Daylight mode" : "Switch to Evening Espresso mode"}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full border border-atelier-border bg-luxury-card/95 text-luxury-espresso shadow-hairline transition-colors hover:bg-luxury-tint focus-ring cursor-pointer h-9 sm:h-10 leading-none",
        compact ? "w-9 sm:w-10 p-0" : "px-3.5 sm:px-4 text-xs font-medium",
        className
      )}
    >
      <motion.span
        key={isDark ? "moon" : "sun"}
        initial={{ rotate: -25, scale: 0.75, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="flex h-4 w-4 items-center justify-center text-luxury-burgundy"
      >
        {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </motion.span>
      {!compact && (
        <span className="hidden sm:inline">
          {isDark ? "Evening" : "Daylight"}
        </span>
      )}
    </motion.button>
  );
};
