"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FDFBF7] text-[#2C2420] flex flex-col items-center justify-center p-6 text-center font-sans">
        <h1 className="text-2xl font-semibold mb-2">Studio Application Error</h1>
        <p className="text-xs text-neutral-600 max-w-sm mb-4">
          {error?.message || "A critical error occurred."}
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="px-4 py-2 rounded-full bg-[#581825] text-white text-xs font-semibold"
        >
          Reload Studio
        </button>
      </body>
    </html>
  );
}

