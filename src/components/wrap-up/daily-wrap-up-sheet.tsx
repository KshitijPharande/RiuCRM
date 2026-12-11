"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  Loader2,
  Sunset,
} from "lucide-react";
import { toast } from "sonner";
import { rollWorkToTomorrowAction } from "@/app/actions/wrap-up";
import type {
  TodayContentItem,
  TodayTaskItem,
} from "@/components/today/today-rows";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LittleNoteCard } from "@/components/wrap-up/little-note-card";
import { formatDateDDMMYYYY, getTodayISTDateString } from "@/lib/date";
import { cn } from "@/lib/utils";

type WellnessState = {
  water: boolean;
  stretch: boolean;
  rest: boolean;
};

type DailyWrapUpSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  firstName: string;
  todayLabel: string;
  todayIST: string;
  remainingContent: TodayContentItem[];
  remainingTasks: TodayTaskItem[];
  tomorrowContent: TodayContentItem[];
  tomorrowTasks: TodayTaskItem[];
  readyToGoCount: number;
  customLoveNotes?: string | null;
  onRolledToTomorrow: (
    contentIds: string[],
    taskIds: string[],
    tomorrowYmd: string
  ) => void;
};

const WELLNESS_ITEMS: { key: keyof WellnessState; label: string }[] = [
  { key: "water", label: "Had enough water today" },
  { key: "stretch", label: "Stretched & rested eyes" },
  { key: "rest", label: "Ready to close laptop & text Kshitij" },
];

export function DailyWrapUpSheet({
  open,
  onOpenChange,
  firstName,
  todayLabel,
  todayIST,
  remainingContent,
  remainingTasks,
  tomorrowContent,
  tomorrowTasks,
  readyToGoCount,
  customLoveNotes,
  onRolledToTomorrow,
}: DailyWrapUpSheetProps) {
  const [isRolling, startRollTransition] = useTransition();
  const [wellness, setWellness] = useState<WellnessState>({
    water: false,
    stretch: false,
    rest: false,
  });
  const hydratedWellnessRef = useRef(false);

  const storageKey = `riucrm_eod_wellness:${todayIST}`;

  useEffect(() => {
    if (!hydratedWellnessRef.current || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(wellness));
    } catch {
      // Ignore storage errors.
    }
  }, [wellness, storageKey]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && !hydratedWellnessRef.current && typeof window !== "undefined") {
      hydratedWellnessRef.current = true;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<WellnessState>;
          setWellness({
            water: Boolean(parsed.water),
            stretch: Boolean(parsed.stretch),
            rest: Boolean(parsed.rest),
          });
        }
      } catch {
        // Ignore parse errors.
      }
    }
    onOpenChange(nextOpen);
  };

  const remainingTotal = remainingContent.length + remainingTasks.length;
  const tomorrowTotal = tomorrowContent.length + tomorrowTasks.length;
  const tomorrowYmd = getTodayISTDateString(1);

  const handleRollRemaining = () => {
    const contentIds = remainingContent.map((c) => c.id);
    const taskIds = remainingTasks.map((t) => t.id);
    if (contentIds.length === 0 && taskIds.length === 0) return;

    startRollTransition(async () => {
      const res = await rollWorkToTomorrowAction({ contentIds, taskIds });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const nextDate = res.tomorrowYmd ?? tomorrowYmd;
      onRolledToTomorrow(contentIds, taskIds, nextDate);
      toast.success(
        `Moved ${res.movedCount ?? remainingTotal} item${
          (res.movedCount ?? remainingTotal) === 1 ? "" : "s"
        } to tomorrow (${formatDateDDMMYYYY(nextDate)}). Enjoy your evening!`
      );
    });
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md"
      >
        <SheetHeader className="border-b border-border bg-muted/30">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Sunset className="size-4 text-primary" />
            <span>End-of-Day Wrap Up</span>
          </SheetTitle>
          <SheetDescription>
            {todayLabel} · Wind down cleanly, {firstName}.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 p-4">
          {/* Today Status Card */}
          <section
            className={cn(
              "rounded-xl border p-3.5",
              remainingTotal === 0
                ? "border-emerald-500/35 bg-emerald-500/5"
                : "border-border bg-card"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {remainingTotal === 0
                    ? "Today is completely clear!"
                    : `${remainingTotal} item${
                        remainingTotal === 1 ? "" : "s"
                      } still due today or overdue`}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {remainingTotal === 0
                    ? "Nothing left on today's plate — time to clock out and breathe."
                    : "Roll unfinished items to tomorrow in one tap so you can truly rest tonight."}
                </p>
              </div>
              {remainingTotal === 0 ? (
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
              ) : (
                <Badge variant="secondary">{remainingTotal} open</Badge>
              )}
            </div>

            {remainingTotal > 0 ? (
              <>
                <ul className="mt-3 space-y-1.5 border-t border-border pt-2.5 text-xs">
                  {remainingContent.slice(0, 4).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-muted-foreground"
                    >
                      <span className="truncate font-medium text-foreground">
                        {item.title}
                      </span>
                      <span className="shrink-0 text-[11px]">
                        {item.client.name}
                      </span>
                    </li>
                  ))}
                  {remainingTasks.slice(0, 3).map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-2 text-muted-foreground"
                    >
                      <span className="truncate font-medium text-foreground">
                        {task.title}
                      </span>
                      <span className="shrink-0 text-[11px]">Task</span>
                    </li>
                  ))}
                  {remainingTotal > 7 ? (
                    <li className="text-[11px] text-muted-foreground">
                      + {remainingTotal - 7} more
                    </li>
                  ) : null}
                </ul>

                <Button
                  type="button"
                  size="sm"
                  className="mt-3 h-9 w-full gap-1.5 text-xs"
                  disabled={isRolling}
                  onClick={handleRollRemaining}
                >
                  {isRolling ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <ArrowRight className="size-3.5" />
                  )}
                  <span>
                    Move remaining ({remainingTotal}) to tomorrow &amp; clock out
                  </span>
                </Button>
              </>
            ) : null}
          </section>

          {/* Tomorrow Preview */}
          <section className="space-y-2 rounded-xl border border-border bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <CalendarCheck className="size-3.5 text-primary" />
                <span>Tomorrow ({formatDateDDMMYYYY(tomorrowYmd)})</span>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {readyToGoCount} approved/scheduled
              </span>
            </div>

            {tomorrowTotal === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nothing scheduled due tomorrow yet — light morning ahead.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {tomorrowContent.slice(0, 4).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-foreground">
                      {item.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {item.client.name}
                    </span>
                  </li>
                ))}
                {tomorrowTasks.slice(0, 3).map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-foreground">
                      {task.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {task.client?.name ?? "Task"}
                    </span>
                  </li>
                ))}
                {tomorrowTotal > 7 ? (
                  <li className="text-[11px] text-muted-foreground">
                    + {tomorrowTotal - 7} more tomorrow
                  </li>
                ) : null}
              </ul>
            )}
          </section>

          {/* Gentle Evening Self-Check */}
          <section className="space-y-2 rounded-xl border border-border bg-card p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Evening Check-in
            </p>
            <div className="space-y-1.5">
              {WELLNESS_ITEMS.map((item) => {
                const checked = wellness[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setWellness((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                      checked
                        ? "border-primary/35 bg-primary/8 font-medium text-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded border",
                        checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40"
                      )}
                    >
                      {checked ? <Check className="size-3" /> : null}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Little Note from Kshitij */}
          <LittleNoteCard
            customLoveNotes={customLoveNotes}
            initialCategory="daily"
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
