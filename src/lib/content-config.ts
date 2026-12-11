import {
  CircleDot,
  Film,
  GalleryHorizontalEnd,
  Image as ImageIcon,
  type LucideIcon,
} from "lucide-react";
import type { Enums } from "@/types/database";

export type ContentStatus = Enums<"content_status">;
export type ContentType = Enums<"content_type">;

export type ContentStatusConfig = {
  value: ContentStatus;
  label: string;
  badgeClass: string;
};

/**
 * Single source of truth for content statuses in pipeline order.
 */
export const CONTENT_STATUSES: readonly ContentStatusConfig[] = [
  {
    value: "idea",
    label: "Idea",
    badgeClass:
      "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200",
  },
  {
    value: "in_progress",
    label: "In progress",
    badgeClass:
      "border-sky-300 bg-sky-100 text-sky-800 dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200",
  },
  {
    value: "ready",
    label: "Ready",
    badgeClass:
      "border-indigo-300 bg-indigo-100 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200",
  },
  {
    value: "sent_for_approval",
    label: "Sent for approval",
    badgeClass:
      "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-200",
  },
  {
    value: "approved",
    label: "Approved",
    badgeClass:
      "border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200",
  },
  {
    value: "scheduled",
    label: "Scheduled",
    badgeClass:
      "border-cyan-300 bg-cyan-100 text-cyan-800 dark:border-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-200",
  },
  {
    value: "posted",
    label: "Posted",
    badgeClass:
      "border-green-300 bg-green-100 text-green-900 dark:border-green-800 dark:bg-green-950/70 dark:text-green-200",
  },
] as const;

export const CONTENT_TYPES: readonly {
  value: ContentType;
  label: string;
  icon: LucideIcon;
}[] = [
  { value: "story", label: "Story", icon: CircleDot },
  { value: "post", label: "Post", icon: ImageIcon },
  { value: "reel", label: "Reel", icon: Film },
  { value: "carousel", label: "Carousel", icon: GalleryHorizontalEnd },
] as const;

export function getStatusIndex(status: ContentStatus): number {
  return CONTENT_STATUSES.findIndex((item) => item.value === status);
}

export function getStatusConfig(status: ContentStatus): ContentStatusConfig {
  return (
    CONTENT_STATUSES.find((item) => item.value === status) ??
    CONTENT_STATUSES[0]
  );
}

export function getNextStatus(status: ContentStatus): ContentStatus | null {
  const idx = getStatusIndex(status);
  if (idx === -1 || idx >= CONTENT_STATUSES.length - 1) {
    return null;
  }
  return CONTENT_STATUSES[idx + 1].value;
}

export function getContentTypeConfig(type: ContentType) {
  return CONTENT_TYPES.find((item) => item.value === type) ?? CONTENT_TYPES[1];
}

export const SENT_FOR_APPROVAL_INDEX = getStatusIndex("sent_for_approval");
