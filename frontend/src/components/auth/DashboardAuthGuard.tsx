"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";

export const DashboardAuthGuard: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isInitialized, isLoading, checkAuthSession } =
    useAuthStore();

  useEffect(() => {
    if (!isInitialized) {
      void checkAuthSession();
    }
  }, [isInitialized, checkAuthSession]);

  useEffect(() => {
    if (isInitialized && !isAuthenticated && !isLoading) {
      const params = new URLSearchParams();
      params.set("reauth", "1");
      if (pathname && pathname !== "/dashboard") {
        params.set("redirect", pathname);
      }
      router.replace(`/login?${params.toString()}`);
    }
  }, [isInitialized, isAuthenticated, isLoading, pathname, router]);

  if (!isInitialized || (!isAuthenticated && isLoading)) {
    return (
      <div className="min-h-screen w-full bg-luxury-ivory text-luxury-espresso flex flex-col items-center justify-center p-6 select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center gap-4 text-center max-w-sm"
        >
          <div className="relative">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-luxury-tint border border-luxury-burgundy/30 shadow-atelier-elevated">
              <Sparkles className="h-6 w-6 text-luxury-burgundy animate-pulse" />
            </span>
            <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-luxury-ivory animate-ping" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-semibold tracking-wide text-luxury-espresso uppercase">
              W E A V E
            </h2>
            <p className="text-xs uppercase tracking-[0.22em] text-luxury-cocoa font-mono">
              Restoring Atelier Session...
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-luxury-ivory text-luxury-espresso flex flex-col items-center justify-center p-6 select-none">
        <p className="text-xs uppercase tracking-[0.22em] text-luxury-cocoa font-mono">
          Redirecting to Sign In...
        </p>
      </div>
    );
  }

  return <>{children}</>;
};

