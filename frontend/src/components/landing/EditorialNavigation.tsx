"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Menu, Sparkles, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { cn } from "@/lib/utils";

export const EditorialNavigation: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");

  const navLinks = [
    { href: "#drape", num: "01", label: "Drape" },
    { href: "#process", num: "02", label: "Process" },
    { href: "#textiles", num: "03", label: "Textiles" },
    { href: "#anatomy", num: "04", label: "Anatomy" },
    { href: "#workspace", num: "05", label: "Workspace" },
    { href: "#collections", num: "06", label: "Collections" },
  ];

  // Active section observer for smooth editorial reading indicator
  useEffect(() => {
    const sectionIds = navLinks.map((l) => l.href.slice(1));
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 220;
      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el) {
          const top = el.offsetTop;
          if (scrollPosition >= top) {
            setActiveSection(sectionIds[i]);
            return;
          }
        }
      }
      setActiveSection("");
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-atelier-border/60 bg-luxury-ivory/85 backdrop-blur-xl shadow-[0_1px_16px_rgba(59,48,48,0.04)] transition-colors duration-300">
      {/* Full width container: Left strictly to the left, Right strictly to the right */}
      <div className="w-full flex h-20 items-center justify-between px-4 sm:px-8 lg:px-10 xl:px-14">
        {/* Left: Brand Lockup */}
        <Link
          href="/"
          className="group flex items-center gap-3 shrink-0 select-none cursor-pointer"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-luxury-tint/80 border border-luxury-burgundy/25 shadow-hairline transition-all duration-300 group-hover:scale-105 group-hover:border-luxury-burgundy/50">
            <Sparkles className="h-4 w-4 text-luxury-burgundy transition-transform duration-300 group-hover:rotate-12" />
          </span>
          <div className="flex flex-col">
            <span className="font-editorial text-2xl font-semibold tracking-[0.22em] text-luxury-espresso uppercase leading-none transition-colors group-hover:text-luxury-burgundy">
              W E A V E
            </span>
            <span className="text-[8.5px] font-medium uppercase tracking-[0.28em] text-luxury-cocoa mt-1">
              Digital Fashion Studio
            </span>
          </div>
        </Link>

        {/* Center: Editorial Section Anchor Links - Compact & Guaranteed Clearance */}
        <nav
          aria-label="Editorial navigation"
          className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 shrink-0 ml-4 lg:ml-6"
        >
          {navLinks.map((link) => {
            const isActive = activeSection === link.href.slice(1);
            return (
              <a
                key={link.href}
                href={link.href}
                className={cn(
                  "group relative flex items-center px-2 lg:px-2.5 xl:px-3 py-1.5 rounded-full text-[9.5px] xl:text-[11px] font-medium uppercase tracking-[0.12em] xl:tracking-[0.16em] transition-all duration-200 whitespace-nowrap shrink-0",
                  isActive
                    ? "text-luxury-espresso font-semibold bg-luxury-parchment/60 shadow-hairline"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-parchment/35"
                )}
              >
                <span
                  className={cn(
                    "font-mono text-[9px] xl:text-[9.5px] font-semibold mr-1 transition-colors",
                    isActive
                      ? "text-luxury-burgundy"
                      : "text-luxury-burgundy/75 group-hover:text-luxury-burgundy"
                  )}
                >
                  {link.num}
                </span>
                <span>{link.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Visual Couture Atelier Divider - Guarantees 06 Collections never touches Evening */}
        <div
          className="hidden lg:block h-4 w-px bg-atelier-border/80 mx-2 xl:mx-3 shrink-0 select-none"
          aria-hidden="true"
        />

        {/* Right: Action Stack - Pixel-perfect unified height, baseline, and matching pill geometry */}
        <div className="flex items-center gap-2 sm:gap-2.5 xl:gap-3 shrink-0 ml-auto lg:ml-0">
          <ThemeToggle />

          <Link href="/login" className="hidden sm:inline-flex items-center">
            <button
              type="button"
              className="h-9 sm:h-10 px-4 sm:px-4.5 rounded-full inline-flex items-center justify-center text-xs font-semibold uppercase tracking-[0.14em] text-luxury-espresso bg-luxury-card/75 border border-atelier-border hover:border-luxury-burgundy/40 hover:bg-luxury-tint transition-all duration-200 cursor-pointer whitespace-nowrap leading-none select-none shadow-hairline"
            >
              Sign In
            </button>
          </Link>

          <Link href="/signup" className="inline-flex items-center">
            <button
              type="button"
              className="group whitespace-nowrap h-9 sm:h-10 px-5 sm:px-6 rounded-full inline-flex items-center justify-center gap-2 bg-luxury-btn-bg text-luxury-btn-text hover:bg-luxury-btn-hover text-xs font-semibold uppercase tracking-[0.14em] shadow-hairline transition-all duration-200 hover:shadow-atelier active:scale-[0.98] cursor-pointer leading-none select-none"
            >
              <span>Enter Atelier</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </Link>

          {/* Mobile Menu Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden flex h-9 w-9 items-center justify-center rounded-full border border-atelier-border bg-luxury-card text-luxury-espresso ml-1 transition-colors hover:border-luxury-burgundy/40 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="lg:hidden border-t border-atelier-border bg-luxury-ivory/98 backdrop-blur-xl px-6 py-5 space-y-4 shadow-atelier"
          >
            <div className="flex flex-col space-y-1 text-xs font-semibold uppercase tracking-[0.18em] text-luxury-cocoa">
              {navLinks.map((link) => {
                const isActive = activeSection === link.href.slice(1);
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between py-2.5 px-3 rounded-lg transition-colors border-b border-atelier-border-subtle/50",
                      isActive
                        ? "text-luxury-espresso bg-luxury-parchment/40 font-bold"
                        : "hover:text-luxury-espresso hover:bg-luxury-parchment/20"
                    )}
                  >
                    <span>{link.label}</span>
                    <span className="font-mono text-[10px] text-luxury-burgundy">
                      {link.num}
                    </span>
                  </a>
                );
              })}
            </div>
            <div className="pt-3 flex items-center gap-3">
              <Link
                href="/login"
                className="flex-1"
                onClick={() => setMobileMenuOpen(false)}
              >
                <button
                  type="button"
                  className="w-full py-2.5 rounded-full border border-atelier-border text-xs font-semibold uppercase tracking-[0.14em] text-luxury-espresso hover:bg-luxury-parchment/30 transition-colors"
                >
                  Sign In
                </button>
              </Link>
              <Link
                href="/signup"
                className="flex-1"
                onClick={() => setMobileMenuOpen(false)}
              >
                <button
                  type="button"
                  className="w-full py-2.5 rounded-full bg-luxury-btn-bg text-luxury-btn-text hover:bg-luxury-btn-hover text-xs font-semibold uppercase tracking-[0.14em] shadow-hairline transition-colors"
                >
                  Enter Atelier
                </button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
