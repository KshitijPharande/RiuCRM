"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Bell, X } from "lucide-react";
import { toast } from "sonner";

export type SessionReminderSummary = {
  userId: string;
  overdueWorkCount: number;
  dueTodayWorkCount: number;
  staleApprovalsCount: number;
  staleApprovalDays: number;
  overduePaymentsCount: number;
  remindOverdueItems: boolean;
  remindDueToday: boolean;
  remindStaleApprovals: boolean;
  remindOverduePayments: boolean;
};

type SummaryChip = {
  label: string;
  href: string;
  tone: "danger" | "warning" | "neutral";
};

export function SessionReminderToast({
  summary,
}: {
  summary: SessionReminderSummary;
}) {
  const router = useRouter();

  useEffect(() => {
    const storageKey = `riucrm:session_reminder_shown:${summary.userId}`;
    try {
      if (window.sessionStorage.getItem(storageKey) === "1") {
        return;
      }
    } catch {
      return;
    }

    const chips: SummaryChip[] = [];

    if (summary.remindOverdueItems && summary.overdueWorkCount > 0) {
      chips.push({
        label: `${summary.overdueWorkCount} overdue`,
        href: "/#section-overdue",
        tone: "danger",
      });
    }
    if (summary.remindDueToday && summary.dueTodayWorkCount > 0) {
      chips.push({
        label: `${summary.dueTodayWorkCount} due today`,
        href: "/#section-due-today",
        tone: "neutral",
      });
    }
    if (summary.remindStaleApprovals && summary.staleApprovalsCount > 0) {
      chips.push({
        label: `${summary.staleApprovalsCount} waiting approval (${summary.staleApprovalDays}+d)`,
        href: "/#section-approval",
        tone: "warning",
      });
    }
    if (summary.remindOverduePayments && summary.overduePaymentsCount > 0) {
      chips.push({
        label:
          summary.overduePaymentsCount === 1
            ? "1 overdue payment"
            : `${summary.overduePaymentsCount} overdue payments`,
        href: "/money",
        tone: "danger",
      });
    }

    if (chips.length === 0) {
      return;
    }

    try {
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // Ignore storage errors.
    }

    toast.custom(
      (toastId) => (
        <div className="w-full max-w-sm rounded-xl border border-border bg-popover p-3.5 text-popover-foreground shadow-lg">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bell className="size-3.5" />
              </span>
              <div>
                <p className="text-sm font-semibold">Today&apos;s heads-up</p>
                <p className="text-xs text-muted-foreground">
                  Tap any item to jump right to it.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toast.dismiss(toastId)}
              aria-label="Dismiss reminder summary"
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  toast.dismiss(toastId);
                  router.push(chip.href);
                }}
                className={
                  chip.tone === "danger"
                    ? "min-h-8 rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive hover:bg-destructive/20"
                    : chip.tone === "warning"
                      ? "min-h-8 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-500/25 dark:text-amber-300"
                      : "min-h-8 rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/80"
                }
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      ),
      {
        duration: 10000,
      }
    );
  }, [summary, router]);

  return null;
}
