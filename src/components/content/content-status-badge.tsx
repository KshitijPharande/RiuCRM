"use client";

import { useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  advanceContentStatusAction,
  setContentStatusAction,
} from "@/app/actions/content";
import {
  getNextStatus,
  getStatusConfig,
  type ContentStatus,
} from "@/lib/content-config";
import { cn } from "@/lib/utils";

type ContentStatusBadgeProps = {
  itemId: string;
  status: ContentStatus;
  interactive?: boolean;
  onStatusChanged?: (
    itemId: string,
    nextStatus: ContentStatus,
    nextApprovalSentAt: string | null
  ) => void;
};

export function ContentStatusBadge({
  itemId,
  status,
  interactive = true,
  onStatusChanged,
}: ContentStatusBadgeProps) {
  const [isPending, startTransition] = useTransition();
  const config = getStatusConfig(status);
  const nextStatus = getNextStatus(status);
  const nextConfig = nextStatus ? getStatusConfig(nextStatus) : null;

  if (!interactive || !nextStatus || !nextConfig) {
    return (
      <span
        className={cn(
          "inline-flex min-h-7 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
          config.badgeClass
        )}
      >
        {config.label}
      </span>
    );
  }

  const handleAdvance = () => {
    startTransition(async () => {
      const res = await advanceContentStatusAction(itemId);
      if (res.error || !res.nextStatus) {
        toast.error(res.error ?? "Could not update status.");
        return;
      }

      onStatusChanged?.(
        itemId,
        res.nextStatus,
        res.nextApprovalSentAt ?? null
      );

      const prevStatus = res.previousStatus;
      const prevApproval = res.previousApprovalSentAt ?? null;

      toast.success(res.successMessage ?? `Moved to "${nextConfig.label}"`, {
        action: prevStatus
          ? {
              label: "Undo",
              onClick: () => {
                startTransition(async () => {
                  const undoRes = await setContentStatusAction(
                    itemId,
                    prevStatus,
                    prevApproval
                  );
                  if (undoRes.error) {
                    toast.error(undoRes.error);
                  } else {
                    onStatusChanged?.(itemId, prevStatus, prevApproval);
                    toast.success(
                      `Reverted to "${getStatusConfig(prevStatus).label}"`
                    );
                  }
                });
              },
            }
          : undefined,
      });
    });
  };

  return (
    <button
      type="button"
      onClick={handleAdvance}
      disabled={isPending}
      title={`Tap to move to ${nextConfig.label}`}
      aria-label={`Status ${config.label}. Tap to move to ${nextConfig.label}.`}
      className={cn(
        "group inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-opacity hover:opacity-90 active:scale-[0.98] disabled:opacity-60",
        config.badgeClass
      )}
    >
      <span>{config.label}</span>
      {isPending ? (
        <Loader2 className="size-3 animate-spin" />
      ) : (
        <ArrowRight className="size-3 opacity-60 transition-transform group-hover:translate-x-0.5" />
      )}
    </button>
  );
}
