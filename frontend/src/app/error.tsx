"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RotateCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Studio runtime error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-luxury-ivory text-luxury-espresso flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 border border-red-500/25 mb-4 text-red-600">
        <AlertCircle className="h-6 w-6" />
      </div>
      <h1 className="font-editorial text-3xl font-semibold mb-2">
        Something went wrong
      </h1>
      <p className="text-xs text-luxury-cocoa max-w-md mb-6">
        {error?.message || "An unexpected issue occurred while rendering this studio view."}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-2 rounded-full bg-luxury-burgundy text-white px-4 py-2 text-xs font-semibold shadow-hairline hover:opacity-90 transition-opacity cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Try Again</span>
        </button>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card px-4 py-2 text-xs font-semibold text-luxury-espresso hover:bg-luxury-sidebar transition-colors"
        >
          <span>Return Home</span>
        </Link>
      </div>
    </div>
  );
}

