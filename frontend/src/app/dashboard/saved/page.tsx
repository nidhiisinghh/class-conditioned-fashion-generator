"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  History,
  Layers,
  Loader2,
  Scissors,
  Search,
  Sparkles,
  Star,
  Trash2,
  Wand2,
} from "lucide-react";
import { api } from "@/lib/api";
import { GenerationResponse, HealthStatus, SavedPromptChainItem } from "@/types";
import { StudioShell } from "@/components/dashboard/StudioShell";
import { PromptChainCard } from "@/components/dashboard/PromptChainCard";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { AtelierImage } from "@/components/ui/AtelierImage";
import { formatDate } from "@/lib/utils";

export default function BestResultsPage() {
  const router = useRouter();

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [backendReachable, setBackendReachable] = useState(false);
  const [lastAuthBlocked, setLastAuthBlocked] = useState(false);

  const [generations, setGenerations] = useState<GenerationResponse[]>([]);
  const [savedChains, setSavedChains] = useState<SavedPromptChainItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [copiedChainId, setCopiedChainId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const refreshHealth = useCallback(async () => {
    try {
      const h = await api.checkHealth();
      setHealth(h);
      setBackendReachable(true);
      return true;
    } catch {
      setHealth(null);
      setBackendReachable(false);
      return false;
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [gens, chains] = await Promise.all([
        api.listGenerations(500).catch(() => []),
        api.listSavedPromptChains().catch(() => []),
      ]);
      setGenerations(gens);
      setSavedChains(chains);
    } catch (err) {
      console.error("Failed loading saved prompt chains:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshHealth();
      if (active) {
        await loadData();
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshHealth, loadData]);

  const handleUnsaveChain = async (rootGenId: string) => {
    setRemovingId(rootGenId);
    try {
      await api.unsavePromptChain(rootGenId);
      setSavedChains((prev) => prev.filter((c) => c.root_generation_id !== rootGenId));
    } catch (err) {
      console.error("Failed to unsave prompt chain:", err);
    } finally {
      setRemovingId(null);
    }
  };

  const handleUnstarStep = async (rootGenId: string, conceptImageId?: string) => {
    if (!conceptImageId) return;
    try {
      await api.unsavePromptChain(conceptImageId);
      setSavedChains((prev) => {
        return prev
          .map((c) => {
            if (c.root_generation_id !== rootGenId) return c;
            const updatedSteps = c.steps.filter((s) =>
              s.images.every((img) => img.concept_image_id !== conceptImageId)
            );
            return {
              ...c,
              total_steps: updatedSteps.length,
              steps: updatedSteps,
            };
          })
          .filter((c) => c.steps.length > 0);
      });
    } catch (err) {
      console.error("Failed to unstar step:", err);
    }
  };

  const handleCopyChain = (chain: SavedPromptChainItem) => {
    const text = chain.steps
      .map(
        (s) =>
          `Step ${s.step_number} [${s.operation_type.toUpperCase()}]: ${s.prompt}`
      )
      .join("\n");

    navigator.clipboard.writeText(
      `WEAVE COUTURE DESIGN CHAIN — ${chain.category.toUpperCase()}\nTitle: ${chain.title}\n\n${text}`
    );
    setCopiedChainId(chain.id);
    setTimeout(() => setCopiedChainId(null), 2500);
  };

  const handleOpenInStudio = (chain: SavedPromptChainItem, genId?: string) => {
    const targetId = genId || chain.latest_generation_id || chain.root_generation_id;
    router.push(`/dashboard?generationId=${encodeURIComponent(targetId)}`);
  };

  const handleOpenInTailor = (chain: SavedPromptChainItem, genId: string, conceptId: string) => {
    router.push(
      `/dashboard?generationId=${encodeURIComponent(genId)}&conceptId=${encodeURIComponent(
        conceptId
      )}&room=tailor`
    );
  };

  const categories = useMemo(() => {
    const cats = new Set<string>();
    savedChains.forEach((c) => {
      if (c.category) cats.add(c.category);
    });
    return ["All", ...Array.from(cats)];
  }, [savedChains]);

  const filteredChains = useMemo(() => {
    return savedChains.filter((chain) => {
      if (selectedCategory !== "All" && chain.category !== selectedCategory) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const matchCategory = chain.category?.toLowerCase().includes(q);
      const matchColor = chain.color?.toLowerCase().includes(q);
      const matchFabric = chain.fabric?.toLowerCase().includes(q);
      const matchTitle = chain.title?.toLowerCase().includes(q);
      const matchStep = chain.steps.some((s) => s.prompt.toLowerCase().includes(q));
      return matchCategory || matchColor || matchFabric || matchTitle || matchStep;
    });
  }, [savedChains, selectedCategory, searchQuery]);

  const savedConceptIds = useMemo(() => {
    const set = new Set<string>();
    savedChains.forEach((c) => {
      c.steps.forEach((s) => {
        s.images.forEach((img) => set.add(img.concept_image_id));
      });
    });
    return set;
  }, [savedChains]);

  const savedChainRootIds = useMemo(() => {
    return new Set(savedChains.map((c) => c.root_generation_id));
  }, [savedChains]);

  const handleToggleSaveConceptInStudio = async (conceptId: string, genId: string) => {
    if (savedConceptIds.has(conceptId)) {
      for (const chain of savedChains) {
        if (chain.steps.some((s) => s.images.some((img) => img.concept_image_id === conceptId))) {
          await handleUnstarStep(chain.root_generation_id, conceptId);
          break;
        }
      }
    } else {
      await api.savePromptChain(genId, conceptId);
      await loadData();
    }
  };

  return (
    <StudioShell
      pageTitle="Best Results"
      pageSubtitle="Curated Haute Couture Prompt Chains"
      health={health}
      backendReachable={backendReachable}
      lastAuthBlocked={lastAuthBlocked}
      generations={generations}
      activeGenerationId={undefined}
      savedChainRootIds={savedChainRootIds}
      savedConceptIds={savedConceptIds}
      onToggleSaveConcept={handleToggleSaveConceptInStudio}
      onToggleSaveChain={handleUnsaveChain}
      onSelectGeneration={(gen) => router.push(`/dashboard?generationId=${gen.generation_id}`)}
    >
      <div className="max-w-7xl mx-auto space-y-8 pb-16">
        {/* Editorial Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-atelier-border pb-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-luxury-burgundy-soft text-luxury-burgundy">
                <Star className="h-4 w-4 fill-luxury-burgundy" />
              </span>
              <span className="text-[11px] uppercase tracking-[0.25em] font-semibold text-luxury-burgundy">
                Curated Design Lineage Archive
              </span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-luxury-espresso tracking-tight">
              Saved Prompt Chains
            </h1>
            <p className="text-xs sm:text-sm text-luxury-cocoa max-w-2xl leading-relaxed">
              Your preserved prompt chains with curated steps. Unstar unwanted modifications (e.g. step 2 or 3) to keep only the finest revisions under each prompt brief.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-atelier-border bg-luxury-card text-xs font-medium text-luxury-espresso">
              <Layers className="h-3.5 w-3.5 text-luxury-burgundy" />
              {savedChains.length} {savedChains.length === 1 ? "Saved Prompt" : "Saved Prompts"}
            </span>
            <Link href="/dashboard">
              <AtelierButton size="sm" variant="outline" className="text-xs">
                <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                New Brief
              </AtelierButton>
            </Link>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all shrink-0 ${
                  selectedCategory === cat
                    ? "bg-luxury-burgundy text-white shadow-hairline"
                    : "bg-luxury-card border border-atelier-border text-luxury-cocoa hover:text-luxury-espresso hover:border-luxury-burgundy/40"
                }`}
              >
                {cat}
                {cat === "All" && ` (${savedChains.length})`}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative min-w-[240px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-luxury-cocoa/60" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search prompts, alterations, fabrics..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-atelier-border bg-luxury-card text-xs text-luxury-espresso placeholder:text-luxury-cocoa/50 focus:outline-none focus:border-luxury-burgundy transition-colors"
            />
          </div>
        </div>

        {/* Saved Chains List */}
        {loading ? (
          <div className="py-24 text-center space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-luxury-burgundy mx-auto" />
            <p className="text-xs text-luxury-cocoa tracking-wide">
              Loading your curated prompt chains...
            </p>
          </div>
        ) : filteredChains.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-atelier-border bg-luxury-card/50 py-20 px-4 text-center max-w-lg mx-auto space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-luxury-burgundy-soft text-luxury-burgundy flex items-center justify-center mx-auto">
              <Layers className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-editorial text-xl font-semibold text-luxury-espresso">
                {searchQuery || selectedCategory !== "All"
                  ? "No matching prompt chains"
                  : "No Prompt Chains Saved Yet"}
              </h3>
              <p className="text-xs text-luxury-cocoa leading-relaxed max-w-sm mx-auto">
                {searchQuery || selectedCategory !== "All"
                  ? "Try clearing your search query or selecting another category filter."
                  : "Save entire design evolution chains by clicking the ⭐ Star button on any outfit brief header in the history sidebar or in the studio bench."}
              </p>
            </div>
            <div className="pt-2">
              <Link href="/dashboard">
                <AtelierButton size="sm" variant="primary">
                  <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                  Explore in Studio
                </AtelierButton>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <AnimatePresence>
              {filteredChains.map((chain) => (
                <PromptChainCard
                  key={chain.id}
                  chain={chain}
                  onCopyChain={handleCopyChain}
                  onOpenInStudio={handleOpenInStudio}
                  onOpenInTailor={handleOpenInTailor}
                  onUnsaveChain={handleUnsaveChain}
                  onUnstarStep={handleUnstarStep}
                  isRemoving={removingId === chain.root_generation_id}
                  isCopied={copiedChainId === chain.id}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </StudioShell>
  );
}
