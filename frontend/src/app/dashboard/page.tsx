"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  CopyCheck,
  FileText,
  Gem,
  HelpCircle,
  Layers,
  Loader2,
  Maximize2,
  MessageSquare,
  Paintbrush,
  PlugZap,
  Plus,
  Scissors,
  Send,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCheck,
  Wand2,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  Board,
  ConceptImage,
  ExportResponse,
  GenerationResponse,
  HealthStatus,
  LineageStep,
} from "@/types";
import { StudioShell } from "@/components/dashboard/StudioShell";
import { BriefComposer } from "@/components/dashboard/BriefComposer";
import { ModelResponseInspector } from "@/components/dashboard/ModelResponseInspector";
import { BrushEditModal } from "@/components/dashboard/BrushEditModal";
import { VariationsModal } from "@/components/dashboard/VariationsModal";
import { PinToBoardModal } from "@/components/dashboard/PinToBoardModal";
import { ExportBriefModal } from "@/components/dashboard/ExportBriefModal";
import { CoutureStylingFolioModal } from "@/components/dashboard/CoutureStylingFolioModal";
import { VirtualFittingModal } from "@/components/dashboard/VirtualFittingModal";
import {
  COLAB_SINGLE_CELL_CODE,
  ColabConnectModal,
} from "@/components/dashboard/ColabConnectModal";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { AtelierImage } from "@/components/ui/AtelierImage";
import { cn, formatPercent } from "@/lib/utils";

const CLARIFY_QUICK_GARMENTS = [
  "Dress",
  "Coat",
  "Blazer Suit",
  "Skirt",
  "Jumpsuit",
  "Top",
  "Pants",
  "Jacket",
];

const FEEDBACK_CHIPS = [
  { label: "Shorten sleeves", text: "Make the sleeves short cap sleeves with bare forearms" },
  { label: "V-neckline collar", text: "Refine the collar into a clean V-neckline" },
  { label: "Cinched waist", text: "Add a subtly cinched waist belt" },
  { label: "Burgundy tone", text: "Shift the main fabric color to burgundy" },
  { label: "More like this", text: "Generate more variations similar to this silhouette" },
];

const COLOR_HEX_MAP: Record<string, string> = {
  burgundy: "#581825",
  crimson: "#8B1E2D",
  red: "#B01C26",
  terracotta: "#CC4E37",
  emerald: "#107C41",
  "emerald green": "#107C41",
  "forest green": "#1B4332",
  green: "#20763E",
  sage: "#9CB296",
  olive: "#6B8630",
  "midnight navy": "#1B2A4A",
  navy: "#162242",
  cobalt: "#0047AB",
  blue: "#3468B0",
  "sky blue": "#87B8E0",
  ivory: "#F8F3E8",
  cream: "#F2EBDE",
  white: "#F6F6F4",
  ecru: "#EBE1CE",
  black: "#1C1917",
  obsidian: "#1C1917",
  "obsidian black": "#181618",
  charcoal: "#3A3A3C",
  camel: "#C19468",
  beige: "#DACAB2",
  espresso: "#34261E",
  cocoa: "#54382A",
  lavender: "#B09CD6",
  blush: "#ECBAB6",
  rose: "#D48490",
  pink: "#E08AA2",
  gold: "#D4AF37",
  silver: "#C4C8CE",
};

function resolvePaletteSpec(colorName?: string | null) {
  const key = (colorName || "midnight navy").trim().toLowerCase();
  const hex =
    COLOR_HEX_MAP[key] ||
    Object.entries(COLOR_HEX_MAP).find(([k]) => key.includes(k))?.[1] ||
    "#581825";
  const label = key.replace(/\b\w/g, (c) => c.toUpperCase());
  const isLight = ["ivory", "cream", "white", "ecru", "beige"].some((k) =>
    key.includes(k)
  );
  return {
    primaryLabel: `${label} (${hex})`,
    primaryHex: hex,
    accentLabel: isLight ? "Espresso Silk (#3B2822)" : "Warm Ivory (#FFF0D1)",
    accentHex: isLight ? "#3B2822" : "#FFF0D1",
  };
}

function resolveFabricSpec(fabricName?: string | null) {
  const fab = (fabricName || "").trim().toLowerCase();
  if (fab.includes("silk") || fab.includes("satin") || fab.includes("chiffon")) {
    return {
      weight: "110 GSM · Fluid Satin Weave",
      drape: "0.86 · Liquid Bias Flow",
      finish: "Luminous Soft Sheen",
    };
  }
  if (fab.includes("linen") || fab.includes("cotton")) {
    return {
      weight: "195 GSM · Breathable Plain Weave",
      drape: "0.64 · Crisp Natural Fall",
      finish: "Matte Botanical Slub",
    };
  }
  if (fab.includes("velvet") || fab.includes("cashmere")) {
    return {
      weight: "320 GSM · Dense Plush Pile",
      drape: "0.78 · Sculptural Drape",
      finish: "Deep Light-Absorbing Pile",
    };
  }
  return {
    weight: "280 GSM · Fine Worsted Twill",
    drape: "0.72 · Architectural Flow",
    finish: "Matte Pressed with Soft Luster",
  };
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (err.code === "ECONNABORTED") {
      return "The GPU model took slightly longer than expected. Try fewer looks (e.g. 2) or retry.";
    }
    if (err.response?.status) {
      return `${fallback} (HTTP ${err.response.status}${err.response.statusText ? `: ${err.response.statusText}` : ""})`;
    }
    if (err.message) {
      return `${fallback} (${err.message})`;
    }
  }
  return fallback;
}

export default function DesignStudioPage() {
  // Backend & Colab GPU connection telemetry
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [backendReachable, setBackendReachable] = useState(false);
  const [lastAuthBlocked, setLastAuthBlocked] = useState(false);

  // Quick inline Colab connect bar state
  const [colabModalOpen, setColabModalOpen] = useState(false);
  const [copiedQuickCode, setCopiedQuickCode] = useState(false);

  // Studio design state
  const [generations, setGenerations] = useState<GenerationResponse[]>([]);
  const [activeGeneration, setActiveGeneration] =
    useState<GenerationResponse | null>(null);
  const [selectedConceptId, setSelectedConceptId] = useState<string | null>(
    null
  );
  const [lineage, setLineage] = useState<LineageStep[]>([]);
  const [composerExpanded, setComposerExpanded] = useState(true);

  // The Three-Room Atelier Experience
  const [activeRoom, setActiveRoom] = useState<"stage" | "tailor" | "passport">("stage");
  const [isArchiveCollapsed, setIsArchiveCollapsed] = useState(false);
  const [selectedGarmentPart, setSelectedGarmentPart] = useState<string>("");
  const [tailorCompareMode, setTailorCompareMode] = useState<boolean>(false);
  const [sourceConceptMap, setSourceConceptMap] = useState<Record<string, ConceptImage>>({});
  const [showTechnicalDiagnostics, setShowTechnicalDiagnostics] = useState<boolean>(false);

  const [composerPrefill, setComposerPrefill] = useState<{
    text: string;
    sketchUrl: string | null;
    referenceUrl: string | null;
    version: number;
  }>({ text: "", sketchUrl: null, referenceUrl: null, version: 0 });
  const [attachmentPreview, setAttachmentPreview] = useState<{
    title: string;
    url: string;
  } | null>(null);

  // Loading & interactive inputs
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [loadingStageText, setLoadingStageText] = useState(
    "Sending brief to your trained Fashion LoRA..."
  );
  const [clarifyAnswer, setClarifyAnswer] = useState("");
  const [feedbackInput, setFeedbackInput] = useState("");
  const [isRefining, setIsRefining] = useState(false);

  // Lightbox zoom
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Modals & boards
  const [boards, setBoards] = useState<Board[]>([]);
  const [savedConceptIds, setSavedConceptIds] = useState<Set<string>>(new Set());
  const [savedChainRootIds, setSavedChainRootIds] = useState<Set<string>>(new Set());
  const [brushTargetConcept, setBrushTargetConcept] =
    useState<ConceptImage | null>(null);
  const [variationsTargetConcept, setVariationsTargetConcept] =
    useState<ConceptImage | null>(null);
  const [pinTargetConcept, setPinTargetConcept] =
    useState<ConceptImage | null>(null);
  const [stylingFolioConcept, setStylingFolioConcept] =
    useState<ConceptImage | null>(null);
  const [stylingFolioIndex, setStylingFolioIndex] = useState<number>(1);
  const [virtualFittingConcept, setVirtualFittingConcept] =
    useState<ConceptImage | null>(null);
  const [virtualFittingIndex, setVirtualFittingIndex] = useState<number>(1);
  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [isModalSubmitting, setIsModalSubmitting] = useState(false);

  // Responsive inspector drawer
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  // Alert / feedback banner
  const [notice, setNotice] = useState<{
    message: string;
    tone: "info" | "error";
  } | null>(null);

  useEffect(() => {
    if (!notice || notice.tone === "error") return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const isModelReady =
    health?.inference_mode === "colab_remote" ||
    health?.inference_mode === "local_diffusers";

  const selectedConcept = useMemo(() => {
    if (!activeGeneration || !activeGeneration.concepts.length) return null;
    return (
      activeGeneration.concepts.find(
        (c) => c.concept_image_id === selectedConceptId
      ) || activeGeneration.concepts[0]
    );
  }, [activeGeneration, selectedConceptId]);

  const parentGeneration = useMemo(() => {
    if (!activeGeneration?.parent_generation_id) return null;
    return (
      generations.find(
        (g) => g.generation_id === activeGeneration.parent_generation_id
      ) || null
    );
  }, [activeGeneration, generations]);

  const parentConcept = useMemo(() => {
    if (activeGeneration?.generation_id && sourceConceptMap[activeGeneration.generation_id]) {
      return sourceConceptMap[activeGeneration.generation_id];
    }
    return parentGeneration?.concepts?.[0] || null;
  }, [activeGeneration, parentGeneration, sourceConceptMap]);

  const cleanActiveTitle = useMemo(() => {
    if (!activeGeneration) return "Bespoke Couture Design";
    const raw =
      activeGeneration.raw_brief_text ||
      activeGeneration.structured_brief?.category ||
      "Couture Design";
    const stripped = raw.replace(/^inpaint:\s*/i, "").trim();
    return stripped.charAt(0).toUpperCase() + stripped.slice(1);
  }, [activeGeneration]);

  const selectedConceptIndex = useMemo(() => {
    if (!activeGeneration || !selectedConcept) return 1;
    const idx = activeGeneration.concepts.findIndex(
      (c) => c.concept_image_id === selectedConcept.concept_image_id
    );
    return idx >= 0 ? idx + 1 : 1;
  }, [activeGeneration, selectedConcept]);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await api.checkHealth();
      setHealth(h);
      setBackendReachable(true);
      return h;
    } catch {
      setHealth(null);
      setBackendReachable(false);
      return null;
    }
  }, []);

  const loadLineage = useCallback(async (generationId: string) => {
    try {
      const res = await api.getGenerationLineage(generationId);
      setLineage(res.lineage || []);
    } catch {
      setLineage([]);
    }
  }, []);

  const selectGeneration = useCallback(
    (gen: GenerationResponse) => {
      setActiveGeneration(gen);
      setSelectedConceptId(gen.concepts[0]?.concept_image_id || null);
      setComposerExpanded(false);
      setTailorCompareMode(false);
      setSelectedGarmentPart("");
      setLightboxIndex(null);
      loadLineage(gen.generation_id);
      void refreshHealth();
    },
    [loadLineage, refreshHealth]
  );

  // Initial load from real FastAPI backend
  useEffect(() => {
    let active = true;

    const initStudio = async () => {
      const h = await refreshHealth();
      if (!h || !active) return;

      try {
        const [liveGens, liveBoards, liveSaved, liveChains] = await Promise.all([
          api.listGenerations(500),
          api.listBoards(),
          api.listSavedLooks().catch(() => []),
          api.listSavedPromptChains().catch(() => []),
        ]);
        if (!active) return;
        setLastAuthBlocked(false);
        setGenerations(liveGens);
        setBoards(liveBoards);
        if (Array.isArray(liveSaved)) {
          setSavedConceptIds(new Set(liveSaved.map((s) => s.concept_image_id)));
        }
        if (Array.isArray(liveChains)) {
          setSavedChainRootIds(new Set(liveChains.map((c) => c.root_generation_id)));
        }
        if (liveGens.length > 0) {
          selectGeneration(liveGens[0]);
        }
      } catch (err) {
        if (!active) return;
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setLastAuthBlocked(true);
        }
      }
    };

    initStudio();
    return () => {
      active = false;
    };
  }, [refreshHealth, selectGeneration]);

  const applyGenerationResult = useCallback(
    (gen: GenerationResponse) => {
      setActiveGeneration(gen);
      setSelectedConceptId(gen.concepts[0]?.concept_image_id || null);
      setComposerExpanded(false);
      setTailorCompareMode(false);
      setSelectedGarmentPart("");
      setLightboxIndex(null);
      setGenerations((prev) => {
        const filtered = prev.filter(
          (item) => item.generation_id !== gen.generation_id
        );
        return [gen, ...filtered];
      });
      loadLineage(gen.generation_id);
      void refreshHealth();
    },
    [loadLineage, refreshHealth]
  );

  // Connect & sync Fashion LoRA onto Colab GPU
  const handleConnectColab = async (url: string) => {
    try {
      await api.connectRemoteGpu(url);
      await refreshHealth();
      setNotice({
        message:
          "Connected to Colab GPU and synced your trained Fashion LoRA weights!",
        tone: "info",
      });
    } catch (err) {
      throw new Error(
        extractErrorMessage(
          err,
          "Could not reach Colab tunnel URL. Check that Cell 2 is still running."
        )
      );
    }
  };

  const handleDisconnectColab = async () => {
    await api.disconnectRemoteGpu();
    await refreshHealth();
    setNotice({
      message: "Disconnected remote Colab GPU worker.",
      tone: "info",
    });
  };

  const handleCopyQuickCell = async () => {
    try {
      await navigator.clipboard.writeText(COLAB_SINGLE_CELL_CODE);
      setCopiedQuickCode(true);
      setTimeout(() => setCopiedQuickCode(false), 2200);
    } catch {
      setColabModalOpen(true);
    }
  };

  const ensureReadyBeforeInference = (): boolean => {
    if (!backendReachable) {
      setNotice({
        message:
          "Start the FastAPI backend on port 8000 first so Weave can run inference and score outputs.",
        tone: "error",
      });
      return false;
    }
    if (!isModelReady) {
      setColabModalOpen(true);
      setNotice({
        message:
          "Connect your Colab T4 GPU link first so real Fashion LoRA images are generated (instead of placeholders).",
        tone: "error",
      });
      return false;
    }
    return true;
  };

  // 1. Create Generation
  const handleCreateBrief = async ({
    briefText,
    batchSize,
    sketchFile,
    referenceFile,
    preserveExistingSketch,
    preserveExistingReference,
  }: {
    briefText: string;
    batchSize: number;
    sketchFile: File | null;
    referenceFile: File | null;
    preserveExistingSketch?: boolean;
    preserveExistingReference?: boolean;
  }) => {
    if (!ensureReadyBeforeInference()) return;
    setIsGenerating(true);
    setNotice(null);
    setLoadingStageText(
      "Running Stable Diffusion 1.5 + Fashion LoRA & scoring with ResNet-50..."
    );
    const start = performance.now();

    const urlToFile = async (url: string, name: string): Promise<File | null> => {
      try {
        const resp = await fetch(url);
        if (!resp.ok) return null;
        const blob = await resp.blob();
        return new File([blob], name, { type: blob.type || "image/png" });
      } catch {
        return null;
      }
    };

    try {
      const formData = new FormData();
      formData.append("brief_text", briefText);
      formData.append("batch_size", String(batchSize));
      const resolvedSketch =
        sketchFile ||
        (preserveExistingSketch && composerPrefill.sketchUrl
          ? await urlToFile(composerPrefill.sketchUrl, "outline_sketch.png")
          : null);
      const resolvedRef =
        referenceFile ||
        (preserveExistingReference && composerPrefill.referenceUrl
          ? await urlToFile(composerPrefill.referenceUrl, "reference_photo.png")
          : null);
      if (resolvedSketch) formData.append("sketch", resolvedSketch);
      if (resolvedRef) formData.append("reference", resolvedRef);

      const res = await api.createGeneration(formData);
      const latency = Math.round(performance.now() - start);
      applyGenerationResult({
        ...res,
        _latency_ms: latency,
        _reasoning_summary: res.clarifying_question
          ? "Category wasn't specified — paused to confirm garment silhouette first."
          : `Synthesized ${res.concepts.length} bespoke concepts using your trained Fashion LoRA and evaluated category alignment.`,
      });
      setNotice({
        message: res.clarifying_question
          ? "Quick silhouette question ready before sketching."
          : `✨ Successfully generated ${res.concepts.length} couture looks (${(latency / 1000).toFixed(1)}s). ResNet evaluation complete.`,
        tone: "info",
      });
    } catch (err) {
      setNotice({
        message: extractErrorMessage(
          err,
          "Generation failed. Make sure your Colab GPU cell is active."
        ),
        tone: "error",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // 2. Answer Clarifying Question
  const handleClarifySubmit = async (answerText: string) => {
    if (!activeGeneration || !answerText.trim()) return;
    if (!ensureReadyBeforeInference()) return;
    setIsGenerating(true);
    setNotice(null);
    setLoadingStageText(
      `Merging “${answerText.trim()}” and rendering looks on GPU...`
    );
    const start = performance.now();

    try {
      const res = await api.clarifyGeneration(
        activeGeneration.generation_id,
        answerText.trim(),
        2
      );
      const latency = Math.round(performance.now() - start);
      applyGenerationResult({
        ...res,
        _latency_ms: latency,
        _reasoning_summary: `Merged clarification (“${answerText.trim()}”) and rendered ${res.concepts.length} concepts.`,
      });
      setClarifyAnswer("");
      setNotice({
        message: "Clarified and rendered on GPU!",
        tone: "info",
      });
    } catch (err) {
      setNotice({
        message: extractErrorMessage(err, "Clarification request failed."),
        tone: "error",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // 3. Conversational Feedback Tweak
  const handleSubmitFeedback = async (rawText?: string) => {
    const text = (rawText ?? feedbackInput).trim();
    if (!activeGeneration || !text) return;
    if (!ensureReadyBeforeInference()) return;

    setIsRefining(true);
    setNotice(null);
    setLoadingStageText("Routing tweak to spot-inpaint vs variations...");
    const start = performance.now();

    try {
      const fb = await api.submitFeedback(
        activeGeneration.generation_id,
        text,
        selectedConcept?.concept_image_id
      );
      const latency = Math.round(performance.now() - start);

      let hydrated: GenerationResponse | null = null;
      try {
        hydrated = await api.getGeneration(fb.new_generation_id);
      } catch {
        hydrated = null;
      }

      const nextGen: GenerationResponse = hydrated
        ? {
            ...hydrated,
            _latency_ms: latency,
            _reasoning_summary: fb.reasoning_summary,
            _target_region: fb.target_region,
          }
        : {
            generation_id: fb.new_generation_id,
            structured_brief: activeGeneration.structured_brief,
            raw_brief_text: text,
            operation_type: fb.routed_operation,
            parent_generation_id: activeGeneration.generation_id,
            sketch_url: activeGeneration.sketch_url,
            reference_url: activeGeneration.reference_url,
            created_at: new Date().toISOString(),
            concepts: fb.concepts,
            _latency_ms: latency,
            _reasoning_summary: fb.reasoning_summary,
            _target_region: fb.target_region,
          };

      if (selectedConcept) {
        setSourceConceptMap((prev) => ({
          ...prev,
          [nextGen.generation_id]: selectedConcept,
        }));
      }
      applyGenerationResult(nextGen);
      setFeedbackInput("");
      setNotice({ message: fb.reasoning_summary, tone: "info" });
    } catch (err) {
      setNotice({
        message: extractErrorMessage(err, "Refinement tweak failed."),
        tone: "error",
      });
    } finally {
      setIsRefining(false);
    }
  };

  // 4. Manual Brush Spot Inpainting
  const handleApplyBrushEdit = async (instruction: string, maskFile: File) => {
    if (!activeGeneration || !brushTargetConcept) return;
    if (!ensureReadyBeforeInference()) return;
    setIsModalSubmitting(true);
    const start = performance.now();

    try {
      const formData = new FormData();
      formData.append("concept_image_id", brushTargetConcept.concept_image_id);
      formData.append("instruction", instruction);
      formData.append("mask", maskFile);

      const res = await api.inpaintConcept(
        activeGeneration.generation_id,
        formData
      );
      const latency = Math.round(performance.now() - start);
      applyGenerationResult({
        ...res,
        _latency_ms: latency,
        _reasoning_summary: `Edited brushed selection: “${instruction}”.`,
        _target_region: "brushed selection",
      });
      setBrushTargetConcept(null);
      setNotice({ message: "Brush edit applied on GPU.", tone: "info" });
    } catch (err) {
      setNotice({
        message: extractErrorMessage(err, "Brush edit failed."),
        tone: "error",
      });
    } finally {
      setIsModalSubmitting(false);
    }
  };

  // 5. Image-to-Image Variations
  const handleGenerateVariations = async (strength: number, count: number) => {
    if (!activeGeneration || !variationsTargetConcept) return;
    if (!ensureReadyBeforeInference()) return;
    setIsModalSubmitting(true);
    const start = performance.now();

    try {
      const formData = new FormData();
      formData.append(
        "concept_image_id",
        variationsTargetConcept.concept_image_id
      );
      formData.append("strength", String(strength));
      formData.append("count", String(count));

      const res = await api.createVariations(
        activeGeneration.generation_id,
        formData
      );
      const latency = Math.round(performance.now() - start);
      applyGenerationResult({
        ...res,
        _latency_ms: latency,
        _reasoning_summary: `Explored ${count} closer variations (${Math.round(
          strength * 100
        )}% shift).`,
        _target_region: "full silhouette",
      });
      setVariationsTargetConcept(null);
      setNotice({
        message: `Generated ${count} variations on GPU.`,
        tone: "info",
      });
    } catch (err) {
      setNotice({
        message: extractErrorMessage(err, "Variation generation failed."),
        tone: "error",
      });
    } finally {
      setIsModalSubmitting(false);
    }
  };

  // 6. Save to Board
  const handlePinConcept = async ({
    boardId,
    newBoardTitle,
    annotation,
  }: {
    boardId?: string;
    newBoardTitle?: string;
    annotation: string;
  }) => {
    if (!pinTargetConcept) return;
    setIsModalSubmitting(true);
    try {
      let targetId = boardId;
      if (!targetId && newBoardTitle) {
        const created = await api.createBoard(newBoardTitle);
        targetId = created.id;
      }
      if (!targetId) throw new Error("Choose a moodboard");
      await api.pinConceptToBoard(targetId, {
        concept_image_id: pinTargetConcept.concept_image_id,
        annotation,
      });
      setBoards(await api.listBoards());
      setPinTargetConcept(null);
      setNotice({ message: "Saved look to moodboard.", tone: "info" });
    } catch (err) {
      setNotice({
        message: extractErrorMessage(err, "Could not save to moodboard."),
        tone: "error",
      });
    } finally {
      setIsModalSubmitting(false);
    }
  };

  const handleToggleSaveLook = async (concept: ConceptImage) => {
    const isSaved = savedConceptIds.has(concept.concept_image_id);
    try {
      if (isSaved) {
        await api.unsaveBestLook(concept.concept_image_id);
        setSavedConceptIds((prev) => {
          const next = new Set(prev);
          next.delete(concept.concept_image_id);
          return next;
        });
        setNotice({ message: "Removed look from Best Results.", tone: "info" });
      } else {
        await api.saveBestLook(concept.concept_image_id);
        setSavedConceptIds((prev) => new Set(prev).add(concept.concept_image_id));
        setNotice({ message: "Saved to Best Results Archive ⭐", tone: "info" });
      }
    } catch (err) {
      console.error("Failed to toggle save look:", err);
      setNotice({
        message: extractErrorMessage(err, "Could not update Best Results."),
        tone: "error",
      });
    }
  };

  const findRootGenerationId = useCallback(
    (genId: string): string => {
      const gen = generations.find((g) => g.generation_id === genId);
      if (!gen) return genId;
      let curr = gen;
      const visited = new Set<string>([curr.generation_id]);
      while (curr.parent_generation_id) {
        if (visited.has(curr.parent_generation_id)) break;
        visited.add(curr.parent_generation_id);
        const parent = generations.find(
          (g) => g.generation_id === curr.parent_generation_id
        );
        if (!parent) break;
        curr = parent;
      }
      return curr.generation_id;
    },
    [generations]
  );

  const handleToggleSaveConcept = async (conceptId: string, generationId: string) => {
    const isSaved = savedConceptIds.has(conceptId);
    try {
      if (isSaved) {
        await api.unsavePromptChain(conceptId);
        setSavedConceptIds((prev) => {
          const next = new Set(prev);
          next.delete(conceptId);
          return next;
        });
        setNotice({ message: "Unstarred step from prompt.", tone: "info" });
      } else {
        await api.savePromptChain(generationId, conceptId);
        setSavedConceptIds((prev) => new Set(prev).add(conceptId));
        setNotice({ message: "Saved step under this prompt ⭐", tone: "info" });
      }
    } catch (err) {
      console.error("Failed to toggle save concept:", err);
      setNotice({
        message: extractErrorMessage(err, "Could not update saved step."),
        tone: "error",
      });
    }
  };

  const handleToggleSaveChain = async (genId: string) => {
    const rootId = findRootGenerationId(genId);
    const chainGens = generations.filter(
      (g) => findRootGenerationId(g.generation_id) === rootId
    );
    const allChainConceptIds = chainGens.flatMap((g) =>
      g.concepts.map((c) => c.concept_image_id)
    );
    const allSaved =
      allChainConceptIds.length > 0 &&
      allChainConceptIds.every((id) => savedConceptIds.has(id));

    try {
      if (allSaved) {
        await api.unsavePromptChain(rootId);
        setSavedConceptIds((prev) => {
          const next = new Set(prev);
          allChainConceptIds.forEach((id) => next.delete(id));
          return next;
        });
        setSavedChainRootIds((prev) => {
          const next = new Set(prev);
          next.delete(rootId);
          return next;
        });
        setNotice({
          message: "Unstarred all steps in this prompt.",
          tone: "info",
        });
      } else {
        await api.savePromptChain(rootId);
        setSavedConceptIds((prev) => {
          const next = new Set(prev);
          allChainConceptIds.forEach((id) => next.add(id));
          return next;
        });
        setSavedChainRootIds((prev) => new Set(prev).add(rootId));
        setNotice({
          message: "Saved all steps under this prompt ⭐",
          tone: "info",
        });
      }
    } catch (err) {
      console.error("Failed to toggle save prompt chain:", err);
      setNotice({
        message: extractErrorMessage(err, "Could not update saved prompt chain."),
        tone: "error",
      });
    }
  };

  // 7. Export PDF Design Brief
  const handleExportBrief = async (concept: ConceptImage) => {
    try {
      const res = await api.exportConceptBrief(concept.concept_image_id);
      setExportResult(res);
    } catch (err) {
      setNotice({
        message: extractErrorMessage(err, "Could not compile PDF brief."),
        tone: "error",
      });
    }
  };

  const handleSelectLineageStep = async (generationId: string) => {
    const existing = generations.find((g) => g.generation_id === generationId);
    if (existing) {
      selectGeneration(existing);
      return;
    }
    try {
      const res = await api.getGeneration(generationId);
      selectGeneration(res);
    } catch {
      setNotice({
        message: "Could not load earlier generation step.",
        tone: "error",
      });
    }
  };

  const handleDeleteGeneration = async (generationId: string) => {
    try {
      await api.deleteGeneration(generationId);
    } catch {
      return;
    }
    setGenerations((prev) => {
      const next = prev.filter((g) => g.generation_id !== generationId);
      if (activeGeneration?.generation_id === generationId) {
        if (next.length > 0) {
          selectGeneration(next[0]);
        } else {
          setActiveGeneration(null);
          setSelectedConceptId(null);
          setLineage([]);
          setComposerExpanded(true);
        }
      }
      return next;
    });
  };

  const handleNewDesign = () => {
    setComposerPrefill((p) => ({
      text: "",
      sketchUrl: null,
      referenceUrl: null,
      version: p.version + 1,
    }));
    setComposerExpanded(true);
    setActiveGeneration(null);
    setSelectedConceptId(null);
    setLineage([]);
  };

  const handleEditActiveBrief = () => {
    if (!activeGeneration) {
      setComposerExpanded(true);
      return;
    }
    setComposerPrefill((p) => ({
      text:
        activeGeneration.raw_brief_text ||
        activeGeneration.structured_brief?.user_description ||
        "",
      sketchUrl: activeGeneration.sketch_url || null,
      referenceUrl: activeGeneration.reference_url || null,
      version: p.version + 1,
    }));
    setComposerExpanded(true);
  };

  const isBusy = isGenerating || isRefining;

  // Multi-stage realistic progress indicator across ML pipeline phases
  useEffect(() => {
    if (!isBusy) {
      setGenerationProgress(0);
      return;
    }
    const stages = [
      { text: "Structuring couture brief & silhouette attributes...", pct: 22 },
      { text: "Harmonizing fabric drape & bespoke silhouette proportions...", pct: 48 },
      { text: "Rendering high-resolution atelier master passes...", pct: 76 },
      { text: "Validating silhouette accuracy & textile harmony...", pct: 92 },
    ];
    let step = 0;
    setLoadingStageText(stages[0].text);
    setGenerationProgress(stages[0].pct);

    const interval = setInterval(() => {
      step++;
      if (step < stages.length) {
        setLoadingStageText(stages[step].text);
        setGenerationProgress(stages[step].pct);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [isBusy]);

  // Keyboard controls for Lightbox navigation
  useEffect(() => {
    if (lightboxIndex === null || !activeGeneration) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev !== null
            ? (prev - 1 + activeGeneration.concepts.length) %
              activeGeneration.concepts.length
            : null
        );
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev !== null ? (prev + 1) % activeGeneration.concepts.length : null
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, activeGeneration]);

  return (
    <StudioShell
      pageTitle="Design Studio"
      pageSubtitle="Haute Couture Collection Studio"
      health={health}
      backendReachable={backendReachable}
      lastAuthBlocked={lastAuthBlocked}
      onRefreshHealth={refreshHealth}
      onOpenColabConnect={() => setColabModalOpen(true)}
      generations={generations}
      activeGenerationId={activeGeneration?.generation_id}
      onSelectGeneration={selectGeneration}
      onDeleteGeneration={handleDeleteGeneration}
      onNewDesign={handleNewDesign}
      activeRoom={activeRoom}
      onRoomChange={setActiveRoom}
      isArchiveCollapsed={isArchiveCollapsed}
      onToggleArchiveCollapse={() => setIsArchiveCollapsed((v) => !v)}
      savedChainRootIds={savedChainRootIds}
      onToggleSaveChain={handleToggleSaveChain}
      savedConceptIds={savedConceptIds}
      onToggleSaveConcept={handleToggleSaveConcept}
      rightActions={
        <div className="flex items-center gap-2">
          {activeGeneration && !composerExpanded && (
            <AtelierButton
              variant="outline"
              size="sm"
              onClick={() => {
                setComposerPrefill((p) => ({
                  text: "",
                  sketchUrl: null,
                  referenceUrl: null,
                  version: p.version + 1,
                }));
                setComposerExpanded(true);
              }}
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              New Brief
            </AtelierButton>
          )}
          <AtelierButton
            variant="ghost"
            size="sm"
            onClick={() => setMobileInspectorOpen((v) => !v)}
            className="xl:hidden"
          >
            <Activity className="h-3.5 w-3.5 mr-1" />
            Response
          </AtelierButton>
        </div>
      }
    >
      {/* Inline Notification / Error Alert */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={cn(
              "mb-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs font-medium",
              notice.tone === "info"
                ? "border-luxury-cocoa/30 bg-luxury-sidebar text-luxury-espresso"
                : "border-luxury-burgundy/40 bg-luxury-burgundy-soft text-luxury-burgundy"
            )}
          >
            <div className="flex items-center gap-2">
              {notice.tone === "info" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-luxury-burgundy" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{notice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="rounded-full p-1 hover:bg-black/10"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Studio Engine Standing By Strip (Quiet, elegant hairline notification) */}
      {backendReachable && !isModelReady && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-full border border-atelier-border/80 bg-luxury-card/75 backdrop-blur-md px-4 py-2 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <p className="text-xs text-luxury-espresso font-medium truncate">
              <span className="font-semibold text-luxury-burgundy">Studio Engine standing by.</span> Connect cloud accelerator to begin synthesizing looks.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <AtelierButton
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyQuickCell}
              className="text-xs"
            >
              {copiedQuickCode ? (
                <>
                  <Check className="h-3 w-3 mr-1 text-luxury-burgundy" />
                  Copied Cell
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 mr-1" />
                  Copy Cell
                </>
              )}
            </AtelierButton>

            <AtelierButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setColabModalOpen(true)}
              className="text-xs"
            >
              <PlugZap className="h-3 w-3 mr-1" />
              Connect Studio Engine
            </AtelierButton>
          </div>
        </div>
      )}

      {/* Mobile Collapsible Model Response Inspector */}
      <AnimatePresence>
        {mobileInspectorOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="xl:hidden mb-6 overflow-hidden"
          >
            <ModelResponseInspector
              generation={activeGeneration}
              selectedConcept={selectedConcept}
              lineage={lineage}
              onSelectLineageStep={handleSelectLineageStep}
              health={health}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* THE THREE-ROOM ATELIER EXPERIENCE */}
      <div className="space-y-6 xl:min-h-[calc(100vh-7.75rem)]">
        {/* ROOM 01: THE GRAND STAGE */}
        {activeRoom === "stage" && (
          <div className="space-y-6 min-w-0">
            {/* Prompt Composer */}
            <AnimatePresence initial={false}>
              {(composerExpanded || !activeGeneration) && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  {activeGeneration && composerExpanded && (
                    <button
                      type="button"
                      onClick={() => setComposerExpanded(false)}
                      className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-luxury-cocoa hover:text-luxury-espresso"
                    >
                      <X className="h-3.5 w-3.5" />
                      Back to current looks
                    </button>
                  )}
                  <BriefComposer
                    onSubmit={handleCreateBrief}
                    isGenerating={isGenerating}
                    initialBriefText={composerPrefill.text}
                    initialSketchUrl={composerPrefill.sketchUrl}
                    initialReferenceUrl={composerPrefill.referenceUrl}
                    prefillVersion={composerPrefill.version}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Active Brief Header with persistent thumbnails */}
            {activeGeneration && !composerExpanded && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-atelier-border-subtle pb-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-luxury-burgundy font-semibold">
                    <span>{activeGeneration.structured_brief?.category || "Design"}</span>
                    <span>·</span>
                    <span>{activeGeneration.concepts.length} Options</span>
                    {activeGeneration.structured_brief?.color_mode === "multi" && (
                      <>
                        <span>·</span>
                        <span className="rounded-full bg-luxury-burgundy-soft px-2 py-0.5 text-[10px] tracking-normal normal-case text-luxury-burgundy">
                          Multi-Colorway
                        </span>
                      </>
                    )}
                  </div>
                  <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-luxury-espresso tracking-tight">
                    &ldquo;{cleanActiveTitle}&rdquo;
                  </h1>

                  {(activeGeneration.sketch_url || activeGeneration.reference_url) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {activeGeneration.sketch_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setAttachmentPreview({
                              title: "Attached Outline Sketch",
                              url: activeGeneration.sketch_url!,
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-sidebar pl-1 pr-3 py-1 text-[11px] font-medium text-luxury-espresso hover:bg-luxury-tint transition-colors"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeGeneration.sketch_url}
                            alt="Attached outline sketch"
                            className="h-6 w-6 rounded-full object-cover border border-atelier-border bg-white"
                          />
                          <span>Outline Sketch</span>
                        </button>
                      )}
                      {activeGeneration.reference_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setAttachmentPreview({
                              title: "Attached Inspiration Photo",
                              url: activeGeneration.reference_url!,
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-full border border-luxury-burgundy/35 bg-luxury-burgundy-soft pl-1 pr-3 py-1 text-[11px] font-medium text-luxury-espresso hover:bg-luxury-sidebar transition-colors"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeGeneration.reference_url}
                            alt="Attached reference"
                            className="h-6 w-6 rounded-full object-cover border border-atelier-border"
                          />
                          <span>Reference Photo</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <AtelierButton
                    variant="outline"
                    size="sm"
                    onClick={handleEditActiveBrief}
                  >
                    <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                    Edit Brief
                  </AtelierButton>
                </div>
              </div>
            )}

            {/* Non-Destructive Generation Banner */}
            {isBusy && (
              <div className="rounded-3xl border border-atelier-border bg-luxury-card p-5 sm:p-6 shadow-atelier space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy border border-luxury-burgundy/20">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-editorial text-xl font-semibold text-luxury-espresso truncate">
                        Synthesizing Bespoke Atelier Look...
                      </p>
                      <p className="text-xs text-luxury-cocoa mt-0.5 truncate">
                        {loadingStageText}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-luxury-burgundy bg-luxury-sidebar px-3 py-1 rounded-full border border-atelier-border-subtle shrink-0">
                    {generationProgress}%
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-luxury-sidebar overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-luxury-cocoa via-luxury-burgundy to-luxury-espresso transition-all duration-700 ease-out"
                    style={{ width: `${generationProgress}%` }}
                  />
                </div>

                {(!activeGeneration || activeGeneration.concepts.length === 0) && (
                  <div className="grid grid-cols-2 gap-5 pt-2">
                    {[0, 1].map((idx) => (
                      <div
                        key={idx}
                        className="aspect-square rounded-2xl border border-atelier-border-subtle bg-luxury-sidebar/50 animate-pulse flex items-center justify-center text-luxury-cocoa/50 text-xs font-medium"
                      >
                        Rendering Look {idx + 1}...
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Clarifying Question Banner */}
            {activeGeneration &&
              activeGeneration.clarifying_question &&
              activeGeneration.concepts.length === 0 && (
                <div className="rounded-2xl border border-luxury-burgundy/40 bg-luxury-card p-6 space-y-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy">
                      <HelpCircle className="h-4 w-4" />
                    </span>
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-luxury-burgundy">
                        Studio paused to confirm silhouette
                      </span>
                      <h2 className="font-editorial text-2xl font-semibold text-luxury-espresso">
                        {activeGeneration.clarifying_question}
                      </h2>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {CLARIFY_QUICK_GARMENTS.map((garment) => (
                      <button
                        key={garment}
                        type="button"
                        onClick={() => handleClarifySubmit(garment)}
                        className="rounded-full border border-atelier-border bg-luxury-ivory px-3.5 py-1.5 text-xs font-medium text-luxury-espresso hover:border-luxury-burgundy hover:bg-luxury-burgundy-soft transition-colors"
                      >
                        + {garment}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleClarifySubmit(clarifyAnswer);
                    }}
                    className="flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-ivory px-4 py-1.5 focus-within:border-luxury-burgundy"
                  >
                    <MessageSquare className="h-4 w-4 text-luxury-cocoa shrink-0" />
                    <input
                      type="text"
                      value={clarifyAnswer}
                      onChange={(e) => setClarifyAnswer(e.target.value)}
                      placeholder="Or specify silhouette details..."
                      className="flex-1 min-w-0 bg-transparent text-sm text-luxury-espresso placeholder:text-luxury-cocoa/65 focus:outline-none py-1"
                    />
                    <AtelierButton
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!clarifyAnswer.trim()}
                    >
                      Generate Looks
                      <Sparkles className="h-3.5 w-3.5 ml-1.5" />
                    </AtelierButton>
                  </form>
                </div>
              )}

            {/* GRAND STAGE: Cinematic Presentation */}
            {activeGeneration && activeGeneration.concepts.length > 0 && (
              <div
                className={cn(
                  "space-y-8 transition-opacity duration-200",
                  isBusy && "opacity-55 pointer-events-none"
                )}
              >
                {/* Single Focus or Dual Runway Grid */}
                <div
                  className={cn(
                    "grid gap-6 sm:gap-8 mx-auto",
                    activeGeneration.concepts.length === 1
                      ? "grid-cols-1 max-w-xl"
                      : "grid-cols-1 md:grid-cols-2 max-w-4xl"
                  )}
                >
                  {activeGeneration.concepts.map((concept, idx) => {
                    const isSelected =
                      selectedConcept?.concept_image_id ===
                      concept.concept_image_id;
                    return (
                      <motion.div
                        key={concept.concept_image_id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: idx * 0.05 }}
                        onClick={() =>
                          setSelectedConceptId(concept.concept_image_id)
                        }
                        className={cn(
                          "group relative cursor-pointer rounded-3xl border bg-luxury-card overflow-hidden transition-all duration-300",
                          isSelected
                            ? "border-luxury-burgundy ring-2 ring-luxury-burgundy/30 shadow-atelier-elevated"
                            : "border-atelier-border hover:border-luxury-cocoa/50 shadow-atelier hover:shadow-atelier-elevated"
                        )}
                      >
                        <div className="p-4 sm:p-5">
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedConceptId(concept.concept_image_id);
                              setLightboxIndex(idx);
                            }}
                            className="group/img relative overflow-hidden rounded-2xl bg-luxury-ivory cursor-zoom-in border border-atelier-border-subtle shadow-xs"
                          >
                            <div className="transition-transform duration-500 ease-out group-hover/img:scale-[1.03]">
                              <AtelierImage
                                src={concept.url}
                                alt={`Look ${idx + 1}: ${concept.predicted_category}`}
                                aspectRatio="aspect-square"
                              />
                            </div>

                            {/* Floating Minimal Badges */}
                            <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10">
                              <span
                                className={cn(
                                  "rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur-md shadow-xs",
                                  isSelected
                                    ? "bg-luxury-burgundy text-luxury-card"
                                    : "bg-black/60 text-white"
                                )}
                              >
                                Look {idx + 1}
                              </span>
                              {activeGeneration.structured_brief
                                ?.concept_colors?.[idx] && (
                                <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#3B3030] capitalize backdrop-blur-md shadow-xs">
                                  {
                                    activeGeneration.structured_brief
                                      .concept_colors[idx]
                                  }
                                </span>
                              )}
                            </div>

                            {/* Zoom prompt on image hover */}
                            <div className="absolute inset-0 bg-black/15 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center pointer-events-none z-10">
                              <span className="rounded-full bg-luxury-card/95 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-luxury-espresso shadow-atelier flex items-center gap-1.5 border border-atelier-border">
                                <Maximize2 className="h-3.5 w-3.5 text-luxury-burgundy" />
                                Inspect Full Look
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Minimalist Look Tagline */}
                        <div className="border-t border-atelier-border/70 bg-luxury-sidebar/40 px-5 py-3 flex items-center justify-between">
                          <span className="text-xs font-semibold text-luxury-espresso">
                            {concept.predicted_category}
                          </span>
                          <span className="text-[11px] text-luxury-cocoa font-medium">
                            Haute Couture Spec
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* THE FLOATING CREATIVE DOCK */}
                <div className="max-w-2xl mx-auto rounded-3xl border border-atelier-border/90 bg-luxury-card/95 backdrop-blur-md p-3 sm:p-4 shadow-atelier-elevated flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AtelierButton
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveRoom("tailor")}
                    >
                      <Scissors className="h-3.5 w-3.5 mr-1.5" />
                      Enter Tailor&apos;s Bench
                    </AtelierButton>
                    <AtelierButton
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveRoom("passport")}
                    >
                      <FileText className="h-3.5 w-3.5 mr-1.5" />
                      Garment Passport
                    </AtelierButton>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                    {selectedConcept && (
                      <>
                        <button
                          type="button"
                          onClick={() => setVariationsTargetConcept(selectedConcept)}
                          className="rounded-xl border border-atelier-border bg-luxury-ivory p-2 text-luxury-espresso hover:border-luxury-burgundy hover:bg-luxury-sidebar transition-colors"
                          title="Explore variations"
                        >
                          <CopyCheck className="h-3.5 w-3.5 text-luxury-burgundy" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVirtualFittingIndex(selectedConceptIndex);
                            setVirtualFittingConcept(selectedConcept);
                          }}
                          className="rounded-xl border border-luxury-burgundy/30 bg-luxury-burgundy-soft/70 p-2 text-luxury-burgundy hover:bg-luxury-burgundy hover:text-white transition-colors"
                          title="3D Virtual Fitting"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStylingFolioIndex(selectedConceptIndex);
                            setStylingFolioConcept(selectedConcept);
                          }}
                          className="rounded-xl border border-atelier-border bg-luxury-ivory p-2 text-luxury-espresso hover:border-luxury-burgundy hover:bg-luxury-sidebar transition-colors"
                          title="Runway Styling Folio"
                        >
                          <Gem className="h-3.5 w-3.5 text-luxury-burgundy" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPinTargetConcept(selectedConcept)}
                          className="rounded-xl border border-atelier-border bg-luxury-ivory p-2 text-luxury-espresso hover:border-luxury-burgundy hover:bg-luxury-sidebar transition-colors"
                          title="Pin to Moodboard"
                        >
                          <Bookmark className="h-3.5 w-3.5 text-luxury-burgundy" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedConcept && activeGeneration) {
                              handleToggleSaveConcept(
                                selectedConcept.concept_image_id,
                                activeGeneration.generation_id
                              );
                            }
                          }}
                          className={`rounded-xl border p-2 transition-colors ${
                            selectedConcept && savedConceptIds.has(selectedConcept.concept_image_id)
                              ? "border-amber-400 bg-amber-500/10 text-amber-500 shadow-2xs"
                              : "border-atelier-border bg-luxury-ivory text-luxury-espresso hover:border-luxury-burgundy hover:bg-luxury-sidebar"
                          }`}
                          title={
                            selectedConcept && savedConceptIds.has(selectedConcept.concept_image_id)
                              ? "Step Saved in Best Results ⭐ (click to unstar)"
                              : "Save this step under this prompt ⭐"
                          }
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              selectedConcept && savedConceptIds.has(selectedConcept.concept_image_id)
                                ? "fill-amber-400 text-amber-500"
                                : "text-luxury-burgundy hover:text-amber-500"
                            }`}
                          />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ROOM 02: THE TAILOR'S BENCH - THE EDITORIAL TAILOR'S ATELIER */}
        {activeRoom === "tailor" && (
          <div className="space-y-6">
            {!activeGeneration || !selectedConcept ? (
              <div className="py-20 text-center max-w-lg mx-auto space-y-4">
                <Scissors className="h-10 w-10 text-luxury-burgundy mx-auto" />
                <h3 className="font-editorial text-2xl font-semibold text-luxury-espresso">
                  The Tailor&apos;s Bench is Clear
                </h3>
                <p className="text-xs text-luxury-cocoa leading-relaxed">
                  Select or generate a garment look from The Grand Stage to begin precision alterations, garment-part tailoring, and fabric color shifts.
                </p>
                <AtelierButton
                  variant="primary"
                  size="md"
                  onClick={() => setActiveRoom("stage")}
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                  Go to The Grand Stage
                </AtelierButton>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
                {/* LEFT: THE GARMENT - OPEN GALLERY PRESENTATION (6 cols) */}
                <div className="lg:col-span-6 space-y-5">
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-luxury-burgundy">
                      The Garment · Gallery Presentation
                    </span>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-luxury-espresso tracking-tight">
                      Look № 0{selectedConceptIndex} — {selectedConcept.predicted_category}
                    </h2>
                    <p className="text-xs text-luxury-cocoa/85 font-medium">
                      {cleanActiveTitle}
                    </p>
                  </div>

                  {/* Ambient Champagne Glow & Editorial Garment Canvas */}
                  <div className="relative group/canvas">
                    {/* Ambient Champagne / Burgundy Glow */}
                    <div className="absolute -inset-3 bg-gradient-to-tr from-[#D4AF37]/15 via-luxury-burgundy/10 to-transparent blur-2xl -z-10 rounded-3xl pointer-events-none" />

                    <div
                      onClick={() => setLightboxIndex(selectedConceptIndex - 1)}
                      className="relative overflow-hidden rounded-2xl bg-luxury-ivory cursor-zoom-in shadow-atelier-elevated ring-1 ring-[#D4AF37]/25 transition-transform duration-500 ease-out group-hover/canvas:scale-[1.01]"
                    >
                      <AtelierImage
                        src={tailorCompareMode && parentConcept ? parentConcept.url : selectedConcept.url}
                        alt={`Tailor Look ${selectedConceptIndex}`}
                        aspectRatio="aspect-square"
                      />

                      {/* Discreet Floating Badges */}
                      <div className="absolute top-3.5 left-3.5">
                        <span className="rounded-full bg-black/60 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white shadow-xs">
                          {tailorCompareMode
                            ? "Original Silhouette"
                            : selectedGarmentPart
                              ? `Active Cut · ${selectedGarmentPart}`
                              : "Active Cut"}
                        </span>
                      </div>

                      <div className="absolute bottom-3.5 right-3.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxIndex(selectedConceptIndex - 1);
                          }}
                          className="rounded-full bg-black/55 backdrop-blur-md p-2 text-white hover:bg-black/80 transition-colors shadow-xs"
                          title="Zoom to full scale"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Underneath: Typographic Comparison & Multi-Look Navigation */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    {parentGeneration && parentConcept ? (
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-[10px] uppercase tracking-wider text-luxury-cocoa font-semibold">
                          View:
                        </span>
                        <button
                          type="button"
                          onClick={() => setTailorCompareMode(false)}
                          className={cn(
                            "cursor-pointer pb-0.5 transition-colors font-medium text-xs",
                            !tailorCompareMode
                              ? "text-luxury-espresso font-semibold border-b-2 border-luxury-burgundy"
                              : "text-luxury-cocoa hover:text-luxury-espresso border-b-2 border-transparent"
                          )}
                        >
                          Refined Cut
                        </button>
                        <span className="text-luxury-cocoa/40">·</span>
                        <button
                          type="button"
                          onClick={() => setTailorCompareMode(true)}
                          className={cn(
                            "cursor-pointer pb-0.5 transition-colors font-medium text-xs",
                            tailorCompareMode
                              ? "text-luxury-espresso font-semibold border-b-2 border-luxury-burgundy"
                              : "text-luxury-cocoa hover:text-luxury-espresso border-b-2 border-transparent"
                          )}
                        >
                          Original Silhouette
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-luxury-cocoa/75 font-medium">
                        Master Couture Render · Single Look
                      </div>
                    )}

                    {activeGeneration.concepts.length > 1 && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-[10px] uppercase tracking-wider text-luxury-cocoa font-semibold">
                          Look:
                        </span>
                        {activeGeneration.concepts.map((c, i) => (
                          <button
                            key={c.concept_image_id}
                            type="button"
                            onClick={() => setSelectedConceptId(c.concept_image_id)}
                            className={cn(
                              "cursor-pointer px-2 py-0.5 rounded-full text-xs transition-colors",
                              selectedConcept.concept_image_id === c.concept_image_id
                                ? "bg-luxury-burgundy text-white font-medium"
                                : "text-luxury-cocoa hover:text-luxury-espresso"
                            )}
                          >
                            № 0{i + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT: THE ART OF REFINEMENT - BORDERLESS EDITORIAL WORKSPACE (6 cols) */}
                <div className="lg:col-span-6 rounded-3xl bg-luxury-card/60 dark:bg-[#251D1D]/75 backdrop-blur-md p-6 sm:p-8 space-y-6">
                  {/* Console Header */}
                  <div className="flex items-center justify-between pb-1">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-luxury-burgundy">
                        The Art of Refinement
                      </span>
                      <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-luxury-espresso tracking-tight">
                        Couture Alterations
                      </h2>
                    </div>
                  </div>

                  {/* Fine Champagne Hairline Separator */}
                  <div className="h-px bg-gradient-to-r from-[#D4AF37]/35 via-atelier-border-subtle to-transparent" />

                  {/* 1. SELECT GARMENT REGION - Text-Based Selections */}
                  <div className="space-y-3">
                    <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-luxury-burgundy block">
                      Select Garment Region
                    </span>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                      {[
                        "Collar & Lapel",
                        "Sleeves & Cuffs",
                        "Waistline",
                        "Hemline",
                        "Fabric Texture",
                        "Full Silhouette",
                      ].map((part) => {
                        const isPartActive = selectedGarmentPart === part;
                        return (
                          <button
                            key={part}
                            type="button"
                            onClick={() => {
                              if (selectedGarmentPart === part) {
                                setSelectedGarmentPart("");
                                return;
                              }
                              setSelectedGarmentPart(part);
                              const partPrompts: Record<string, string> = {
                                "Collar & Lapel": "Refine the collar and lapels with sharper architectural tailoring",
                                "Sleeves & Cuffs": "Make the sleeves short cap sleeves with clean tailored cuffs",
                                "Waistline": "Sculpt a cinched waistline with balanced pleating",
                                "Hemline": "Refine the hemline with clean draped proportions",
                                "Fabric Texture": "Shift the main fabric material to matte silk crepe",
                                "Full Silhouette": "Reimagine the overall silhouette with structured editorial tailoring",
                              };
                              setFeedbackInput(partPrompts[part] || `Refine the ${part.toLowerCase()}`);
                            }}
                            className={cn(
                              "cursor-pointer pb-1 text-xs tracking-wide transition-all",
                              isPartActive
                                ? "text-luxury-espresso font-semibold border-b-2 border-luxury-burgundy"
                                : "text-luxury-cocoa hover:text-luxury-espresso border-b-2 border-transparent"
                            )}
                          >
                            {part}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fine Champagne Hairline Separator */}
                  <div className="h-px bg-atelier-border-subtle/60" />

                  {/* 2. FABRIC & COLOUR - Actual Circular Colour Swatches */}
                  <div className="space-y-3">
                    <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-luxury-burgundy block">
                      Fabric &amp; Colour Palette
                    </span>
                    <div className="flex items-center gap-5 sm:gap-6 flex-wrap pt-1">
                      {[
                        { name: "Grand Cru", hex: "#664343" },
                        { name: "Midnight", hex: "#1B2A4A" },
                        { name: "Warm Ivory", hex: "#FFF0D1" },
                        { name: "Obsidian", hex: "#1C1917" },
                        { name: "Camel", hex: "#C19A6B" },
                        { name: "Forest", hex: "#1B4332" },
                      ].map((swatch) => (
                        <button
                          key={swatch.name}
                          type="button"
                          onClick={() => handleSubmitFeedback(`Shift fabric colorway to ${swatch.name}`)}
                          className="flex flex-col items-center gap-1.5 group cursor-pointer"
                        >
                          <span
                            className="h-8 w-8 rounded-full border border-black/20 shadow-xs transition-transform duration-200 group-hover:scale-115 group-hover:ring-2 group-hover:ring-luxury-burgundy/50"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span className="text-[10px] text-luxury-cocoa group-hover:text-luxury-espresso font-medium transition-colors">
                            {swatch.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Fine Champagne Hairline Separator */}
                  <div className="h-px bg-atelier-border-subtle/60" />

                  {/* 3. SUGGESTED ALTERATIONS - Understated Text Actions */}
                  <div className="space-y-3">
                    <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-luxury-burgundy block">
                      Suggested Alterations
                    </span>
                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
                      {FEEDBACK_CHIPS.map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSubmitFeedback(chip.text)}
                          className="text-luxury-cocoa hover:text-luxury-burgundy transition-colors cursor-pointer flex items-center gap-1.5 font-medium group"
                        >
                          <span className="text-[#D4AF37] text-[10px] group-hover:scale-125 transition-transform">✦</span>
                          <span className="underline decoration-atelier-border-subtle underline-offset-4 group-hover:decoration-luxury-burgundy">
                            {chip.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Fine Champagne Hairline Separator */}
                  <div className="h-px bg-atelier-border-subtle/60" />

                  {/* 4. DEDICATED QUICK REFINEMENT & CREATIVE DIRECTION */}
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-luxury-burgundy flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-luxury-burgundy" />
                        Quick Refinement &amp; Creative Direction
                      </span>
                      <span className="text-[11px] text-luxury-cocoa/75 font-medium">
                        Look № 0{selectedConceptIndex}
                      </span>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSubmitFeedback();
                      }}
                      className="space-y-3"
                    >
                      <div className="flex items-center gap-2 rounded-2xl border border-atelier-border bg-luxury-ivory/80 dark:bg-[#1C1616]/80 px-3.5 py-2 focus-within:border-luxury-burgundy focus-within:ring-1 focus-within:ring-luxury-burgundy/40 shadow-xs transition-all">
                        <MessageSquare className="h-4 w-4 text-luxury-cocoa shrink-0" />
                        <input
                          type="text"
                          value={feedbackInput}
                          onChange={(e) => setFeedbackInput(e.target.value)}
                          disabled={isBusy}
                          placeholder="Type a quick tweak (e.g. “Make it sleeveless”, “Add a silk sash”, “Shorten hemlines”)..."
                          className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-luxury-espresso placeholder:text-luxury-cocoa/55 focus:outline-none py-0.5"
                        />
                        <AtelierButton
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={!feedbackInput.trim() || isBusy}
                          className="px-4 py-1.5 text-xs shadow-hairline shrink-0"
                        >
                          {isRefining ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                              Refining...
                            </>
                          ) : (
                            <>
                              Apply Revision
                              <Send className="h-3.5 w-3.5 ml-1.5" />
                            </>
                          )}
                        </AtelierButton>
                      </div>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setActiveRoom("stage")}
                          className="text-luxury-cocoa hover:text-luxury-espresso flex items-center gap-1.5 font-medium transition-colors cursor-pointer"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          The Grand Stage
                        </button>
                        {feedbackInput && (
                          <button
                            type="button"
                            onClick={() => setFeedbackInput("")}
                            className="text-[11px] text-luxury-cocoa/60 hover:text-luxury-burgundy cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ROOM 03: THE GARMENT PASSPORT */}
        {activeRoom === "passport" && (
          <div className="space-y-6">
            {!activeGeneration || !selectedConcept ? (
              <div className="rounded-3xl border border-atelier-border bg-luxury-card p-12 text-center max-w-lg mx-auto space-y-4">
                <FileText className="h-10 w-10 text-luxury-burgundy mx-auto" />
                <h3 className="font-editorial text-2xl font-semibold text-luxury-espresso">
                  No Active Garment Passport
                </h3>
                <p className="text-xs text-luxury-cocoa">
                  Generate or select a look from The Grand Stage to inspect textile fabrication specifications, silhouette anatomy, and export production tech packs.
                </p>
                <AtelierButton
                  variant="primary"
                  size="md"
                  onClick={() => setActiveRoom("stage")}
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                  Go to The Grand Stage
                </AtelierButton>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Passport Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-atelier-border-subtle pb-5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-luxury-burgundy-soft px-3 py-0.5 text-[10px] font-semibold tracking-wider uppercase text-luxury-burgundy">
                        Certified Atelier Dossier
                      </span>
                      <span className="text-xs text-luxury-cocoa font-medium">
                        Look #{selectedConceptIndex}
                      </span>
                    </div>
                    <h2 className="font-editorial text-3xl font-semibold text-luxury-espresso">
                      {cleanActiveTitle}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <AtelierButton
                      variant="outline"
                      size="sm"
                      onClick={() => handleExportBrief(selectedConcept)}
                    >
                      <FileText className="h-3.5 w-3.5 mr-1.5 text-luxury-burgundy" />
                      Download Tech Pack PDF
                    </AtelierButton>
                    <AtelierButton
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveRoom("stage")}
                    >
                      Back to Stage
                      <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                    </AtelierButton>
                  </div>
                </div>

                {/* Three Dossier Cards */}
                {(() => {
                  const activeColor =
                    activeGeneration.structured_brief?.color ||
                    activeGeneration.structured_brief?.concept_colors?.[
                      selectedConceptIndex - 1
                    ] ||
                    activeGeneration.structured_brief?.concept_colors?.[0] ||
                    null;
                  const fabSpec = resolveFabricSpec(
                    activeGeneration.structured_brief?.fabric
                  );
                  const palSpec = resolvePaletteSpec(activeColor);
                  return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Card 1: Textile & Drape DNA */}
                  <div className="rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-atelier space-y-4">
                    <div className="flex items-center gap-2.5 border-b border-atelier-border-subtle pb-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy">
                        <Layers className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-editorial text-base font-semibold text-luxury-espresso">
                          Textile &amp; Drape DNA
                        </h3>
                        <p className="text-[10px] text-luxury-cocoa">Fabrication Metrics</p>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="flex justify-between items-center py-1 border-b border-atelier-border-subtle">
                        <span className="text-luxury-cocoa">Fabric Class</span>
                        <span className="font-semibold text-luxury-espresso capitalize">
                          {activeGeneration.structured_brief?.fabric || "Structured Atelier Blend"}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-atelier-border-subtle">
                        <span className="text-luxury-cocoa">Weave &amp; Weight</span>
                        <span className="font-semibold text-luxury-espresso">{fabSpec.weight}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-atelier-border-subtle">
                        <span className="text-luxury-cocoa">Drape Coefficient</span>
                        <span className="font-semibold text-luxury-espresso">{fabSpec.drape}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-luxury-cocoa">Surface Finish</span>
                        <span className="font-semibold text-luxury-espresso">{fabSpec.finish}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Silhouette & Cut Taxonomy */}
                  <div className="rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-atelier space-y-4">
                    <div className="flex items-center gap-2.5 border-b border-atelier-border-subtle pb-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy">
                        <Scissors className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-editorial text-base font-semibold text-luxury-espresso">
                          Silhouette &amp; Cut
                        </h3>
                        <p className="text-[10px] text-luxury-cocoa">Anatomical Architecture</p>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="flex justify-between items-center py-1 border-b border-atelier-border-subtle">
                        <span className="text-luxury-cocoa">Garment Category</span>
                        <span className="font-semibold text-luxury-espresso">
                          {selectedConcept.predicted_category}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-atelier-border-subtle">
                        <span className="text-luxury-cocoa">Fit Profile</span>
                        <span className="font-semibold text-luxury-espresso capitalize">
                          {activeGeneration.structured_brief?.style || "Relaxed Tailored Fit"}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-atelier-border-subtle">
                        <span className="text-luxury-cocoa">Seam Construction</span>
                        <span className="font-semibold text-luxury-espresso">Bound French Seams</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-luxury-cocoa">Mood</span>
                        <span className="font-semibold text-luxury-espresso capitalize">
                          {activeGeneration.structured_brief?.mood || "Studio Editorial"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card 3: Certified Palette Swatches */}
                  <div className="rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-atelier space-y-4">
                    <div className="flex items-center gap-2.5 border-b border-atelier-border-subtle pb-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-burgundy-soft text-luxury-burgundy">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-editorial text-base font-semibold text-luxury-espresso">
                          Certified Palette
                        </h3>
                        <p className="text-[10px] text-luxury-cocoa">Color Specification</p>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between py-1 border-b border-atelier-border-subtle">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-4 w-4 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: palSpec.primaryHex }}
                          />
                          <span className="text-luxury-cocoa">Primary Tone</span>
                        </div>
                        <span className="font-semibold text-luxury-espresso">{palSpec.primaryLabel}</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-atelier-border-subtle">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-4 w-4 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: palSpec.accentHex }}
                          />
                          <span className="text-luxury-cocoa">Lining / Accent</span>
                        </div>
                        <span className="font-semibold text-luxury-espresso">{palSpec.accentLabel}</span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <div className="flex items-center gap-2">
                          <span className="h-4 w-4 rounded-full bg-[#D4AF37] border border-black/15 shrink-0" />
                          <span className="text-luxury-cocoa">Hardware Trim</span>
                        </div>
                        <span className="font-semibold text-luxury-espresso">Antique Gold (#D4AF37)</span>
                      </div>
                    </div>
                  </div>
                </div>
                  );
                })()}

                {/* Production Export Center */}
                <div className="rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-atelier space-y-4">
                  <div className="flex items-center justify-between gap-3 border-b border-atelier-border-subtle pb-3">
                    <div>
                      <h3 className="font-editorial text-lg font-semibold text-luxury-espresso">
                        Production Export Center
                      </h3>
                      <p className="text-xs text-luxury-cocoa">
                        Export production-ready files, 3D simulations, and couture runway styling folios.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => handleExportBrief(selectedConcept)}
                      className="flex flex-col items-start gap-2 rounded-2xl border border-atelier-border bg-luxury-ivory p-4 text-left hover:border-luxury-burgundy hover:bg-luxury-sidebar transition-all shadow-2xs group"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-luxury-burgundy-soft text-luxury-burgundy group-hover:scale-105 transition-transform">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-luxury-espresso">Tech Pack PDF</p>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">Manufacturing specifications &amp; measurements</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStylingFolioIndex(selectedConceptIndex);
                        setStylingFolioConcept(selectedConcept);
                      }}
                      className="flex flex-col items-start gap-2 rounded-2xl border border-atelier-border bg-luxury-ivory p-4 text-left hover:border-luxury-burgundy hover:bg-luxury-sidebar transition-all shadow-2xs group"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-luxury-burgundy-soft text-luxury-burgundy group-hover:scale-105 transition-transform">
                        <Gem className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-luxury-espresso">Styling Folio</p>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">Jewelry, footwear, beauty &amp; runway direction</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setVirtualFittingIndex(selectedConceptIndex);
                        setVirtualFittingConcept(selectedConcept);
                      }}
                      className="flex flex-col items-start gap-2 rounded-2xl border border-luxury-burgundy/30 bg-luxury-burgundy-soft/60 p-4 text-left hover:border-luxury-burgundy hover:bg-luxury-sidebar transition-all shadow-2xs group"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-luxury-burgundy text-white group-hover:scale-105 transition-transform">
                        <UserCheck className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-luxury-espresso">3D Spatial Fitting</p>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">Avatar cloth simulation &amp; draping</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPinTargetConcept(selectedConcept)}
                      className="flex flex-col items-start gap-2 rounded-2xl border border-atelier-border bg-luxury-ivory p-4 text-left hover:border-luxury-burgundy hover:bg-luxury-sidebar transition-all shadow-2xs group"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-luxury-burgundy-soft text-luxury-burgundy group-hover:scale-105 transition-transform">
                        <Bookmark className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-luxury-espresso">Moodboard Pin</p>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">Curate into collection moodboard</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (selectedConcept && activeGeneration) {
                          handleToggleSaveConcept(
                            selectedConcept.concept_image_id,
                            activeGeneration.generation_id
                          );
                        }
                      }}
                      className={`flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all shadow-2xs group ${
                        selectedConcept && savedConceptIds.has(selectedConcept.concept_image_id)
                          ? "border-amber-400/80 bg-amber-500/10"
                          : "border-atelier-border bg-luxury-ivory hover:border-luxury-burgundy hover:bg-luxury-sidebar"
                      }`}
                    >
                      <span className={`flex h-8 w-8 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${
                        selectedConcept && savedConceptIds.has(selectedConcept.concept_image_id)
                          ? "bg-amber-400/20 text-amber-500"
                          : "bg-luxury-burgundy-soft text-luxury-burgundy"
                      }`}>
                        <Star className={`h-4 w-4 ${selectedConcept && savedConceptIds.has(selectedConcept.concept_image_id) ? "fill-amber-400 text-amber-500" : ""}`} />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-luxury-espresso">
                          {selectedConcept && savedConceptIds.has(selectedConcept.concept_image_id)
                            ? "Step Saved in Prompt ⭐"
                            : "Save Step in Prompt"}
                        </p>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">
                          {selectedConcept && savedConceptIds.has(selectedConcept.concept_image_id)
                            ? "This alteration is kept in your saved prompt collection"
                            : "Bookmark this alteration under this prompt brief"}
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Collapsible Studio Technical Diagnostics */}
                <div className="rounded-3xl border border-atelier-border bg-luxury-card/75 overflow-hidden shadow-xs">
                  <button
                    type="button"
                    onClick={() => setShowTechnicalDiagnostics((v) => !v)}
                    className="w-full flex items-center justify-between p-4 px-6 text-left hover:bg-luxury-sidebar/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 text-luxury-burgundy" />
                      <span className="text-xs font-semibold text-luxury-espresso">
                        Atelier Technical Diagnostics &amp; Lineage
                      </span>
                      <span className="text-[10px] text-luxury-cocoa">
                        (Optional engineering telemetry &amp; prompt inspector)
                      </span>
                    </div>
                    <span className="text-xs text-luxury-burgundy font-medium">
                      {showTechnicalDiagnostics ? "Hide Telemetry ▴" : "View Telemetry ▾"}
                    </span>
                  </button>

                  <AnimatePresence>
                    {showTechnicalDiagnostics && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="border-t border-atelier-border p-4 sm:p-6"
                      >
                        <ModelResponseInspector
                          generation={activeGeneration}
                          selectedConcept={selectedConcept}
                          lineage={lineage}
                          onSelectLineageStep={handleSelectLineageStep}
                          health={health}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox Image Viewer Modal */}
      <AnimatePresence>
        {lightboxIndex !== null &&
          activeGeneration &&
          activeGeneration.concepts[lightboxIndex] && (
            <div
              onClick={() => setLightboxIndex(null)}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 sm:p-6"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-4xl w-full rounded-3xl border border-atelier-border bg-luxury-card p-4 sm:p-6 shadow-atelier-elevated space-y-4"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-editorial text-lg font-semibold text-luxury-espresso">
                      Look {lightboxIndex + 1}
                    </span>
                    <span className="rounded-full bg-luxury-sidebar px-2.5 py-0.5 text-xs font-medium text-luxury-espresso border border-atelier-border-subtle">
                      {activeGeneration.concepts[lightboxIndex].predicted_category}
                    </span>
                    <span className="text-xs text-luxury-cocoa hidden sm:inline">
                      ({formatPercent(activeGeneration.concepts[lightboxIndex].category_consistency_prob)} match)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-luxury-cocoa hidden md:inline">
                      Press &larr; / &rarr; or Esc
                    </span>
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(null)}
                      className="rounded-full p-2 text-luxury-cocoa hover:text-luxury-espresso hover:bg-luxury-sidebar transition-colors"
                      aria-label="Close image modal"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="relative rounded-2xl overflow-hidden bg-luxury-ivory max-h-[72vh] flex items-center justify-center border border-atelier-border-subtle">
                  <AtelierImage
                    src={activeGeneration.concepts[lightboxIndex].url}
                    alt={`Full look ${lightboxIndex + 1}`}
                    aspectRatio="aspect-square"
                  />
                  {activeGeneration.concepts.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxIndex(
                            (lightboxIndex -
                              1 +
                              activeGeneration.concepts.length) %
                              activeGeneration.concepts.length
                          )
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80 transition-colors shadow-md"
                        aria-label="Previous look"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxIndex(
                            (lightboxIndex + 1) %
                              activeGeneration.concepts.length
                          )
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80 transition-colors shadow-md"
                        aria-label="Next look"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </>
                  )}
                </div>

                {/* Lightbox Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-atelier-border-subtle">
                  <div className="text-xs text-luxury-cocoa flex items-center gap-3">
                    {activeGeneration.concepts[lightboxIndex].seed !== null && (
                      <span className="font-mono text-[11px]">
                        Seed #{activeGeneration.concepts[lightboxIndex].seed}
                      </span>
                    )}
                    <span>
                      Fidelity: {formatPercent(activeGeneration.concepts[lightboxIndex].style_alignment_score)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <AtelierButton
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const target = activeGeneration.concepts[lightboxIndex];
                        setLightboxIndex(null);
                        setSelectedConceptId(target.concept_image_id);
                        setVariationsTargetConcept(target);
                      }}
                    >
                      <CopyCheck className="h-3.5 w-3.5 mr-1 text-luxury-burgundy" />
                      Variations
                    </AtelierButton>

                    <AtelierButton
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const target = activeGeneration.concepts[lightboxIndex];
                        setLightboxIndex(null);
                        setSelectedConceptId(target.concept_image_id);
                        setPinTargetConcept(target);
                      }}
                    >
                      <Bookmark className="h-3.5 w-3.5 mr-1 text-luxury-burgundy" />
                      Pin to Board
                    </AtelierButton>

                    <AtelierButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const target = activeGeneration.concepts[lightboxIndex];
                        setLightboxIndex(null);
                        setSelectedConceptId(target.concept_image_id);
                        setStylingFolioIndex(lightboxIndex + 1);
                        setStylingFolioConcept(target);
                      }}
                    >
                      <Gem className="h-3.5 w-3.5 mr-1" />
                      Styling Folio
                    </AtelierButton>
                  </div>
                </div>
              </div>
            </div>
          )}
      </AnimatePresence>

      {/* Studio Modals */}
      <ColabConnectModal
        open={colabModalOpen}
        health={health}
        onClose={() => setColabModalOpen(false)}
        onConnect={handleConnectColab}
        onDisconnect={handleDisconnectColab}
      />

      <BrushEditModal
        concept={brushTargetConcept}
        onClose={() => setBrushTargetConcept(null)}
        onApplyEdit={handleApplyBrushEdit}
        isSubmitting={isModalSubmitting}
      />

      <VariationsModal
        concept={variationsTargetConcept}
        onClose={() => setVariationsTargetConcept(null)}
        onGenerateVariations={handleGenerateVariations}
        isSubmitting={isModalSubmitting}
      />

      <PinToBoardModal
        concept={pinTargetConcept}
        boards={boards}
        onClose={() => setPinTargetConcept(null)}
        onPin={handlePinConcept}
        isSubmitting={isModalSubmitting}
      />

      <ExportBriefModal
        exportResult={exportResult}
        onClose={() => setExportResult(null)}
      />

      <CoutureStylingFolioModal
        concept={stylingFolioConcept}
        brief={activeGeneration?.structured_brief}
        lookIndex={stylingFolioIndex}
        onClose={() => setStylingFolioConcept(null)}
      />

      <VirtualFittingModal
        concept={virtualFittingConcept}
        brief={activeGeneration?.structured_brief}
        lookIndex={virtualFittingIndex}
        onClose={() => setVirtualFittingConcept(null)}
      />

      {attachmentPreview && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          onClick={() => setAttachmentPreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-atelier-border bg-luxury-card p-4 shadow-atelier-elevated space-y-3"
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-medium text-luxury-espresso">
                {attachmentPreview.title}
              </span>
              <button
                type="button"
                onClick={() => setAttachmentPreview(null)}
                className="rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-sidebar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-white border border-atelier-border-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={attachmentPreview.url}
                alt={attachmentPreview.title}
                className="w-full aspect-square object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </StudioShell>
  );
}
