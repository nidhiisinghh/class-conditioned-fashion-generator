import React from "react";
import { cn } from "@/lib/utils";

export interface AtelierSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  className?: string;
}

export const AtelierSlider: React.FC<AtelierSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  className,
}) => {
  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <div className={cn("w-full space-y-2", className)}>
      <div className="flex justify-between items-center text-xs tracking-wider">
        <span className="font-semibold uppercase text-atelier-cocoa">{label}</span>
        <span className="font-sans font-medium text-atelier-umber">
          {value}
          {unit}
        </span>
      </div>
      <div className="relative flex items-center select-none touch-none w-full h-5">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full h-1.5 bg-atelier-oat rounded-lg appearance-none cursor-pointer accent-action-bordeaux focus:outline-none"
          style={{
            background: `linear-gradient(to right, var(--action-cognac) 0%, var(--action-cognac) ${percentage}%, var(--atelier-oat) ${percentage}%, var(--atelier-oat) 100%)`,
          }}
        />
      </div>
    </div>
  );
};
