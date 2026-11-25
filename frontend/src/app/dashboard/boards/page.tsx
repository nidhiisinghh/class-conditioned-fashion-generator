"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  Check,
  Edit3,
  FolderPlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { Board, GenerationResponse, HealthStatus } from "@/types";
import { StudioShell } from "@/components/dashboard/StudioShell";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { AtelierImage } from "@/components/ui/AtelierImage";
import { formatDate } from "@/lib/utils";

function isAuthError(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 401;
}

export default function MoodboardsListPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [backendReachable, setBackendReachable] = useState(false);
  const [lastAuthBlocked, setLastAuthBlocked] = useState(false);

  const [generations, setGenerations] = useState<GenerationResponse[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);

  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

    const load = async () => {
      const reachable = await refreshHealth();
      if (!reachable) {
        if (active) setLoading(false);
        return;
      }

      try {
        const [liveBoards, liveGens] = await Promise.all([
          api.listBoards(),
          api.listGenerations(12),
        ]);
        if (!active) return;
        setBoards(liveBoards);
        setGenerations(liveGens);
        setLastAuthBlocked(false);
      } catch (err) {
        if (!active) return;
        if (isAuthError(err)) setLastAuthBlocked(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [refreshHealth]);

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    setCreating(true);
    try {
      const created = await api.createBoard(title);
      setBoards((prev) => [created, ...prev]);
      setNewTitle("");
      setLastAuthBlocked(false);
    } catch (err) {
      if (isAuthError(err)) setLastAuthBlocked(true);
    } finally {
      setCreating(false);
    }
  };

  const handleRenameBoard = async (boardId: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingBoardId(null);
      return;
    }
    try {
      const updated = await api.renameBoard(boardId, trimmed);
      setBoards((prev) =>
        prev.map((b) => (b.id === boardId ? { ...b, title: updated.title } : b))
      );
    } finally {
      setEditingBoardId(null);
      setEditingTitle("");
    }
  };

  const handleDeleteBoard = async (boardId: string) => {
    try {
      await api.deleteBoard(boardId);
      setBoards((prev) => prev.filter((b) => b.id !== boardId));
    } finally {
      setConfirmDeleteId(null);
    }
  };

  return (
    <StudioShell
      pageTitle="My Moodboards"
      pageSubtitle="Curate collections of your generated outfits, pin silhouettes, and jot styling notes."
      health={health}
      backendReachable={backendReachable}
      lastAuthBlocked={lastAuthBlocked}
      onRefreshHealth={refreshHealth}
      generations={generations}
      rightActions={
        <Link href="/dashboard">
          <AtelierButton variant="outline" size="sm">
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
            Design Studio
          </AtelierButton>
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Create Board Bar */}
        <form
          onSubmit={handleCreateBoard}
          className="rounded-2xl border border-atelier-border bg-luxury-card p-4 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <span className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy">
            <FolderPlus className="h-4 w-4" />
          </span>

          <div className="flex-1 min-w-0 flex items-center gap-2 rounded-full border border-atelier-border bg-luxury-ivory px-4 py-1.5 focus-within:border-luxury-burgundy">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Name a new moodboard (e.g. Autumn Salon Edit, Resort Linen)..."
              className="flex-1 min-w-0 bg-transparent text-sm text-luxury-espresso placeholder:text-luxury-cocoa/65 focus:outline-none py-1"
            />
          </div>

          <AtelierButton
            type="submit"
            variant="primary"
            size="sm"
            disabled={!newTitle.trim() || creating || !backendReachable}
            className="shrink-0"
          >
            {creating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Create Board
              </>
            )}
          </AtelierButton>
        </form>

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-64 rounded-2xl border border-atelier-border bg-luxury-card animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && boards.length === 0 && (
          <div className="rounded-2xl border border-dashed border-luxury-cocoa/40 bg-luxury-card p-10 text-center space-y-4">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy">
              <Bookmark className="h-5 w-5" />
            </span>
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="font-editorial text-2xl font-semibold text-luxury-espresso">
                {backendReachable
                  ? "No moodboards curated yet"
                  : "Backend server offline"}
              </h3>
              <p className="text-xs text-luxury-cocoa leading-relaxed">
                {backendReachable
                  ? "Create a board above or press “Board” under any generated look in Design Studio."
                  : "Start FastAPI on port 8000 to view and persist your moodboards."}
              </p>
            </div>
            <div className="pt-1">
              <Link href="/dashboard">
                <AtelierButton variant="primary" size="sm">
                  Open Design Studio
                  <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </AtelierButton>
              </Link>
            </div>
          </div>
        )}

        {!loading && boards.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {boards.map((board, idx) => {
              const previewItems = board.items?.slice(0, 3) || [];
              const isEditing = editingBoardId === board.id;
              const isConfirmingDelete = confirmDeleteId === board.id;

              return (
                <motion.div
                  key={board.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  className="group rounded-2xl border border-atelier-border bg-luxury-card overflow-hidden hover:border-luxury-burgundy/65 transition-all flex flex-col justify-between"
                >
                  <Link
                    href={`/dashboard/boards/${board.id}`}
                    className="block bg-luxury-ivory border-b border-atelier-border-subtle p-3"
                  >
                    {previewItems.length > 0 ? (
                      <div className="grid grid-cols-3 gap-2 h-40">
                        {[0, 1, 2].map((slot) => {
                          const item = previewItems[slot];
                          return item?.concept_image ? (
                            <div
                              key={item.id}
                              className="rounded-xl overflow-hidden border border-atelier-border-subtle bg-luxury-card"
                            >
                              <AtelierImage
                                src={item.concept_image.url}
                                alt={item.annotation || board.title}
                                aspectRatio="h-full w-full"
                              />
                            </div>
                          ) : (
                            <div
                              key={slot}
                              className="rounded-xl border border-dashed border-atelier-border bg-luxury-card/50 flex items-center justify-center"
                            >
                              <Sparkles className="h-3.5 w-3.5 text-luxury-cocoa/40" />
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="h-40 rounded-xl border border-dashed border-luxury-cocoa/35 bg-luxury-card/60 flex flex-col items-center justify-center text-luxury-cocoa gap-1.5">
                        <Bookmark className="h-5 w-5 text-luxury-burgundy/75" />
                        <span className="text-xs">
                          {board.item_count === 0
                            ? "Empty corkboard"
                            : `${board.item_count} pinned`}
                        </span>
                      </div>
                    )}
                  </Link>

                  <div className="p-4 space-y-3">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRenameBoard(board.id);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          autoFocus
                          className="flex-1 min-w-0 rounded-xl border border-luxury-burgundy bg-luxury-ivory px-2.5 py-1 text-sm text-luxury-espresso focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-full bg-luxury-burgundy-soft p-1.5 text-luxury-burgundy"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingBoardId(null)}
                          className="rounded-full p-1.5 text-luxury-cocoa"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <Link
                        href={`/dashboard/boards/${board.id}`}
                        className="block min-w-0"
                      >
                        <h3 className="font-editorial text-xl font-semibold text-luxury-espresso group-hover:text-luxury-burgundy transition-colors truncate">
                          {board.title}
                        </h3>
                        <p className="text-[11px] text-luxury-cocoa mt-0.5">
                          {board.item_count}{" "}
                          {board.item_count === 1 ? "look" : "looks"} · Created{" "}
                          {formatDate(board.created_at)}
                        </p>
                      </Link>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-atelier-border-subtle">
                      <Link
                        href={`/dashboard/boards/${board.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-luxury-burgundy hover:underline"
                      >
                        Open Canvas
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBoardId(board.id);
                            setEditingTitle(board.title);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-sidebar hover:text-luxury-espresso"
                          title="Rename"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteBoard(board.id)}
                              className="rounded-full bg-luxury-burgundy px-2.5 py-1 text-[10px] font-semibold text-luxury-card"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full p-1 text-luxury-cocoa"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(board.id)}
                            className="rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-burgundy-soft hover:text-luxury-burgundy"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </StudioShell>
  );
}
