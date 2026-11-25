"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Palette,
  Sparkles,
  User as UserIcon,
  Wand2,
} from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { AtelierBadge } from "@/components/ui/AtelierBadge";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { AtelierMeshBackground } from "@/components/landing/AtelierMeshBackground";
import {
  FashionLookId,
  GarmentArtwork,
  PaletteFourSwatch,
} from "@/components/landing/FashionArtwork";
import { Tilt3DCard } from "@/components/landing/Tilt3DCard";
import {
  AUTH_DISABLED,
  DESIGN_FOCUSES,
  STUDIO_VIBES,
} from "@/lib/authConfig";
import { useAuthStore } from "@/stores/authStore";

interface InteractiveFashionAuthProps {
  initialMode: "login" | "signup";
}

export const InteractiveFashionAuth: React.FC<InteractiveFashionAuthProps> = ({
  initialMode,
}) => {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { isAuthenticated, login, signup, enterPreviewStudio, isLoading, error, clearError } =
    useAuthStore();

  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);

  const [selectedVibe, setSelectedVibe] = useState<FashionLookId>("burgundy-dress");
  const [selectedFocus, setSelectedFocus] = useState<string>(DESIGN_FOCUSES[0]);
  const [enteringSuccess, setEnteringSuccess] = useState(false);

  useEffect(() => {
    if (isAuthenticated && !enteringSuccess) {
      const searchRedirect = typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("redirect")
        : null;
      const targetRoute = searchRedirect && searchRedirect.startsWith("/") ? searchRedirect : "/dashboard";
      router.replace(targetRoute);
    }
  }, [isAuthenticated, enteringSuccess, router]);

  const activeVibeObj =
    STUDIO_VIBES.find((v) => v.id === selectedVibe) || STUDIO_VIBES[0];

  const switchMode = (next: "login" | "signup") => {
    clearError();
    setMode(next);
    if (typeof window !== "undefined") {
      window.history.replaceState(
        null,
        "",
        next === "login" ? "/login" : "/signup"
      );
    }
  };

  const handleFillSample = () => {
    clearError();
    if (mode === "signup") {
      setDisplayName("Maya Lin");
    }
    setEmail("maya@weave.studio");
    setPassword("atelierstudio26");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    const searchRedirect = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("redirect")
      : null;
    const targetRoute = searchRedirect && searchRedirect.startsWith("/") ? searchRedirect : "/dashboard";

    if (!email.trim() || !email.includes("@")) {
      useAuthStore.setState({ error: "Please enter a valid email address." });
      return;
    }
    if (!password || password.length < 6) {
      useAuthStore.setState({ error: "Password must be at least 6 characters long." });
      return;
    }
    if (mode === "signup" && !displayName.trim()) {
      useAuthStore.setState({ error: "Please provide your name for your studio pass." });
      return;
    }

    const prefs = {
      studio_vibe: selectedVibe,
      design_focus: selectedFocus,
    };

    try {
      if (mode === "signup") {
        await signup(
          {
            display_name: displayName.trim(),
            email: email.trim(),
            password: password,
          },
          prefs
        );
      } else {
        await login(
          {
            email: email.trim(),
            password: password,
          },
          prefs
        );
      }
      setEnteringSuccess(true);
      setTimeout(() => {
        router.push(targetRoute);
      }, 420);
    } catch {
      // Handled inside authStore when live authentication is active
    }
  };

  const handleSkipAuth = () => {
    const searchRedirect = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("redirect")
      : null;
    const targetRoute = searchRedirect && searchRedirect.startsWith("/") ? searchRedirect : "/dashboard";

    enterPreviewStudio(displayName || undefined, {
      studio_vibe: selectedVibe,
      design_focus: selectedFocus,
    });
    setEnteringSuccess(true);
    setTimeout(() => {
      router.push(targetRoute);
    }, 280);
  };

  const derivedPassName =
    displayName.trim() ||
    (email.includes("@") ? email.split("@")[0] : email.trim()) ||
    "Your Studio";

  const privacyCurtainActive = isPasswordFocused && !showPassword;

  return (
    <div className="relative min-h-screen lg:h-screen lg:max-h-screen bg-luxury-ivory text-luxury-espresso overflow-x-hidden lg:overflow-hidden flex flex-col justify-between selection:bg-luxury-burgundy selection:text-luxury-card">
      {/* Living Atelier Mesh Background & Multi-Point Silk Gradients */}
      <AtelierMeshBackground />

      {/* Atmospheric Stage Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      >
        {/* Left Stage Spotlight (Grand Cru Burgundy Bloom) */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, 25, -20, 0],
                  y: [0, -20, 20, 0],
                  scale: [1, 1.08, 0.95, 1],
                }
          }
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/4 -left-20 w-[640px] h-[640px] rounded-full blur-[130px] opacity-75 dark:opacity-55"
          style={{
            background:
              "radial-gradient(circle, rgba(185, 131, 131, 0.48) 0%, rgba(102, 67, 67, 0.22) 45%, transparent 72%)",
          }}
        />

        {/* Right Auth Card Spotlight (Warm Champagne Gold Bloom) */}
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, -25, 20, 0],
                  y: [0, 20, -15, 0],
                  scale: [1, 0.95, 1.06, 1],
                }
          }
          transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-10 -right-20 w-[680px] h-[680px] rounded-full blur-[140px] opacity-65 dark:opacity-45"
          style={{
            background:
              "radial-gradient(circle, rgba(255, 240, 209, 0.52) 0%, rgba(212, 175, 55, 0.20) 50%, transparent 75%)",
          }}
        />

        {/* Center Grounding Salon Floor Vignette */}
        <div
          className="absolute bottom-0 inset-x-0 h-40 opacity-40 dark:opacity-65"
          style={{
            background:
              "linear-gradient(to top, rgba(28, 22, 22, 0.45) 0%, transparent 100%)",
          }}
        />
      </div>

      {/* Top Header - Haute Atelier Architectural Bar */}
      <header className="relative z-20 w-full border-b border-atelier-border/60 bg-luxury-ivory/85 backdrop-blur-xl shadow-[0_1px_16px_rgba(59,48,48,0.04)] shrink-0 transition-colors duration-300">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 sm:px-8 lg:px-12 py-3">
          {/* Left: Official Atelier Brand Identity */}
          <Link
            href="/"
            className="group flex items-center gap-3 shrink-0 select-none cursor-pointer"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-luxury-tint/80 border border-luxury-burgundy/25 shadow-hairline transition-all duration-300 group-hover:scale-105 group-hover:border-luxury-burgundy/50">
              <Sparkles className="h-4 w-4 text-luxury-burgundy transition-transform duration-300 group-hover:rotate-12" />
            </span>
            <div className="flex flex-col">
              <span className="font-editorial text-xl sm:text-2xl font-semibold tracking-[0.22em] text-luxury-espresso uppercase leading-none transition-colors group-hover:text-luxury-burgundy">
                W E A V E
              </span>
              <span className="text-[9px] uppercase tracking-[0.26em] text-luxury-cocoa/90 font-mono mt-0.5">
                Digital Fashion Studio
              </span>
            </div>
          </Link>

          {/* Right: Thoughtfully-Spaced Utility Suite */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            {/* Back to Presentation Button */}
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-card/90 px-3.5 sm:px-4 py-1.5 text-xs font-medium text-luxury-espresso shadow-hairline transition-all duration-200 hover:bg-luxury-sidebar hover:border-luxury-burgundy/40"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-luxury-burgundy transition-transform duration-200 group-hover:-translate-x-0.5" />
              <span className="hidden sm:inline">Back to Atelier</span>
              <span className="sm:hidden">Back</span>
            </Link>

            {AUTH_DISABLED && (
              <>
                <div className="hidden md:block h-4 w-px bg-atelier-border/80" />
                <span className="hidden md:inline-flex items-center gap-2 rounded-full border border-atelier-border/80 bg-luxury-sidebar/80 px-3 py-1.5 text-[11px] font-medium text-luxury-espresso/90 tracking-wide shadow-hairline">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Open Preview · Instant Studio</span>
                </span>
              </>
            )}

            <div className="h-4 w-px bg-atelier-border/80" />

            {/* Dark / Light Luxury Mode Toggle */}
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Aligned Two-Column Studio Grid - Fits Viewport Comfortably */}
      <main className="relative z-10 flex-1 mx-auto flex w-full max-w-7xl items-center px-4 sm:px-8 lg:px-12 py-2 lg:py-3 min-h-0">
        <div className="grid w-full grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
          {/* LEFT STAGE: Balanced 3D Interactive Member Card */}
          <div className="lg:col-span-6 min-w-0 order-2 lg:order-1 flex flex-col gap-3 lg:gap-3.5">
            <div className="space-y-1">
              <AtelierBadge variant="burgundy">
                <Sparkles className="h-3 w-3" />
                <span className="text-[11px]">Interactive Studio Pass</span>
              </AtelierBadge>
              <h2 className="font-editorial text-2xl lg:text-3xl font-medium text-luxury-espresso leading-snug">
                Watch your space{" "}
                <span className="italic text-luxury-burgundy">
                  adapt to your style.
                </span>
              </h2>
              <p className="text-xs text-luxury-cocoa hidden sm:block">
                Choose a palette mood below or type your name — your studio pass
                updates live.
              </p>
            </div>

            <Tilt3DCard
              intensity={4}
              wrapperClassName="w-full"
              className="w-full rounded-2xl lg:rounded-3xl border border-atelier-border bg-luxury-card p-4 lg:p-5 shadow-atelier-elevated overflow-hidden"
            >
              {/* Pass Top Bar */}
              <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-atelier-border-subtle">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-luxury-burgundy">
                      Studio Member Card
                    </p>
                    <p className="font-editorial text-base lg:text-lg font-semibold text-luxury-espresso leading-tight truncate">
                      {derivedPassName}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 rounded-full bg-luxury-sidebar px-2.5 py-0.5 text-[10.5px] font-medium text-luxury-espresso border border-atelier-border">
                  {selectedFocus}
                </span>
              </div>

              {/* Balanced Internal Two-Pane Preview (Outfit + Palette) */}
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                {/* Outfit Illustration Stage */}
                <div className="sm:col-span-7 relative h-48 sm:h-52 lg:h-56 w-full overflow-hidden rounded-xl lg:rounded-2xl border border-atelier-border-subtle bg-luxury-ivory">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={selectedVibe}
                      initial={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, rotateY: 16, scale: 0.96 }
                      }
                      animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                      exit={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, rotateY: -16, scale: 0.96 }
                      }
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 flex items-center justify-center p-2"
                    >
                      <GarmentArtwork
                        look={selectedVibe}
                        showSketchOverlay={mode === "signup"}
                        className="w-full max-w-[190px] aspect-[4/5] rounded-xl shadow-hairline"
                      />
                    </motion.div>
                  </AnimatePresence>

                  {/* Interactive Fitting Curtain when typing hidden password */}
                  <AnimatePresence>
                    {privacyCurtainActive && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="absolute inset-0 bg-luxury-ivory/90 backdrop-blur-md flex flex-col items-center justify-center gap-2 p-4 text-center border-2 border-dashed border-luxury-cocoa/45 rounded-xl lg:rounded-2xl"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy shadow-hairline">
                          <Lock className="h-4 w-4" />
                        </span>
                        <p className="font-editorial text-lg font-semibold text-luxury-espresso">
                          Private Fitting Room
                        </p>
                        <p className="text-[11px] text-luxury-cocoa max-w-[170px]">
                          Keeping your sketches &amp; personal notes hidden.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Companion Details + Swatch Column */}
                <div className="sm:col-span-5 flex flex-col justify-between gap-2 rounded-xl lg:rounded-2xl border border-atelier-border-subtle bg-luxury-ivory/75 p-3">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy">
                      <Palette className="h-3 w-3" />
                      <span>Selected Mood</span>
                    </span>
                    <p className="font-editorial text-xl font-semibold text-luxury-espresso leading-tight">
                      {activeVibeObj.name}
                    </p>
                    <p className="text-[11px] leading-snug text-luxury-cocoa">
                      {activeVibeObj.tagline}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[10px] font-medium text-luxury-cocoa">
                      Studio Color Swatch
                    </p>
                    <PaletteFourSwatch className="w-full" />
                  </div>
                </div>
              </div>

              {/* 4-Column Even Mood Switcher */}
              <div className="mt-3 pt-2.5 border-t border-atelier-border-subtle grid grid-cols-4 gap-1.5">
                {STUDIO_VIBES.map((vibe) => {
                  const isSelected = vibe.id === selectedVibe;
                  return (
                    <button
                      key={vibe.id}
                      type="button"
                      onClick={() => setSelectedVibe(vibe.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-full border px-2 py-1.5 text-[11px] font-medium transition-all ${
                        isSelected
                          ? "border-luxury-burgundy bg-luxury-burgundy text-luxury-card shadow-hairline"
                          : "border-atelier-border bg-luxury-ivory text-luxury-cocoa hover:bg-luxury-sidebar"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: vibe.swatchHex }}
                        className="h-2.5 w-2.5 rounded-full border border-black/20 shrink-0"
                      />
                      <span className="truncate">{vibe.name.split(" ")[1]}</span>
                    </button>
                  );
                })}
              </div>
            </Tilt3DCard>

            {/* Kinetic Moving Runway Ribbon */}
            <div className="w-full overflow-hidden rounded-full border border-atelier-border-subtle bg-luxury-sidebar py-1.5 px-3.5">
              <motion.div
                animate={shouldReduceMotion ? undefined : { x: ["0%", "-50%"] }}
                transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
                className="flex w-max items-center gap-4 whitespace-nowrap text-[11px] font-medium text-luxury-cocoa"
              >
                {[
                  "Burgundy Silk",
                  "Muted Cocoa Linen",
                  "Espresso Tailoring",
                  "Custom Sleeve Edits",
                  "Visual Moodboards",
                  "Printable Design Briefs",
                  "Burgundy Silk",
                  "Muted Cocoa Linen",
                  "Espresso Tailoring",
                  "Custom Sleeve Edits",
                  "Visual Moodboards",
                  "Printable Design Briefs",
                ].map((phrase, idx) => (
                  <span key={idx} className="inline-flex items-center gap-2.5">
                    <span>{phrase}</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy" />
                  </span>
                ))}
              </motion.div>
            </div>
          </div>

          {/* RIGHT PANEL: Crisp, Symmetrical Auth Card */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 min-w-0 order-1 lg:order-2 flex justify-center lg:justify-end"
          >
            <div className="w-full max-w-lg rounded-2xl lg:rounded-3xl border border-atelier-border bg-luxury-card p-5 lg:p-6 shadow-atelier-elevated">
              {/* Top Tabs & Helper Pill */}
              <div className="flex items-center justify-between gap-3 mb-3.5">
                <div className="relative inline-flex rounded-full border border-atelier-border bg-luxury-ivory p-0.5">
                  {(["login", "signup"] as const).map((tab) => {
                    const active = mode === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => switchMode(tab)}
                        className={`relative z-10 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? "text-luxury-card"
                            : "text-luxury-cocoa hover:text-luxury-espresso"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="auth-mode-pill"
                            transition={{
                              type: "spring",
                              stiffness: 320,
                              damping: 28,
                            }}
                            className="absolute inset-0 -z-10 rounded-full bg-luxury-burgundy"
                          />
                        )}
                        {tab === "login" ? "Sign In" : "Create Studio"}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleFillSample}
                  className="inline-flex items-center gap-1.5 rounded-full bg-luxury-sidebar hover:bg-luxury-tint px-3 py-1 text-xs font-medium text-luxury-espresso transition-colors cursor-pointer"
                >
                  <Wand2 className="h-3.5 w-3.5 text-luxury-burgundy" />
                  <span>Try Sample</span>
                </button>
              </div>

              {/* Greeting Copy */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={mode}
                  initial={{ opacity: 0, x: mode === "signup" ? 8 : -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: mode === "signup" ? -8 : 8 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-1 mb-3.5"
                >
                  <h1 className="font-editorial text-2xl lg:text-3xl font-semibold text-luxury-espresso leading-snug">
                    {mode === "signup"
                      ? "Step into your studio."
                      : "Welcome back to Weave."}
                  </h1>
                  <p className="text-xs text-luxury-cocoa">
                    {mode === "signup"
                      ? "Set up your space to sketch outfits, edit details, and curate moodboards."
                      : "Pick up right where you left off with your looks and moodboards."}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Interactive Form - Tightened Inputs to Avoid Scrolling */}
              <form onSubmit={handleSubmit} className="space-y-2.5 lg:space-y-3">
                <AnimatePresence initial={false}>
                  {mode === "signup" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-1 pb-0.5">
                        <label
                          htmlFor="studio-name"
                          className="block text-[10.5px] font-semibold uppercase tracking-wider text-luxury-cocoa"
                        >
                          Your Name
                        </label>
                        <div className="flex items-center gap-2.5 h-10 lg:h-10.5 w-full rounded-xl border border-atelier-border bg-luxury-ivory px-3 focus-within:border-luxury-burgundy focus-within:ring-2 focus-within:ring-luxury-burgundy/25 transition-all">
                          <UserIcon className="h-3.5 w-3.5 shrink-0 text-luxury-cocoa" />
                          <input
                            id="studio-name"
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="e.g. Maya Lin"
                            className="flex-1 min-w-0 h-full bg-transparent text-xs sm:text-sm text-luxury-espresso placeholder:text-luxury-cocoa/55 focus:outline-none"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="space-y-1">
                  <label
                    htmlFor="studio-email"
                    className="block text-[10.5px] font-semibold uppercase tracking-wider text-luxury-cocoa"
                  >
                    Email Address
                  </label>
                  <div className="flex items-center gap-2.5 h-10 lg:h-10.5 w-full rounded-xl border border-atelier-border bg-luxury-ivory px-3 focus-within:border-luxury-burgundy focus-within:ring-2 focus-within:ring-luxury-burgundy/25 transition-all">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-luxury-cocoa" />
                    <input
                      id="studio-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="flex-1 min-w-0 h-full bg-transparent text-xs sm:text-sm text-luxury-espresso placeholder:text-luxury-cocoa/55 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="studio-password"
                      className="block text-[10.5px] font-semibold uppercase tracking-wider text-luxury-cocoa"
                    >
                      Password
                    </label>
                    <span className="text-[10px] text-luxury-cocoa">
                      {AUTH_DISABLED ? "Optional right now" : "At least 6 characters"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 h-10 lg:h-10.5 w-full rounded-xl border border-atelier-border bg-luxury-ivory px-3 focus-within:border-luxury-burgundy focus-within:ring-2 focus-within:ring-luxury-burgundy/25 transition-all">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-luxury-cocoa" />
                    <input
                      id="studio-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onFocus={() => setIsPasswordFocused(true)}
                      onBlur={() => setIsPasswordFocused(false)}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="flex-1 min-w-0 h-full bg-transparent text-xs sm:text-sm text-luxury-espresso placeholder:text-luxury-cocoa/55 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="shrink-0 rounded-full p-1 text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Clean 2x2 Grid for Design Focus Pills */}
                <div className="space-y-1.5 pt-0.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-luxury-cocoa">
                    What are you exploring first?
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {DESIGN_FOCUSES.map((focus) => {
                      const active = selectedFocus === focus;
                      return (
                        <button
                          key={focus}
                          type="button"
                          onClick={() => setSelectedFocus(focus)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium border transition-all cursor-pointer ${
                            active
                              ? "border-luxury-burgundy bg-luxury-burgundy-soft text-luxury-espresso shadow-hairline"
                              : "border-atelier-border bg-luxury-ivory text-luxury-cocoa hover:bg-luxury-sidebar"
                          }`}
                        >
                          {active && (
                            <Check className="h-3 w-3 shrink-0 text-luxury-burgundy" />
                          )}
                          <span className="truncate">{focus}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300">
                    {error}
                  </p>
                )}

                {/* Action Buttons */}
                <div className="space-y-2 pt-1.5">
                  <AtelierButton
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isLoading || enteringSuccess}
                    className="w-full py-2.5 text-xs uppercase tracking-wider font-semibold cursor-pointer"
                  >
                    {enteringSuccess ? (
                      <span>Opening Your Studio...</span>
                    ) : (
                      <>
                        <span>
                          {mode === "signup"
                            ? "Create My Studio"
                            : "Enter My Studio"}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </AtelierButton>

                  {AUTH_DISABLED && (
                    <AtelierButton
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSkipAuth}
                      className="w-full py-2 text-xs uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>Skip Sign In · Jump Straight to Studio</span>
                      <ArrowRight className="h-3 w-3" />
                    </AtelierButton>
                  )}
                </div>
              </form>

              <p className="mt-3 text-center text-xs text-luxury-cocoa">
                {mode === "signup"
                  ? "Already have a studio space?"
                  : "New to Weave Fashion Studio?"}{" "}
                <button
                  type="button"
                  onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
                  className="font-semibold text-luxury-burgundy hover:underline cursor-pointer"
                >
                  {mode === "signup" ? "Sign in here" : "Create a free account"}
                </button>
              </p>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
