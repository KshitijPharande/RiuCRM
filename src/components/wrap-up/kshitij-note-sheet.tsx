"use client";

import { Heart } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LittleNoteCard } from "@/components/wrap-up/little-note-card";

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

        <div className="p-4">
          <LittleNoteCard
            customLoveNotes={customLoveNotes}
            initialCategory="tired"
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
