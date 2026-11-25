import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface AtelierInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const AtelierInput = forwardRef<HTMLInputElement, AtelierInputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={id}
            className="block text-xs uppercase tracking-wider font-semibold text-atelier-cocoa"
          >
            {label}
          </label>
        )}
        <input
          id={id}
          ref={ref}
          className={cn(
            "w-full px-3.5 py-2 text-sm bg-atelier-white text-atelier-umber border border-atelier rounded-sm",
            "placeholder:text-atelier-cocoa/40 focus:outline-none focus:border-action-bordeaux focus:ring-1 focus:ring-action-bordeaux/20",
            "transition-colors duration-150 disabled:opacity-50 disabled:bg-atelier-oat/20",
            error && "border-red-600 focus:border-red-600 focus:ring-red-600/20",
            className
          )}
          {...props}
        />
        {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
      </div>
    );
  }
);

AtelierInput.displayName = "AtelierInput";

export interface AtelierTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const AtelierTextarea = forwardRef<
  HTMLTextAreaElement,
  AtelierTextareaProps
>(({ className, label, error, id, ...props }, ref) => {
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs uppercase tracking-wider font-semibold text-atelier-cocoa"
        >
          {label}
        </label>
      )}
      <textarea
        id={id}
        ref={ref}
        className={cn(
          "w-full px-3.5 py-2.5 text-sm bg-atelier-white text-atelier-umber border border-atelier rounded-sm",
          "placeholder:text-atelier-cocoa/40 focus:outline-none focus:border-action-bordeaux focus:ring-1 focus:ring-action-bordeaux/20",
          "transition-colors duration-150 disabled:opacity-50 disabled:bg-atelier-oat/20 resize-none",
          error && "border-red-600 focus:border-red-600 focus:ring-red-600/20",
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
    </div>
  );
});

AtelierTextarea.displayName = "AtelierTextarea";
