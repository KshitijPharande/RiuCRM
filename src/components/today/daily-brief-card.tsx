"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  generateDailyBriefAction,
  type DailyBriefData,
} from "@/app/actions/ai";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const BRIEF_EVENT = "riucrm:daily-brief-updated";

function getStorageKey(todayIST: string) {
  return `riucrm:daily_brief:${todayIST}`;
}

function subscribeBriefStore(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(BRIEF_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(BRIEF_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function readCachedBrief(todayIST: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(getStorageKey(todayIST));
  } catch {
    return null;
  }
}

function writeCachedBrief(todayIST: string, data: DailyBriefData) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getStorageKey(todayIST), JSON.stringify(data));
    window.dispatchEvent(new Event(BRIEF_EVENT));
  } catch {
    // Ignore storage quota/access errors.
  }
}

export function DailyBriefCard({ todayIST }: { todayIST: string }) {
  const rawCached = useSyncExternalStore(
    subscribeBriefStore,
    () => readCachedBrief(todayIST),
    () => null
  );

  let brief: DailyBriefData | null = null;
  if (rawCached) {
    try {
      brief = JSON.parse(rawCached) as DailyBriefData;
    } catch {
      brief = null;
    }
  }

  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleGenerate = () => {
    setError(null);
    startTransition(async () => {
      const res = await generateDailyBriefAction();
      if (res.error || !res.data) {
        const msg = res.error ?? "Could not generate daily brief.";
        setError(msg);
        toast.error(msg);
        return;
      }

      writeCachedBrief(todayIST, res.data);
      toast.success("Daily AI brief updated.");
    });
  };

  return (
    <Card className="border-primary/25 bg-card">
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Sparkles className="size-3.5" />
            </span>
            <CardTitle className="text-base">Daily AI Update</CardTitle>
            {brief ? (
              <Badge variant="secondary" className="text-[11px]">
                Updated {brief.generated_at_label}
              </Badge>
            ) : null}
          </div>
          <CardDescription>
            {brief
              ? brief.headline
              : "See what is coming, what is missing, and what you should focus on next."}
          </CardDescription>
        </div>

        <Button
          type="button"
          variant={brief ? "outline" : "default"}
          size="sm"
          className="h-10 shrink-0 gap-1.5"
          disabled={isPending}
          onClick={handleGenerate}
        >
          {isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>Thinking...</span>
            </>
          ) : brief ? (
            <>
              <RefreshCw className="size-3.5" />
              <span>Refresh brief</span>
            </>
          ) : (
            <>
              <Sparkles className="size-3.5" />
              <span>Get daily brief</span>
            </>
          )}
        </Button>
      </CardHeader>

      {error ? (
        <CardContent className="pt-0">
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {error}
          </div>
        </CardContent>
      ) : null}

      {isPending && !brief ? (
        <CardContent className="grid gap-3 pt-0 md:grid-cols-3">
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        </CardContent>
      ) : null}

      {brief ? (
        <CardContent className="grid gap-3 pt-0 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-muted/40 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <CalendarRange className="size-3.5" />
              What&apos;s coming
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-foreground">
              {brief.whats_coming.map((line, i) => (
                <li key={i} className="flex gap-1.5">
                  <span className="text-primary">•</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-secondary/50 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-foreground">
              <AlertTriangle className="size-3.5" />
              What&apos;s missing / at risk
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-foreground">
              {brief.gaps_and_risks.map((line, i) => (
                <li key={i} className="flex gap-1.5">
                  <span className="text-secondary-foreground">•</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-accent/45 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
              <CheckCircle2 className="size-3.5" />
              What to do next
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-foreground">
              {brief.next_actions.map((line, i) => (
                <li key={i} className="flex gap-1.5">
                  <span className="font-semibold text-accent-foreground">
                    {i + 1}.
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      ) : null}
    </Card>
  );
}
