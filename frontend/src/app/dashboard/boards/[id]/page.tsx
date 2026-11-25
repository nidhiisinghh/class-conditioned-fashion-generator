"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import axios from "axios";
import {
  ArrowLeft,
  Check,
  Edit3,
  FileText,
  GripHorizontal,
  LayoutGrid,
  Move,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  Board,
  BoardItem,
  ConceptImage,
  ExportResponse,
  GenerationResponse,
  HealthStatus,
} from "@/types";
import { StudioShell } from "@/components/dashboard/StudioShell";
import { ExportBriefModal } from "@/components/dashboard/ExportBriefModal";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { AtelierImage } from "@/components/ui/AtelierImage";
import { cn } from "@/lib/utils";

function isAuthError(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 401;
}

interface DragState {
  itemId: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
}

export default function MoodboardCanvasPage() {
  const params = useParams<{ id: string }>();
  const boardId = params?.id || "";

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [backendReachable, setBackendReachable] = useState(false);
  const [lastAuthBlocked, setLastAuthBlocked] = useState(false);
  const [generations, setGenerations] = useState<GenerationResponse[]>([]);

  const [board, setBoard] = useState<Board | null>(null);
  const [items, setItems] = useState<BoardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"canvas" | "grid">("canvas");

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savedItemId, setSavedItemId] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);

  const dragRef = useRef<DragState | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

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

  useEffect(() => {
    let active = true;

    const loadBoard = async () => {
      if (!boardId) return;
      const reachable = await refreshHealth();
      if (!reachable) {
        if (active) setLoading(false);
        return;
      }

      try {
        const [liveBoard, liveGens] = await Promise.all([
          api.getBoard(boardId),
          api.listGenerations(12),
        ]);
        if (!active) return;
        setBoard(liveBoard);
        setTitleDraft(liveBoard.title);
        const list = liveBoard.items || [];
        setItems(list);
        const notes: Record<string, string> = {};
        list.forEach((it) => {
          notes[it.id] = it.annotation || "";
        });
        setNoteDrafts(notes);
        setGenerations(liveGens);
        setLastAuthBlocked(false);
      } catch (err) {
        if (!active) return;
        if (isAuthError(err)) setLastAuthBlocked(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadBoard();
    return () => {
      active = false;
    };
  }, [boardId, refreshHealth]);

  const persistItemPatch = useCallback(
    async (
      itemId: string,
      patch: { position_x?: number; position_y?: number; annotation?: string }
    ) => {
      if (!board) return;
      try {
        await api.updateBoardItem(board.id, itemId, patch);
      } catch {
        // Ignore transient network errors during drag
      }
    },
    [board]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const nextX = Math.max(16, Math.round(d.origX + (e.clientX - d.startClientX)));
      const nextY = Math.max(16, Math.round(d.origY + (e.clientY - d.startClientY)));

      setItems((prev) =>
        prev.map((it) =>
          it.id === d.itemId
            ? { ...it, position_x: nextX, position_y: nextY }
            : it
        )
      );
    };

    const handlePointerUp = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      setDraggingId(null);

      setItems((latest) => {
        const target = latest.find((it) => it.id === d.itemId);
        if (target) {
          persistItemPatch(target.id, {
            position_x: target.position_x,
            position_y: target.position_y,
          });
        }
        return latest;
      });
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [persistItemPatch]);

  const handleSaveTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!board) return;
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setEditingTitle(false);
      return;
    }
    try {
      const updated = await api.renameBoard(board.id, trimmed);
      setBoard((prev) => (prev ? { ...prev, title: updated.title } : prev));
    } finally {
      setEditingTitle(false);
    }
  };

  const handleSaveNote = async (itemId: string) => {
    const text = noteDrafts[itemId] ?? "";
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, annotation: text } : it))
    );
    await persistItemPatch(itemId, { annotation: text });
    setSavedItemId(itemId);
    setTimeout(() => setSavedItemId((cur) => (cur === itemId ? null : cur)), 1800);
  };

  const handleUnpin = async (itemId: string) => {
    if (!board) return;
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    await api.deleteBoardItem(board.id, itemId);
  };

  const handleAutoTidy = async () => {
    const tidied = items.map((it, idx) => ({
      ...it,
      position_x: 28 + (idx % 3) * 284,
      position_y: 28 + Math.floor(idx / 3) * 390,
    }));
    setItems(tidied);
    await Promise.all(
      tidied.map((it) =>
        persistItemPatch(it.id, {
          position_x: it.position_x,
          position_y: it.position_y,
        })
      )
    );
  };

  const handleExportItemBrief = async (concept: ConceptImage) => {
    const res = await api.exportConceptBrief(concept.concept_image_id);
    setExportResult(res);
  };

  const canvasMinHeight = Math.max(
    600,
    ...items.map((it) => (it.position_y || 0) + 400)
  );
  const canvasMinWidth = Math.max(
    860,
    ...items.map((it) => (it.position_x || 0) + 290)
  );

  return (
    <StudioShell
      pageTitle={board?.title || "Moodboard Canvas"}
      pageSubtitle="Arrange looks freely side by side, jot notes, or export a PDF design brief."
      health={health}
      backendReachable={backendReachable}
      lastAuthBlocked={lastAuthBlocked}
      onRefreshHealth={refreshHealth}
      generations={generations}
      rightActions={
        <div className="flex items-center gap-2">
          <Link href="/dashboard/boards">
            <AtelierButton variant="ghost" size="sm">
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              All Boards
            </AtelierButton>
          </Link>
          <Link href="/dashboard">
            <AtelierButton variant="outline" size="sm">
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Design Studio
            </AtelierButton>
          </Link>
        </div>
      }
    >
      {loading && (
        <div className="h-96 rounded-2xl border border-atelier-border bg-luxury-card animate-pulse" />
      )}

      {!loading && !board && (
        <div className="rounded-2xl border border-atelier-border bg-luxury-card p-10 text-center space-y-4">
          <h2 className="font-editorial text-2xl font-semibold text-luxury-espresso">
            Moodboard unavailable
          </h2>
          <p className="text-sm text-luxury-cocoa">
            Ensure FastAPI is running on port 8000 and open an existing board.
          </p>
          <Link href="/dashboard/boards">
            <AtelierButton variant="primary" size="sm">
              Back to My Moodboards
            </AtelierButton>
          </Link>
        </div>
      )}

      {!loading && board && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-atelier-border-subtle pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {editingTitle ? (
                <form
                  onSubmit={handleSaveTitle}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    autoFocus
                    className="rounded-xl border border-luxury-burgundy bg-luxury-card px-3 py-1 text-sm font-medium text-luxury-espresso focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-full bg-luxury-burgundy-soft p-1.5 text-luxury-burgundy"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  className="inline-flex items-center gap-1.5 text-luxury-espresso hover:text-luxury-burgundy"
                >
                  <span className="font-editorial text-2xl font-semibold">
                    {board.title}
                  </span>
                  <Edit3 className="h-3.5 w-3.5 text-luxury-cocoa" />
                </button>
              )}
              <span className="rounded-full bg-luxury-card border border-atelier-border px-2.5 py-0.5 text-[11px] font-medium text-luxury-cocoa">
                {items.length} {items.length === 1 ? "look" : "looks"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full border border-atelier-border bg-luxury-card p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setViewMode("canvas")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-colors",
                    viewMode === "canvas"
                      ? "bg-luxury-burgundy text-luxury-card"
                      : "text-luxury-cocoa hover:text-luxury-espresso"
                  )}
                >
                  <Move className="h-3 w-3" />
                  Freeform
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-colors",
                    viewMode === "grid"
                      ? "bg-luxury-burgundy text-luxury-card"
                      : "text-luxury-cocoa hover:text-luxury-espresso"
                  )}
                >
                  <LayoutGrid className="h-3 w-3" />
                  Grid
                </button>
              </div>

              {viewMode === "canvas" && items.length > 0 && (
                <AtelierButton
                  variant="ghost"
                  size="sm"
                  onClick={handleAutoTidy}
                >
                  <LayoutGrid className="h-3.5 w-3.5 mr-1.5" />
                  Tidy Grid
                </AtelierButton>
              )}
            </div>
          </div>

          {items.length === 0 && (
            <div className="rounded-2xl border border-dashed border-luxury-cocoa/40 bg-luxury-card p-12 text-center space-y-3">
              <h3 className="font-editorial text-2xl font-semibold text-luxury-espresso">
                No looks pinned to this board yet
              </h3>
              <p className="text-xs text-luxury-cocoa max-w-md mx-auto">
                Press &ldquo;Board&rdquo; below any generated look in Design Studio to pin it onto this canvas.
              </p>
              <Link href="/dashboard">
                <AtelierButton variant="primary" size="sm">
                  Open Design Studio
                </AtelierButton>
              </Link>
            </div>
          )}

          {items.length > 0 && viewMode === "canvas" && (
            <div className="rounded-2xl border border-atelier-border bg-luxury-card overflow-auto">
              <div
                className="relative"
                style={{
                  minWidth: `${canvasMinWidth}px`,
                  minHeight: `${canvasMinHeight}px`,
                  backgroundImage:
                    "radial-gradient(circle, rgba(121,87,87,0.22) 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              >
                {items.map((item) => {
                  const concept = item.concept_image;
                  const isDragging = draggingId === item.id;
                  return (
                    <div
                      key={item.id}
                      style={{
                        left: `${item.position_x || 28}px`,
                        top: `${item.position_y || 28}px`,
                      }}
                      className={cn(
                        "absolute w-64 rounded-2xl border bg-luxury-ivory overflow-hidden transition-shadow",
                        isDragging
                          ? "z-30 border-luxury-burgundy shadow-atelier-elevated ring-2 ring-luxury-burgundy/30"
                          : "z-10 border-atelier-border shadow-atelier-soft hover:border-luxury-burgundy/55"
                      )}
                    >
                      <div
                        onPointerDown={(e) => {
                          dragRef.current = {
                            itemId: item.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: item.position_x || 28,
                            origY: item.position_y || 28,
                          };
                          setDraggingId(item.id);
                        }}
                        className="flex items-center justify-between px-3 py-2 border-b border-atelier-border-subtle bg-luxury-sidebar cursor-grab active:cursor-grabbing select-none"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-luxury-espresso">
                          <GripHorizontal className="h-3.5 w-3.5 text-luxury-burgundy" />
                          <span>
                            {concept?.predicted_category || "Pinned Look"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {concept && (
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={() => handleExportItemBrief(concept)}
                              className="rounded-full p-1 text-luxury-cocoa hover:bg-luxury-ivory hover:text-luxury-espresso"
                              title="Download Brief"
                            >
                              <FileText className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => handleUnpin(item.id)}
                            className="rounded-full p-1 text-luxury-cocoa hover:bg-luxury-burgundy-soft hover:text-luxury-burgundy"
                            title="Unpin"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {concept && (
                        <AtelierImage
                          src={concept.url}
                          alt={concept.predicted_category || "Pinned look"}
                          aspectRatio="aspect-square"
                        />
                      )}

                      <div className="p-3 space-y-1 bg-luxury-card border-t border-atelier-border-subtle">
                        <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy">
                          <span>Styling Note</span>
                          {savedItemId === item.id && <span>Saved</span>}
                        </div>
                        <textarea
                          rows={2}
                          value={noteDrafts[item.id] ?? ""}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          onBlur={() => handleSaveNote(item.id)}
                          placeholder="Add fabric or cut note..."
                          className="w-full resize-none rounded-xl border border-atelier-border bg-luxury-ivory px-2.5 py-1.5 text-xs text-luxury-espresso focus:border-luxury-burgundy focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {items.length > 0 && viewMode === "grid" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((item) => {
                const concept = item.concept_image;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-atelier-border bg-luxury-card overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-4 py-2 border-b border-atelier-border-subtle">
                      <span className="text-xs font-medium text-luxury-espresso">
                        {concept?.predicted_category || "Pinned Look"}
                      </span>
                      <div className="flex items-center gap-1">
                        {concept && (
                          <button
                            type="button"
                            onClick={() => handleExportItemBrief(concept)}
                            className="rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-sidebar hover:text-luxury-espresso"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleUnpin(item.id)}
                          className="rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-burgundy-soft hover:text-luxury-burgundy"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {concept && (
                      <AtelierImage
                        src={concept.url}
                        alt={concept.predicted_category || "Pinned look"}
                        aspectRatio="aspect-square"
                      />
                    )}

                    <div className="p-3.5 space-y-1.5">
                      <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy">
                        <span>Styling Note</span>
                        {savedItemId === item.id && <span>Saved</span>}
                      </div>
                      <textarea
                        rows={2}
                        value={noteDrafts[item.id] ?? ""}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        onBlur={() => handleSaveNote(item.id)}
                        placeholder="Add fabric or cut note..."
                        className="w-full resize-none rounded-xl border border-atelier-border bg-luxury-ivory px-2.5 py-1.5 text-xs text-luxury-espresso focus:border-luxury-burgundy focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ExportBriefModal
        exportResult={exportResult}
        onClose={() => setExportResult(null)}
      />
    </StudioShell>
  );
}
