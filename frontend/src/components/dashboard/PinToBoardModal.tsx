"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Bookmark, Check, Plus, X } from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { Board, ConceptImage } from "@/types";

interface PinToBoardModalProps {
  concept: ConceptImage | null;
  boards: Board[];
  onClose: () => void;
  onPin: (payload: {
    boardId?: string;
    newBoardTitle?: string;
    annotation: string;
  }) => Promise<void>;
  isSubmitting: boolean;
}

export const PinToBoardModal: React.FC<PinToBoardModalProps> = ({
  concept,
  boards,
  onClose,
  onPin,
  isSubmitting,
}) => {
  const [selectedBoardId, setSelectedBoardId] = useState<string>(
    boards[0]?.id || "__new__"
  );
  const [newTitle, setNewTitle] = useState("");
  const [annotation, setAnnotation] = useState("");

  if (!concept) return null;

  const isCreating = selectedBoardId === "__new__" || boards.length === 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating && !newTitle.trim()) return;
    await onPin({
      boardId: isCreating ? undefined : selectedBoardId,
      newBoardTitle: isCreating ? newTitle.trim() : undefined,
      annotation: annotation.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-atelier-elevated space-y-5"
      >
        <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy">
              <Bookmark className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-luxury-espresso leading-none">
                Save to Moodboard
              </h2>
              <p className="text-xs text-luxury-cocoa mt-1">
                Pin this look with optional fabric or tailoring notes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {boards.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-luxury-burgundy">
                Choose a Board
              </p>
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                {boards.map((b) => {
                  const active = selectedBoardId === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBoardId(b.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                        active
                          ? "bg-luxury-burgundy border-luxury-burgundy text-luxury-card"
                          : "bg-luxury-ivory border-atelier-border text-luxury-cocoa hover:bg-luxury-sidebar"
                      }`}
                    >
                      {active && <Check className="h-3 w-3 text-luxury-card" />}
                      <span>{b.title}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedBoardId("__new__")}
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                    isCreating
                      ? "bg-luxury-burgundy border-luxury-burgundy text-luxury-card"
                      : "bg-luxury-ivory border-atelier-border text-luxury-cocoa hover:bg-luxury-sidebar"
                  }`}
                >
                  <Plus className="h-3 w-3" />
                  <span>New Board</span>
                </button>
              </div>
            </div>
          )}

          {isCreating && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-luxury-burgundy">
                New Moodboard Name
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Autumn Evening Capsule"
                className="w-full rounded-2xl border border-atelier-border bg-luxury-ivory px-3.5 py-2.5 text-sm text-luxury-espresso placeholder:text-luxury-cocoa/55 focus:outline-none focus:border-luxury-burgundy"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-luxury-burgundy">
              Studio Note (Optional)
            </label>
            <textarea
              rows={2}
              value={annotation}
              onChange={(e) => setAnnotation(e.target.value)}
              placeholder="e.g. Use matte silk with mother-of-pearl buttons..."
              className="w-full rounded-2xl border border-atelier-border bg-luxury-ivory px-3.5 py-2 text-sm text-luxury-espresso placeholder:text-luxury-cocoa/55 focus:outline-none focus:border-luxury-burgundy resize-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <AtelierButton type="button" variant="outline" onClick={onClose}>
              Cancel
            </AtelierButton>
            <AtelierButton
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={(isCreating && !newTitle.trim()) || isSubmitting}
            >
              <Bookmark className="h-4 w-4" />
              <span>Pin to Board</span>
            </AtelierButton>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

