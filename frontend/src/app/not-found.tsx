import Link from "next/link";
import { Sparkles, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-luxury-ivory text-luxury-espresso flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-luxury-tint border border-luxury-burgundy/30 mb-4 shadow-hairline">
        <Sparkles className="h-5 w-5 text-luxury-burgundy" />
      </div>
      <h1 className="font-editorial text-3xl sm:text-4xl font-semibold mb-2">
        Page Not Found
      </h1>
      <p className="text-xs text-luxury-cocoa max-w-sm mb-6">
        The studio look or page you are looking for does not exist or has moved.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card px-4 py-2 text-xs font-semibold text-luxury-espresso shadow-hairline hover:bg-luxury-sidebar transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5 text-luxury-burgundy" />
        <span>Return to Atelier</span>
      </Link>
    </div>
  );
}

