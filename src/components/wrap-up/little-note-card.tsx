"use client";

import { useState } from "react";
import { Heart, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildNotePool,
  type KshitijNoteCategory,
} from "@/lib/kshitij-notes";
import { cn } from "@/lib/utils";

type LittleNoteCardProps = {
  customLoveNotes?: string | null;
  initialCategory?: KshitijNoteCategory;
  className?: string;
};

export function LittleNoteCard({
  customLoveNotes,
  initialCategory = "daily",
  className,
}: LittleNoteCardProps) {
  const [category, setCategory] =
    useState<KshitijNoteCategory>(initialCategory);
  const [noteIndex, setNoteIndex] = useState(0);

  const pool = buildNotePool(category, customLoveNotes);
  const safeIndex = pool.length > 0 ? noteIndex % pool.length : 0;
  const activeNote = pool[safeIndex] ?? "";

  const handleSwitchCategory = (next: KshitijNoteCategory) => {
    setCategory(next);
    setNoteIndex(0);
  };

  const handleNextNote = () => {
    setNoteIndex((prev) => (prev + 1) % Math.max(pool.length, 1));
  };

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-[#fffaf5] via-[#fff4f6] to-[#fef9e7] p-4 text-foreground shadow-sm",
        className
      )}
    >
      {/* Decorative soft hearts */}
      <Heart
        aria-hidden="true"
        className="pointer-events-none absolute top-3 right-3 size-4 fill-primary/20 text-primary/35"
      />
      <Heart
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-3 size-3 fill-primary/15 text-primary/25"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Sparkles className="size-3.5" />
          <span>A little note from Kshitij</span>
        </div>

        <div className="inline-flex rounded-full border border-primary/20 bg-white/75 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => handleSwitchCategory("daily")}
            className={cn(
              "rounded-full px-2.5 py-0.5 font-medium transition-colors",
              category === "daily"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            For you
          </button>
          <button
            type="button"
            onClick={() => handleSwitchCategory("tired")}
            className={cn(
              "rounded-full px-2.5 py-0.5 font-medium transition-colors",
              category === "tired"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            When tired
          </button>
        </div>
      </div>

      <p className="mt-3 text-[13px] leading-relaxed text-foreground/90">
        {activeNote}
      </p>

      <div className="mt-4 flex items-end justify-between gap-2 pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleNextNote}
          className="h-7 gap-1.5 px-2 text-[11px] text-primary hover:bg-primary/10 hover:text-primary"
        >
          <RefreshCw className="size-3" />
          <span>Another note</span>
        </Button>

        <div className="text-right leading-tight">
          <p className="text-[11px] italic text-muted-foreground">
            Forever Yours,
          </p>
          <p className="text-sm font-semibold italic text-primary">
            Your Kshitij
          </p>
        </div>
      </div>
    </div>
  );
}
