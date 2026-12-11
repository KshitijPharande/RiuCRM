"use client";

import Link from "next/link";
import { Heart, SlidersHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LittleNoteCard } from "@/components/wrap-up/little-note-card";
import { cn } from "@/lib/utils";

type KshitijNoteSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customLoveNotes?: string | null;
};

export function KshitijNoteSheet({
  open,
  onOpenChange,
  customLoveNotes,
}: KshitijNoteSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md"
      >
        <SheetHeader className="border-b border-border bg-muted/30">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Heart className="size-4 fill-primary/25 text-primary" />
            <span>Little Note from Kshitij</span>
          </SheetTitle>
          <SheetDescription>
            Take a quick 30-second breather, Riu — work can wait a moment.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col justify-between gap-6 p-4">
          <LittleNoteCard
            customLoveNotes={customLoveNotes}
            initialCategory="tired"
          />

          <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
            <p>
              Want to add new personal notes or inside jokes here? You can save
              them anytime in{" "}
              <Link
                href="/settings"
                onClick={() => onOpenChange(false)}
                className={cn(
                  buttonVariants({ variant: "link", size: "sm" }),
                  "h-auto p-0 text-xs font-medium text-primary"
                )}
              >
                <SlidersHorizontal className="mr-1 inline size-3" />
                Settings → Train Horizon AI
              </Link>
              .
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
