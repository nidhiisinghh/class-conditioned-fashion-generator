"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Cpu,
  FileText,
  History,
  Layers,
  LogOut,
  Menu,
  Palette,
  PenTool,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  WifiOff,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { AtelierMeshBackground } from "@/components/landing/AtelierMeshBackground";
import { GenerationResponse, HealthStatus } from "@/types";
import { STUDIO_VIBES } from "@/lib/authConfig";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";

export interface PromptGroup {
  rootId: string;
  rootGen: GenerationResponse;
  rootPrompt: string;
  category: string;
  fabric?: string | null;
  color?: string | null;
  latestCreatedAt: number;
  iterations: GenerationResponse[];
}

export interface StudioShellProps {
  children: React.ReactNode;
  pageTitle: string;
  pageSubtitle?: string;
  health: HealthStatus | null;
  backendReachable: boolean;
  lastResponseSource?: "live" | "sandbox";
  lastAuthBlocked?: boolean;
  onRefreshHealth?: () => void;
  onOpenColabConnect?: () => void;
  generations?: GenerationResponse[];
  activeGenerationId?: string;
  onSelectGeneration?: (gen: GenerationResponse) => void;
  onDeleteGeneration?: (generationId: string) => void;
  onNewDesign?: () => void;
  rightActions?: React.ReactNode;
  activeRoom?: "stage" | "tailor" | "passport";
  onRoomChange?: (room: "stage" | "tailor" | "passport") => void;
  isArchiveCollapsed?: boolean;
  onToggleArchiveCollapse?: () => void;
  savedChainRootIds?: Set<string>;
  onToggleSaveChain?: (rootGenerationId: string) => void;
  savedConceptIds?: Set<string>;
  onToggleSaveConcept?: (conceptImageId: string, generationId: string) => void;
}

export const StudioShell: React.FC<StudioShellProps> = ({
  children,
  pageTitle,
  pageSubtitle,
  health,
  backendReachable,
  lastAuthBlocked = false,
  onRefreshHealth,
  onOpenColabConnect,
  generations = [],
  activeGenerationId,
  onSelectGeneration,
  onDeleteGeneration,
  onNewDesign,
  rightActions,
  activeRoom = "stage",
  onRoomChange,
  isArchiveCollapsed = false,
  onToggleArchiveCollapse,
  savedChainRootIds,
  onToggleSaveChain,
  savedConceptIds,
  onToggleSaveConcept,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      router.push("/login");
    } finally {
      setIsLoggingOut(false);
    }
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [statusPopoverOpen, setStatusPopoverOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Map all generations by id for fast lineage traversal
  const genMap = useMemo(() => {
    const map = new Map<string, GenerationResponse>();
    generations.forEach((g) => map.set(g.generation_id, g));
    return map;
  }, [generations]);

  // Find root ancestor for any generation
  const findRoot = useMemo(() => {
    return (gen: GenerationResponse): GenerationResponse => {
      let curr = gen;
      const visited = new Set<string>([curr.generation_id]);
      while (curr.parent_generation_id && genMap.has(curr.parent_generation_id)) {
        if (visited.has(curr.parent_generation_id)) break;
        visited.add(curr.parent_generation_id);
        curr = genMap.get(curr.parent_generation_id)!;
      }
      return curr;
    };
  }, [genMap]);

  // Group generations under their root prompt briefs
  const promptGroups = useMemo(() => {
    if (generations.length === 0) return [];

    const groupMap = new Map<string, PromptGroup>();

    generations.forEach((gen) => {
      const root = findRoot(gen);
      const rootId = root.generation_id;

      if (!groupMap.has(rootId)) {
        const rootPrompt =
          root.raw_brief_text ||
          root.structured_brief?.user_description ||
          "Outfit Brief";
        groupMap.set(rootId, {
          rootId,
          rootGen: root,
          rootPrompt,
          category: root.structured_brief?.category || "Design",
          fabric: root.structured_brief?.fabric || null,
          color: root.structured_brief?.color || null,
          latestCreatedAt: 0,
          iterations: [],
        });
      }

      const group = groupMap.get(rootId)!;
      if (!group.iterations.some((it) => it.generation_id === gen.generation_id)) {
        group.iterations.push(gen);
      }
    });

    const groups = Array.from(groupMap.values());

    // Sort iterations chronologically within each group (oldest to newest)
    groups.forEach((grp) => {
      grp.iterations.sort((a, b) => {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return tA - tB;
      });

      let maxTime = 0;
      grp.iterations.forEach((it) => {
        const t = it.created_at ? new Date(it.created_at).getTime() : 0;
        if (t > maxTime) maxTime = t;
      });
      grp.latestCreatedAt = maxTime;
    });

    // Sort groups so the most recently active prompt thread is on top
    groups.sort((a, b) => b.latestCreatedAt - a.latestCreatedAt);

    return groups;
  }, [generations, findRoot]);

  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(new Set());

  // Auto-expand the active generation's prompt group whenever it changes
  useEffect(() => {
    if (activeGenerationId) {
      const activeGen = genMap.get(activeGenerationId);
      if (activeGen) {
        const root = findRoot(activeGen);
        setExpandedGroupIds((prev) => {
          if (prev.has(root.generation_id)) return prev;
          const next = new Set(prev);
          next.add(root.generation_id);
          return next;
        });
      }
    } else if (promptGroups.length > 0) {
      setExpandedGroupIds((prev) => {
        if (prev.size > 0) return prev;
        return new Set([promptGroups[0].rootId]);
      });
    }
  }, [activeGenerationId, genMap, findRoot, promptGroups]);

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroupIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const filteredGroups = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return promptGroups;

    return promptGroups
      .map((grp) => {
        const rootMatch = `${grp.rootPrompt} ${grp.category} ${grp.fabric || ""} ${grp.color || ""}`
          .toLowerCase()
          .includes(q);

        if (rootMatch) {
          return grp;
        }

        const matchingIterations = grp.iterations.filter((it) => {
          const text = `${it.raw_brief_text || ""} ${it.structured_brief?.user_description || ""} ${it.structured_brief?.category || ""}`.toLowerCase();
          return text.includes(q);
        });

        if (matchingIterations.length > 0) {
          return {
            ...grp,
            iterations: matchingIterations,
          };
        }
        return null;
      })
      .filter((g): g is PromptGroup => g !== null);
  }, [promptGroups, historyQuery]);

  const activeVibe =
    STUDIO_VIBES.find((v) => v.id === user?.studio_vibe) || STUDIO_VIBES[0];

  const navItems = [
    { href: "/dashboard", label: "Design Studio", icon: Wand2 },
    { href: "/dashboard/saved", label: "Best Results", icon: Star },
    { href: "/dashboard/boards", label: "My Moodboards", icon: Bookmark },
  ];

  const isColabReady = health?.inference_mode === "colab_remote";
  const isLocalDiffusers = health?.inference_mode === "local_diffusers";
  const isEngineLive = isColabReady;

  const engineLabel = !backendReachable
    ? "Offline"
    : lastAuthBlocked
      ? "Auth Needed"
      : isEngineLive
        ? "Colab GPU · Active"
        : "Connect Colab GPU";

  const collapsedSidebarContent = (
    <div className="flex h-full flex-col justify-between py-4 px-2 items-center bg-luxury-sidebar border-r border-atelier-border-subtle">
      <div className="flex flex-col items-center gap-4">
        {/* Brand Icon */}
        <Link href="/" className="flex h-9 w-9 items-center justify-center rounded-full bg-luxury-burgundy-soft border border-luxury-cocoa/35 transition-transform hover:scale-105" title="Weave Fashion Studio">
          <Sparkles className="h-4 w-4 text-luxury-burgundy" />
        </Link>

        {/* Expand Toggle */}
        {onToggleArchiveCollapse && (
          <button
            type="button"
            onClick={onToggleArchiveCollapse}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-atelier-border bg-luxury-card text-luxury-cocoa hover:text-luxury-espresso hover:border-luxury-burgundy transition-colors"
            title="Expand Collection Archive"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        {/* New Brief Icon */}
        {onNewDesign && (
          <button
            type="button"
            onClick={onNewDesign}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-btn-bg text-luxury-btn-text hover:bg-luxury-btn-hover transition-colors shadow-2xs"
            title="New Outfit Brief"
          >
            <Sparkles className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Nav Icons */}
        <nav className="flex flex-col items-center gap-1.5 pt-2 border-t border-atelier-border-subtle/70">
          <Link
            href="/dashboard"
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-xl transition-colors",
              pathname === "/dashboard"
                ? "bg-luxury-burgundy text-white shadow-hairline"
                : "text-luxury-cocoa hover:bg-luxury-ivory"
            )}
            title="Design Studio"
          >
            <Wand2 className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/dashboard/saved"
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-xl transition-colors",
              pathname.startsWith("/dashboard/saved")
                ? "bg-luxury-burgundy text-white shadow-hairline"
                : "text-luxury-cocoa hover:bg-luxury-ivory"
            )}
            title="Best Results"
          >
            <Star className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/dashboard/boards"
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-xl transition-colors",
              pathname.startsWith("/dashboard/boards")
                ? "bg-luxury-burgundy text-white shadow-hairline"
                : "text-luxury-cocoa hover:bg-luxury-ivory"
            )}
            title="My Moodboards"
          >
            <Bookmark className="h-3.5 w-3.5" />
          </Link>
        </nav>

        {/* Archive Counter Icon */}
        {generations.length > 0 && onToggleArchiveCollapse && (
          <button
            type="button"
            onClick={onToggleArchiveCollapse}
            className="flex flex-col items-center gap-0.5 rounded-xl p-1.5 text-luxury-cocoa hover:bg-luxury-ivory transition-colors"
            title={`${generations.length} Saved Looks · Click to expand`}
          >
            <History className="h-4 w-4" />
            <span className="text-[9px] font-semibold text-luxury-burgundy">
              {generations.length}
            </span>
          </button>
        )}
      </div>

      {/* User Vibe Avatar & Sign Out */}
      <div className="flex flex-col items-center gap-2">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-full border border-atelier-border bg-luxury-card text-xs font-semibold text-luxury-espresso"
          title={user?.display_name || "Designer Profile"}
        >
          {(user?.display_name || "D").charAt(0).toUpperCase()}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-atelier-border bg-luxury-card/75 text-luxury-cocoa hover:text-red-600 hover:border-red-300 transition-colors cursor-pointer"
          title="Sign Out of Atelier"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4 bg-luxury-sidebar border-r border-atelier-border-subtle">
      <div className="space-y-4 min-h-0 flex flex-col flex-1">
        {/* Brand & Collapse Header */}
        <div className="flex items-center justify-between px-1 pt-0.5">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-burgundy-soft border border-luxury-cocoa/35 transition-transform group-hover:scale-105">
              <Sparkles className="h-3.5 w-3.5 text-luxury-burgundy" />
            </span>
            <div className="leading-none">
              <span className="font-editorial text-xl font-semibold tracking-tight text-luxury-espresso block">
                Weave
              </span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-luxury-cocoa">
                Fashion Studio
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1">
            {onToggleArchiveCollapse && (
              <button
                type="button"
                onClick={onToggleArchiveCollapse}
                className="hidden lg:flex items-center justify-center h-7 w-7 rounded-full border border-atelier-border text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-ivory transition-colors"
                title="Collapse Collection Archive"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-tint"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* New Design Action (Dark Chocolate primary button) */}
        {onNewDesign ? (
          <button
            type="button"
            onClick={() => {
              onNewDesign();
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-center gap-2 rounded-full bg-luxury-btn-bg px-4 py-2 text-xs font-semibold text-luxury-btn-text shadow-hairline hover:bg-luxury-btn-hover transition-all"
          >
            <Sparkles className="h-3.5 w-3.5" />
            New Outfit Brief
          </button>
        ) : (
          <Link
            href="/dashboard"
            className="w-full flex items-center justify-center gap-2 rounded-full bg-luxury-btn-bg px-4 py-2 text-xs font-semibold text-luxury-btn-text shadow-hairline hover:bg-luxury-btn-hover transition-all"
          >
            <Sparkles className="h-3.5 w-3.5" />
            New Outfit Brief
          </Link>
        )}

        {/* Primary Nav */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors",
                  active
                    ? "bg-luxury-burgundy text-luxury-card font-semibold shadow-hairline"
                    : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-ivory/75"
                )}
              >
                <Icon
                  className={cn(
                    "h-3.5 w-3.5",
                    active ? "text-luxury-card" : "text-luxury-cocoa"
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Past Sessions */}
        <div className="flex-1 min-h-0 flex flex-col pt-3 border-t border-atelier-border-subtle">
          <div className="flex items-center justify-between px-1 mb-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-luxury-cocoa">
              <History className="h-3 w-3" />
              History
            </span>
            <span className="text-[10px] text-luxury-cocoa font-medium">
              {promptGroups.length} {promptGroups.length === 1 ? "prompt" : "prompts"} · {generations.length} {generations.length === 1 ? "look" : "looks"}
            </span>
          </div>

          {generations.length > 3 && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-luxury-cocoa" />
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search prompt history..."
                className="w-full rounded-xl border border-atelier-border bg-luxury-card/85 pl-7 pr-2.5 py-1.5 text-[11px] text-luxury-espresso placeholder:text-luxury-cocoa/65 focus:outline-none focus:border-luxury-burgundy"
              />
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 custom-scrollbar">
            {generations.length === 0 ? (
              <p className="px-2 py-4 text-[11px] text-luxury-cocoa/85 leading-relaxed">
                Generated looks and step refinements will appear here.
              </p>
            ) : filteredGroups.length === 0 ? (
              <p className="px-2 py-4 text-[11px] text-luxury-cocoa/85 leading-relaxed">
                No matching prompts found.
              </p>
            ) : (
              filteredGroups.map((grp) => {
                const isExpanded = expandedGroupIds.has(grp.rootId) || Boolean(historyQuery.trim());
                const isGroupActive = grp.iterations.some((it) => it.generation_id === activeGenerationId);
                const hasMultipleIterations = grp.iterations.length > 1;
                const savedStepCount = grp.iterations.filter((it) =>
                  it.concepts.some((c) => savedConceptIds?.has(c.concept_image_id))
                ).length;
                const totalIterations = grp.iterations.length;
                const allSaved = savedStepCount === totalIterations && totalIterations > 0;

                return (
                  <div
                    key={grp.rootId}
                    className={cn(
                      "rounded-xl border transition-all duration-150 overflow-hidden",
                      isGroupActive
                        ? "border-luxury-burgundy/40 bg-luxury-card/90 shadow-hairline"
                        : "border-atelier-border/80 bg-luxury-card/45 hover:bg-luxury-card/75"
                    )}
                  >
                    {/* Prompt Header */}
                    <div
                      className={cn(
                        "flex items-start gap-1.5 p-2 cursor-pointer transition-colors select-none",
                        isGroupActive ? "bg-luxury-burgundy-soft/40" : "hover:bg-luxury-ivory/60"
                      )}
                      onClick={() => toggleGroupExpand(grp.rootId)}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleGroupExpand(grp.rootId);
                        }}
                        className="p-0.5 mt-0.5 rounded text-luxury-cocoa hover:text-luxury-espresso shrink-0 transition-transform duration-200"
                        title={isExpanded ? "Collapse lineage" : "Expand iterations"}
                      >
                        <ChevronRight
                          className={cn(
                            "h-3.5 w-3.5 transition-transform duration-200",
                            isExpanded && "rotate-90 text-luxury-burgundy"
                          )}
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-1">
                          {isGroupActive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-luxury-burgundy shrink-0 animate-pulse" />
                          )}
                          <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-luxury-burgundy/15 text-luxury-burgundy shrink-0">
                            {grp.category}
                          </span>
                          {grp.fabric && (
                            <span className="text-[9px] text-luxury-cocoa truncate max-w-[80px]">
                              {grp.fabric}
                            </span>
                          )}
                          {savedStepCount > 0 ? (
                            <span className="text-[9px] font-semibold text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded-full font-mono shrink-0 ml-auto flex items-center gap-0.5">
                              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-500" />
                              <span>{savedStepCount}/{totalIterations} saved</span>
                            </span>
                          ) : (
                            <span className="text-[10px] text-luxury-cocoa font-mono shrink-0 ml-auto">
                              {grp.iterations.length}{" "}
                              {grp.iterations.length === 1 ? "look" : "iterations"}
                            </span>
                          )}
                          {onToggleSaveChain && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleSaveChain(grp.rootId);
                              }}
                              className="p-0.5 rounded hover:bg-luxury-ivory text-luxury-cocoa hover:text-amber-500 transition-colors shrink-0 ml-0.5"
                              title={
                                allSaved
                                  ? "All steps saved in prompt (click to unstar all)"
                                  : savedStepCount > 0
                                  ? `${savedStepCount} of ${totalIterations} steps saved (click to save all)`
                                  : "Save all steps under this prompt to Best Results"
                              }
                            >
                              <Star
                                className={cn(
                                  "h-3 w-3 transition-colors",
                                  allSaved
                                    ? "fill-amber-400 text-amber-500"
                                    : savedStepCount > 0
                                    ? "fill-amber-400/40 text-amber-500"
                                    : "text-luxury-cocoa/50 hover:text-amber-500"
                                )}
                              />
                            </button>
                          )}
                        </div>

                        <p
                          className={cn(
                            "text-xs line-clamp-2 leading-snug font-medium",
                            isGroupActive ? "text-luxury-espresso font-semibold" : "text-luxury-espresso/90"
                          )}
                          title={grp.rootPrompt}
                        >
                          {grp.rootPrompt.replace(/^inpaint:\s*/i, "")}
                        </p>
                      </div>
                    </div>

                    {/* Iterations Tree (Nested Regenerations) */}
                    {isExpanded && (
                      <div className="px-2 pb-2 pt-1 border-t border-atelier-border-subtle/70 bg-luxury-ivory/30">
                        <div className="relative ml-2 pl-3 border-l border-luxury-burgundy/25 space-y-1.5 pt-1">
                          {grp.iterations.map((gen, idx) => {
                            const isSelected = gen.generation_id === activeGenerationId;
                            const isConfirming = confirmDeleteId === gen.generation_id;
                            const isRoot = idx === 0;
                            const rawPrompt = gen.raw_brief_text || gen.structured_brief?.user_description || "";
                            const cleanPrompt = rawPrompt.replace(/^inpaint:\s*/i, "").trim();
                            const stepTitle = isRoot ? (cleanPrompt || "Initial Silhouette") : (cleanPrompt || `Alteration #${idx}`);
                            const opType = (gen.operation_type || "").toLowerCase();
                            const opBadge = isRoot
                              ? "Original"
                              : opType === "inpaint"
                              ? "Alteration"
                              : opType === "variation"
                              ? "Variation"
                              : "Regen";

                            return (
                              <div
                                key={gen.generation_id}
                                className={cn(
                                  "group relative flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 text-left transition-all duration-150",
                                  isSelected
                                    ? "bg-luxury-burgundy-soft text-luxury-espresso border border-luxury-burgundy/30 shadow-hairline font-semibold"
                                    : "hover:bg-luxury-card/90 text-luxury-cocoa hover:text-luxury-espresso"
                                )}
                              >
                                {/* Bullet on the timeline */}
                                <span
                                  className={cn(
                                    "absolute -left-[17px] top-1/2 -translate-y-1/2 h-2 w-2 rounded-full border border-luxury-burgundy/40",
                                    isSelected ? "bg-luxury-burgundy" : "bg-luxury-card"
                                  )}
                                />

                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    onSelectGeneration?.(gen);
                                    setMobileMenuOpen(false);
                                  }}
                                  title={`Step ${idx + 1}: ${stepTitle}\n(${gen.concepts.length} concepts)`}
                                  className="min-w-0 flex-1 text-left focus:outline-none"
                                >
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-luxury-card/80 border border-atelier-border/80 text-luxury-cocoa shrink-0">
                                      {String(idx + 1).padStart(2, "0")}
                                    </span>
                                    {gen.sketch_url && (
                                      <PenTool className="h-2.5 w-2.5 shrink-0 text-luxury-burgundy" />
                                    )}
                                    <p
                                      className={cn(
                                        "truncate text-[11px] leading-tight",
                                        isSelected
                                          ? "text-luxury-espresso font-semibold"
                                          : "text-luxury-espresso/85 group-hover:text-luxury-burgundy"
                                      )}
                                    >
                                      {stepTitle}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5 pl-6 text-[9px] text-luxury-cocoa">
                                    <span className="uppercase tracking-wider text-[8px] font-medium text-luxury-burgundy/90">
                                      {opBadge}
                                    </span>
                                    <span>·</span>
                                    <span>
                                      {gen.concepts.length} {gen.concepts.length === 1 ? "look" : "looks"}
                                    </span>
                                  </div>
                                </button>

                                {onToggleSaveConcept && gen.concepts[0] && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onToggleSaveConcept(
                                        gen.concepts[0].concept_image_id,
                                        gen.generation_id
                                      );
                                    }}
                                    className={cn(
                                      "p-1 rounded-md transition-all shrink-0",
                                      gen.concepts.some((c) =>
                                        savedConceptIds?.has(c.concept_image_id)
                                      )
                                        ? "text-amber-500 hover:text-amber-600 opacity-100"
                                        : "opacity-0 group-hover:opacity-100 text-luxury-cocoa/50 hover:text-amber-500"
                                    )}
                                    title={
                                      gen.concepts.some((c) =>
                                        savedConceptIds?.has(c.concept_image_id)
                                      )
                                        ? "Step saved under this prompt (click to unstar)"
                                        : "Save this step under this prompt"
                                    }
                                  >
                                    <Star
                                      className={cn(
                                        "h-3 w-3",
                                        gen.concepts.some((c) =>
                                          savedConceptIds?.has(c.concept_image_id)
                                        )
                                          ? "fill-amber-400 text-amber-500"
                                          : "text-luxury-cocoa/60 hover:text-amber-500"
                                      )}
                                    />
                                  </button>
                                )}

                                {onDeleteGeneration &&
                                  (isConfirming ? (
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setConfirmDeleteId(null);
                                          onDeleteGeneration(gen.generation_id);
                                        }}
                                        className="rounded-full p-1 text-luxury-card bg-luxury-burgundy hover:opacity-90"
                                        aria-label="Confirm remove look"
                                        title="Confirm delete"
                                      >
                                        <Check className="h-2.5 w-2.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setConfirmDeleteId(null);
                                        }}
                                        className="rounded-full p-1 text-luxury-cocoa hover:text-luxury-espresso"
                                        aria-label="Cancel"
                                        title="Cancel"
                                      >
                                        <X className="h-2.5 w-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setConfirmDeleteId(gen.generation_id);
                                      }}
                                      className="opacity-0 group-hover:opacity-100 rounded-full p-1 text-luxury-cocoa hover:text-luxury-burgundy transition-opacity shrink-0"
                                      aria-label="Remove iteration"
                                      title="Delete iteration"
                                    >
                                      <Trash2 className="h-2.5 w-2.5" />
                                    </button>
                                  ))}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Studio Footer */}
      <div className="pt-3 border-t border-atelier-border-subtle flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-luxury-burgundy text-[11px] font-semibold text-luxury-card">
            {(user?.display_name?.[0] || "W").toUpperCase()}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-medium text-luxury-espresso">
              {user?.display_name || "Atelier Designer"}
            </p>
            <p className="truncate text-[10px] text-luxury-cocoa flex items-center gap-1">
              <Palette className="h-2.5 w-2.5 shrink-0" />
              {activeVibe.name}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex h-7 w-7 items-center justify-center rounded-md border border-atelier-border bg-luxury-card text-luxury-cocoa hover:text-red-600 hover:border-red-300 transition-colors cursor-pointer shrink-0"
          title="Sign Out of Studio"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-luxury-ivory text-luxury-espresso flex relative selection:bg-luxury-burgundy selection:text-white">
      {/* Global Living Atelier Silk Mesh Background */}
      <AtelierMeshBackground />

      {/* Desktop Sidebar (Collapsible) */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-300 z-20",
          isArchiveCollapsed ? "w-16" : "w-64 sm:w-72"
        )}
      >
        {isArchiveCollapsed ? collapsedSidebarContent : sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-72 h-full"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Frame */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Minimal Studio Header */}
        <header className="sticky top-0 z-30 border-b border-atelier-border-subtle bg-luxury-ivory/85 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-4 px-4 sm:px-8 py-3 sm:py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-full border border-atelier-border bg-luxury-card p-1.5 text-luxury-espresso"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              {onToggleArchiveCollapse && (
                <button
                  type="button"
                  onClick={onToggleArchiveCollapse}
                  className="hidden lg:flex items-center justify-center h-8 w-8 rounded-full border border-atelier-border bg-luxury-card/75 text-luxury-cocoa hover:text-luxury-espresso hover:border-luxury-burgundy/40 transition-colors"
                  title={isArchiveCollapsed ? "Expand Collection Archive" : "Collapse Archive"}
                >
                  {isArchiveCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                </button>
              )}

              <div className="min-w-0 space-y-0.5">
                <h1 className="font-editorial text-lg sm:text-2xl font-semibold text-luxury-espresso leading-tight truncate">
                  {pageTitle}
                </h1>
                {pageSubtitle && (
                  <p className="hidden md:block text-[11px] text-luxury-cocoa/80 truncate">
                    {pageSubtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Center: The Three-Room Atelier Navigator */}
            {onRoomChange && (
              <nav className="hidden md:flex items-center p-1 rounded-full border border-atelier-border/80 bg-luxury-card/90 backdrop-blur-md shadow-xs select-none shrink-0">
                <button
                  type="button"
                  onClick={() => onRoomChange("stage")}
                  className={cn(
                    "whitespace-nowrap flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer",
                    activeRoom === "stage"
                      ? "bg-luxury-burgundy text-white shadow-xs"
                      : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar/50"
                  )}
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span className="hidden xl:inline">01 The Grand Stage</span>
                  <span className="xl:hidden">01 Stage</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRoomChange("tailor")}
                  className={cn(
                    "whitespace-nowrap flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer",
                    activeRoom === "tailor"
                      ? "bg-luxury-burgundy text-white shadow-xs"
                      : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar/50"
                  )}
                >
                  <Scissors className="h-3 w-3 shrink-0" />
                  <span className="hidden xl:inline">02 Tailor&apos;s Bench</span>
                  <span className="xl:hidden">02 Tailor</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRoomChange("passport")}
                  className={cn(
                    "whitespace-nowrap flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer",
                    activeRoom === "passport"
                      ? "bg-luxury-burgundy text-white shadow-xs"
                      : "text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar/50"
                  )}
                >
                  <FileText className="h-3 w-3 shrink-0" />
                  <span className="hidden xl:inline">03 Garment Passport</span>
                  <span className="xl:hidden">03 Passport</span>
                </button>
              </nav>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {rightActions}

              {/* Studio Engine Status */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    if (backendReachable && !isColabReady && onOpenColabConnect) {
                      onOpenColabConnect();
                    } else {
                      setStatusPopoverOpen((v) => !v);
                    }
                  }}
                  title={isEngineLive ? "Studio Engine Active" : "Studio Engine Standing By · Click to Connect"}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all shadow-2xs cursor-pointer",
                    isEngineLive
                      ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:border-emerald-600/50"
                      : !backendReachable
                        ? "border-luxury-cocoa/30 bg-luxury-sidebar/60 text-luxury-cocoa"
                        : "border-atelier-border bg-luxury-card/90 text-luxury-espresso hover:border-luxury-burgundy/40"
                  )}
                >
                  {isEngineLive ? (
                    <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  ) : !backendReachable ? (
                    <WifiOff className="h-3 w-3 text-luxury-cocoa" />
                  ) : (
                    <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                  )}
                  <span className="hidden sm:inline text-xs font-medium">{engineLabel}</span>
                </button>

                <AnimatePresence>
                  {statusPopoverOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      className="absolute right-0 mt-2 w-80 rounded-2xl border border-atelier-border bg-luxury-card p-4 shadow-atelier-elevated z-50 space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-2">
                        <span className="text-xs font-semibold text-luxury-espresso flex items-center gap-1.5">
                          <Cpu className="h-3.5 w-3.5 text-luxury-burgundy" />
                          Studio Engine Status
                        </span>
                        {onRefreshHealth && (
                          <button
                            type="button"
                            onClick={onRefreshHealth}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-luxury-burgundy hover:underline"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Refresh
                          </button>
                        )}
                      </div>

                      {health ? (
                        <div className="space-y-2 text-xs text-luxury-cocoa">
                          <div className="flex justify-between">
                            <span>Creative Compute Engine</span>
                            <span className="font-medium text-luxury-espresso">
                              {isColabReady
                                ? `Cloud Studio GPU (${health.device})`
                                : isLocalDiffusers
                                  ? `Local Machine (${health.device})`
                                  : "Awaiting Studio Engine"}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Fashion Knowledge Base</span>
                            <span className="font-medium text-luxury-espresso flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3 text-luxury-burgundy" />
                              {health.remote_lora_loaded
                                ? "Synced & Active"
                                : health.checkpoints_present?.fashion_lora
                                  ? "Ready locally (12.8 MB)"
                                  : "Missing"}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Garment Classifier</span>
                            <span className="font-medium text-luxury-espresso">
                              {health.checkpoints_present?.category_classifier
                                ? "Active & Verified"
                                : "Standard"}
                            </span>
                          </div>
                          {onOpenColabConnect && (
                            <button
                              type="button"
                              onClick={() => {
                                setStatusPopoverOpen(false);
                                onOpenColabConnect();
                              }}
                              className="w-full mt-2 rounded-full bg-luxury-btn-bg py-1.5 text-xs font-medium text-luxury-btn-text hover:bg-luxury-btn-hover transition-colors"
                            >
                              {isColabReady
                                ? "Manage Studio Engine"
                                : "Connect Studio Engine"}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5 text-xs text-luxury-cocoa">
                          <p className="font-medium text-luxury-espresso">
                            Studio backend service isn&rsquo;t reachable on port 8000.
                          </p>
                          <p>
                            Ensure the backend service is running to synthesize fashion looks and authenticate patterns.
                          </p>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <ThemeToggle compact className="h-8 w-8" />
            </div>
          </div>

          {/* Mobile Three-Room Suite Navigator */}
          {onRoomChange && (
            <div className="md:hidden flex items-center justify-around px-3 py-1.5 border-t border-atelier-border-subtle bg-luxury-card/50 text-[11px]">
              <button
                type="button"
                onClick={() => onRoomChange("stage")}
                className={cn(
                  "px-2.5 py-1 rounded-full font-medium transition-colors",
                  activeRoom === "stage"
                    ? "bg-luxury-burgundy text-white font-semibold shadow-hairline"
                    : "text-luxury-cocoa"
                )}
              >
                01 Stage
              </button>
              <button
                type="button"
                onClick={() => onRoomChange("tailor")}
                className={cn(
                  "px-2.5 py-1 rounded-full font-medium transition-colors",
                  activeRoom === "tailor"
                    ? "bg-luxury-burgundy text-white font-semibold shadow-hairline"
                    : "text-luxury-cocoa"
                )}
              >
                02 Tailor
              </button>
              <button
                type="button"
                onClick={() => onRoomChange("passport")}
                className={cn(
                  "px-2.5 py-1 rounded-full font-medium transition-colors",
                  activeRoom === "passport"
                    ? "bg-luxury-burgundy text-white font-semibold shadow-hairline"
                    : "text-luxury-cocoa"
                )}
              >
                03 Passport
              </button>
            </div>
          )}
        </header>

        {/* Main Scroll Area */}
        <main className="flex-1 w-full px-4 sm:px-8 py-5 sm:py-7">
          {children}
        </main>
      </div>
    </div>
  );
};
