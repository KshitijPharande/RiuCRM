"use client";

import { useTransition } from "react";
import {
  Check,
  CheckSquare,
  ExternalLink,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { setContentStatusAction } from "@/app/actions/content";
import { setTaskDoneAction } from "@/app/actions/tasks";
import { ContentStatusBadge } from "@/components/content/content-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  getContentTypeConfig,
  getStatusConfig,
  type ContentStatus,
} from "@/lib/content-config";
import { diffCalendarDays, formatDateDDMMYYYY, toDateInputValue } from "@/lib/date";
import { buildApprovalNudgeWhatsAppUrl } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ContentItem, Task } from "@/types/database";

export type TodayClientInfo = {
  id: string;
  name: string;
  color: string;
  phone: string | null;
};

export type TodayContentItem = ContentItem & {
  client: TodayClientInfo;
};

export type TodayTaskItem = Task & {
  client: TodayClientInfo | null;
};

type ContentRowProps = {
  item: TodayContentItem;
  todayIST: string;
  staleApprovalDays?: number;
  variant?: "default" | "overdue" | "approval" | "going-live";
  onOpen: (item: TodayContentItem) => void;
  onStatusUpdated: (
    itemId: string,
    nextStatus: ContentStatus,
    nextApprovalSentAt: string | null
  ) => void;
};

export function TodayContentRow({
  item,
  todayIST,
  staleApprovalDays = 3,
  variant = "default",
  onOpen,
  onStatusUpdated,
}: ContentRowProps) {
  const [isMarkingDone, startDoneTransition] = useTransition();
  const typeConfig = getContentTypeConfig(item.type);
  const TypeIcon = typeConfig.icon;

  const dueLabel = formatDateDDMMYYYY(item.due_date);
  const postLabel = formatDateDDMMYYYY(item.post_date);

  const overdueDays =
    variant === "overdue" && item.due_date
      ? diffCalendarDays(item.due_date, todayIST)
      : 0;

  const sentYmd = toDateInputValue(item.approval_sent_at);
  const daysWaiting =
    variant === "approval" && sentYmd
      ? Math.max(0, diffCalendarDays(sentYmd, todayIST))
      : 0;
  const isStaleApproval =
    variant === "approval" && daysWaiting >= staleApprovalDays;
  const nudgeUrl =
    variant === "approval"
      ? buildApprovalNudgeWhatsAppUrl(item.client.phone, item.title)
      : null;

  const handleMarkPosted = () => {
    const prevStatus = item.status;
    const prevApproval = item.approval_sent_at;
    onStatusUpdated(item.id, "posted", prevApproval);

    startDoneTransition(async () => {
      const res = await setContentStatusAction(item.id, "posted", prevApproval);
      if (res.error) {
        onStatusUpdated(item.id, prevStatus, prevApproval);
        toast.error(res.error);
        return;
      }

      toast.success(`Marked "${item.title}" as Posted`, {
        action: {
          label: "Undo",
          onClick: () => {
            onStatusUpdated(item.id, prevStatus, prevApproval);
            startDoneTransition(async () => {
              const undoRes = await setContentStatusAction(
                item.id,
                prevStatus,
                prevApproval
              );
              if (undoRes.error) {
                toast.error(undoRes.error);
              } else {
                toast.success(
                  `Reverted to "${getStatusConfig(prevStatus).label}"`
                );
              }
            });
          },
        },
      });
    });
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-xl border bg-card p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between",
        isStaleApproval
          ? "border-amber-400/70 bg-amber-50/50 dark:border-amber-700/70 dark:bg-amber-950/20"
          : variant === "overdue"
            ? "border-destructive/30"
            : "border-border"
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <button
          type="button"
          onClick={handleMarkPosted}
          disabled={isMarkingDone || item.status === "posted"}
          title="Mark as Posted"
          aria-label={`Mark ${item.title} as Posted`}
          className="-m-1.5 flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-full border transition-colors",
              item.status === "posted"
                ? "border-green-600 bg-green-600 text-white"
                : "border-muted-foreground/45 text-transparent hover:border-primary hover:bg-primary/10 hover:text-primary"
            )}
          >
            <Check className="size-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpen(item)}
          className="min-w-0 flex-1 text-left focus-visible:outline-none"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.client.color }}
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-muted-foreground">
              {item.client.name}
            </span>
            <span className="text-muted-foreground/50">·</span>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <TypeIcon className="size-3.5" />
              {typeConfig.label}
            </span>
          </div>

          <p className="mt-0.5 text-sm font-medium text-foreground hover:text-primary">
            {item.title}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
            {variant === "going-live" && postLabel ? (
              <span className="font-medium text-foreground">
                Live {postLabel}
              </span>
            ) : null}
            {dueLabel ? (
              <span
                className={cn(
                  variant === "overdue" ? "font-medium text-destructive" : ""
                )}
              >
                Due {dueLabel}
                {overdueDays > 0
                  ? ` (${overdueDays}d overdue)`
                  : ""}
              </span>
            ) : null}
            {variant === "approval" ? (
              <Badge
                variant={isStaleApproval ? "default" : "secondary"}
                className={cn(
                  isStaleApproval
                    ? "bg-amber-500 text-white hover:bg-amber-500"
                    : ""
                )}
              >
                {daysWaiting === 0
                  ? "Sent today"
                  : daysWaiting === 1
                    ? "1 day waiting"
                    : `${daysWaiting} days waiting`}
              </Badge>
            ) : null}
          </div>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pl-11 sm:pl-0">
        {variant === "approval" ? (
          nudgeUrl ? (
            <a
              href={nudgeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-10 gap-1.5"
              )}
            >
              <MessageCircle className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Nudge on WhatsApp</span>
              <ExternalLink className="size-3 text-muted-foreground" />
            </a>
          ) : (
            <Button variant="outline" size="sm" className="h-10 gap-1.5" disabled>
              <MessageCircle className="size-3.5" />
              <span>No phone</span>
            </Button>
          )
        ) : null}

        <ContentStatusBadge
          itemId={item.id}
          status={item.status}
          onStatusChanged={onStatusUpdated}
        />
      </div>
    </div>
  );
}

type TaskRowProps = {
  task: TodayTaskItem;
  todayIST: string;
  variant?: "default" | "overdue";
  onOpenTask?: (task: TodayTaskItem) => void;
  onTaskToggled: (taskId: string, done: boolean) => void;
};

export function TodayTaskRow({
  task,
  todayIST,
  variant = "default",
  onOpenTask,
  onTaskToggled,
}: TaskRowProps) {
  const [isPending, startTransition] = useTransition();
  const dueLabel = formatDateDDMMYYYY(task.due_date);
  const overdueDays =
    variant === "overdue" && task.due_date
      ? diffCalendarDays(task.due_date, todayIST)
      : 0;

  const handleToggle = () => {
    const nextDone = !task.done;
    onTaskToggled(task.id, nextDone);

    startTransition(async () => {
      const res = await setTaskDoneAction(task.id, nextDone);
      if (res.error) {
        onTaskToggled(task.id, !nextDone);
        toast.error(res.error);
        return;
      }

      toast.success(nextDone ? `Completed "${task.title}"` : "Task reopened", {
        action: {
          label: "Undo",
          onClick: () => {
            onTaskToggled(task.id, !nextDone);
            startTransition(async () => {
              await setTaskDoneAction(task.id, !nextDone);
            });
          },
        },
      });
    });
  };

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border bg-card p-3.5",
        variant === "overdue" ? "border-destructive/30" : "border-border"
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <button
          type="button"
          onClick={handleToggle}
          disabled={isPending}
          aria-label={`Mark task ${task.title} as done`}
          className="-m-1.5 flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-md border transition-colors",
              task.done
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/45 text-transparent hover:border-primary hover:bg-primary/10 hover:text-primary"
            )}
          >
            <Check className="size-3.5" />
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium">
              <CheckSquare className="size-3.5" />
              Task
            </span>
            {task.client ? (
              <>
                <span>·</span>
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: task.client.color }}
                  aria-hidden="true"
                />
                <span>{task.client.name}</span>
              </>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onOpenTask?.(task)}
            className="block w-full text-left focus-visible:outline-none"
          >
            <p
              className={cn(
                "mt-0.5 text-sm font-medium",
                task.done
                  ? "line-through text-muted-foreground"
                  : "text-foreground hover:text-primary"
              )}
            >
              {task.title}
            </p>
          </button>

          {dueLabel ? (
            <p
              className={cn(
                "mt-1 text-xs",
                variant === "overdue"
                  ? "font-medium text-destructive"
                  : "text-muted-foreground"
              )}
            >
              Due {dueLabel}
              {overdueDays > 0 ? ` (${overdueDays}d overdue)` : ""}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
