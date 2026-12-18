"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Plus,
  Radio,
  X,
} from "lucide-react";
import {
  ContentFormSheet,
  type ClientOption,
} from "@/components/content/content-form-sheet";
import { TaskFormSheet } from "@/components/tasks/task-form-sheet";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CONTENT_TYPES,
  getContentTypeConfig,
  getStatusConfig,
  type ContentType,
} from "@/lib/content-config";
import {
  addDaysYmd,
  addMonthsToYearMonth,
  formatDateDDMMYYYY,
  formatMonthYearTitle,
  formatWeekdayShort,
  getMonthGridDays,
  getWeekDays,
  parseYmd,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import type { ContentItem, Task } from "@/types/database";

export type CalendarContentItem = ContentItem & {
  client: ClientOption;
};

export type CalendarTaskItem = Task & {
  client: ClientOption | null;
};

type CalendarEvent =
  | {
      key: string;
      date: string;
      kind: "due" | "live";
      item: CalendarContentItem;
    }
  | {
      key: string;
      date: string;
      kind: "task";
      task: CalendarTaskItem;
    };

type CalendarViewProps = {
  items: CalendarContentItem[];
  tasks?: CalendarTaskItem[];
  clients: ClientOption[];
  todayIST: string;
  readOnly?: boolean;
  heading?: string;
};

type ViewMode = "auto" | "month" | "week";

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarView({
  items,
  tasks = [],
  clients,
  todayIST,
  readOnly = false,
  heading = "Calendar",
}: CalendarViewProps) {
  const initialToday = useMemo(() => parseYmd(todayIST), [todayIST]);

  const [viewMode, setViewMode] = useState<ViewMode>("auto");
  const [cursorYear, setCursorYear] = useState(initialToday.year);
  const [cursorMonth, setCursorMonth] = useState(initialToday.month);
  const [weekAnchorYmd, setWeekAnchorYmd] = useState(todayIST);

  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [typeFilter, setTypeFilter] = useState<"all" | ContentType>("all");

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CalendarContentItem | null>(
    null
  );
  const [prefillDueDate, setPrefillDueDate] = useState<string | undefined>(
    undefined
  );
  const [taskSheetOpen, setTaskSheetOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<CalendarTaskItem | null>(null);

  const selectedClientSet = useMemo(
    () => new Set(selectedClientIds),
    [selectedClientIds]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedClientSet.size > 0 && !selectedClientSet.has(item.client_id)) {
        return false;
      }
      if (typeFilter !== "all" && item.type !== typeFilter) {
        return false;
      }
      return true;
    });
  }, [items, selectedClientSet, typeFilter]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();

    const pushEvent = (event: CalendarEvent) => {
      const list = map.get(event.date);
      if (list) {
        list.push(event);
      } else {
        map.set(event.date, [event]);
      }
    };

    for (const item of filteredItems) {
      if (item.due_date) {
        pushEvent({
          key: `${item.id}-due`,
          date: item.due_date,
          kind: "due",
          item,
        });
      }
      if (item.post_date) {
        pushEvent({
          key: `${item.id}-live`,
          date: item.post_date,
          kind: "live",
          item,
        });
      }
    }

    if (typeFilter === "all") {
      for (const task of tasks) {
        if (!task.due_date) continue;
        if (
          selectedClientSet.size > 0 &&
          (!task.client_id || !selectedClientSet.has(task.client_id))
        ) {
          continue;
        }
        pushEvent({
          key: `task-${task.id}`,
          date: task.due_date,
          kind: "task",
          task,
        });
      }
    }

    return map;
  }, [filteredItems, tasks, typeFilter, selectedClientSet]);

  const monthDays = useMemo(
    () => getMonthGridDays(cursorYear, cursorMonth),
    [cursorYear, cursorMonth]
  );
  const weekDays = useMemo(
    () => getWeekDays(weekAnchorYmd),
    [weekAnchorYmd]
  );

  const monthTitle = formatMonthYearTitle(cursorYear, cursorMonth);
  const weekStartLabel = formatDateDDMMYYYY(weekDays[0]) ?? weekDays[0];
  const weekEndLabel = formatDateDDMMYYYY(weekDays[6]) ?? weekDays[6];
  const weekTitle = `${weekStartLabel} – ${weekEndLabel}`;

  const handleNavigate = (direction: -1 | 1, targetView: "month" | "week") => {
    if (targetView === "month") {
      const next = addMonthsToYearMonth(cursorYear, cursorMonth, direction);
      setCursorYear(next.year);
      setCursorMonth(next.month);
      setWeekAnchorYmd(
        `${next.year}-${String(next.month).padStart(2, "0")}-01`
      );
    } else {
      const nextAnchor = addDaysYmd(weekAnchorYmd, direction * 7);
      const parsed = parseYmd(nextAnchor);
      setWeekAnchorYmd(nextAnchor);
      setCursorYear(parsed.year);
      setCursorMonth(parsed.month);
    }
  };

  const handleJumpToday = () => {
    setCursorYear(initialToday.year);
    setCursorMonth(initialToday.month);
    setWeekAnchorYmd(todayIST);
  };

  const toggleClientFilter = (clientId: string) => {
    setSelectedClientIds((prev) =>
      prev.includes(clientId)
        ? prev.filter((id) => id !== clientId)
        : [...prev, clientId]
    );
  };

  const openQuickAddForDate = (ymd: string) => {
    if (readOnly) return;
    setEditingItem(null);
    setPrefillDueDate(ymd);
    setSheetOpen(true);
  };

  const openItemForEdit = (item: CalendarContentItem) => {
    if (readOnly) return;
    setEditingItem(item);
    setPrefillDueDate(undefined);
    setSheetOpen(true);
  };

  const openTaskForEdit = (task: CalendarTaskItem) => {
    if (readOnly) return;
    setEditingTask(task);
    setTaskSheetOpen(true);
  };

  const hasFilters = selectedClientIds.length > 0 || typeFilter !== "all";

  const showMonthOnDesktop = viewMode === "auto" || viewMode === "month";
  const showMonthOnMobile = viewMode === "month";
  const showWeekOnDesktop = viewMode === "week";
  const showWeekOnMobile = viewMode === "auto" || viewMode === "week";

  const monthVisibilityClass = cn(
    showMonthOnMobile ? "block" : "hidden",
    showMonthOnDesktop ? "md:block" : "md:hidden"
  );
  const weekVisibilityClass = cn(
    showWeekOnMobile ? "block" : "hidden",
    showWeekOnDesktop ? "md:block" : "md:hidden"
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {heading}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" />
              Due date
            </span>
            <span className="inline-flex items-center gap-1">
              <Radio className="size-3.5 text-primary" />
              Going live
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="size-3.5" />
              Task
            </span>
            {!readOnly ? <span>Tap a day to quick-add</span> : null}
          </div>
        </div>

        {/* View Toggle */}
        <div
          role="group"
          aria-label="Calendar view"
          className="inline-flex rounded-lg border border-border bg-muted/40 p-1"
        >
          <button
            type="button"
            onClick={() => setViewMode("month")}
            className={cn(
              "min-h-9 rounded-md px-3 text-sm font-medium transition-colors",
              viewMode === "month"
                ? "bg-background text-foreground shadow-xs"
                : viewMode === "auto"
                  ? "text-muted-foreground md:bg-background md:text-foreground md:shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
            )}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setViewMode("week")}
            className={cn(
              "min-h-9 rounded-md px-3 text-sm font-medium transition-colors",
              viewMode === "week"
                ? "bg-background text-foreground shadow-xs"
                : viewMode === "auto"
                  ? "bg-background text-foreground shadow-xs md:bg-transparent md:text-muted-foreground md:shadow-none"
                  : "text-muted-foreground hover:text-foreground"
            )}
          >
            Week
          </button>
        </div>
      </div>

      {/* Period Navigation & Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {/* Month navigation controls */}
        <div className={cn("flex items-center gap-1.5", monthVisibilityClass)}>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Previous month"
            onClick={() => handleNavigate(-1, "month")}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-3"
            onClick={handleJumpToday}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Next month"
            onClick={() => handleNavigate(1, "month")}
          >
            <ChevronRight className="size-4" />
          </Button>
          <h2 className="ml-2 text-base font-semibold sm:text-lg">
            {monthTitle}
          </h2>
        </div>

        {/* Week navigation controls */}
        <div className={cn("flex items-center gap-1.5", weekVisibilityClass)}>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Previous week"
            onClick={() => handleNavigate(-1, "week")}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-3"
            onClick={handleJumpToday}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Next week"
            onClick={() => handleNavigate(1, "week")}
          >
            <ChevronRight className="size-4" />
          </Button>
          <h2 className="ml-2 text-sm font-semibold sm:text-base">
            {weekTitle}
          </h2>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                buttonVariants({
                  variant: selectedClientIds.length > 0 ? "default" : "outline",
                }),
                "h-11 gap-2"
              )}
            >
              <Filter className="size-4" />
              <span>
                {selectedClientIds.length > 0
                  ? `Clients (${selectedClientIds.length})`
                  : "All clients"}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Filter by client</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {clients.length === 0 ? (
                  <DropdownMenuItem disabled>No active clients</DropdownMenuItem>
                ) : (
                  clients.map((client) => (
                    <DropdownMenuCheckboxItem
                      key={client.id}
                      checked={selectedClientSet.has(client.id)}
                      onCheckedChange={() => toggleClientFilter(client.id)}
                      className="min-h-10 cursor-pointer gap-2"
                    >
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: client.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{client.name}</span>
                    </DropdownMenuCheckboxItem>
                  ))
                )}
              </DropdownMenuGroup>
              {selectedClientIds.length > 0 ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setSelectedClientIds([])}
                    className="min-h-10 cursor-pointer justify-center font-medium"
                  >
                    Show all clients
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>

          <select
            aria-label="Filter by content type"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | ContentType)
            }
            className="flex h-11 rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            <option value="all">All types</option>
            {CONTENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          {hasFilters ? (
            <Button
              type="button"
              variant="ghost"
              className="h-11 gap-1 px-2.5"
              onClick={() => {
                setSelectedClientIds([]);
                setTypeFilter("all");
              }}
            >
              <X className="size-4" />
              <span>Clear</span>
            </Button>
          ) : null}
        </div>
      </div>

      {clients.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CalendarDays className="size-5" />
            </div>
            <p className="text-base font-medium">No clients yet</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Add a client first to schedule due dates and posting dates on your
              calendar.
            </p>
            <Link
              href="/clients"
              className={buttonVariants({ className: "h-11" })}
            >
              Go to Clients
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {/* MONTH VIEW */}
      <div className={monthVisibilityClass}>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="grid grid-cols-7 border-b border-border bg-muted/40">
            {WEEKDAY_HEADERS.map((day) => (
              <div
                key={day}
                className="px-2 py-2 text-center text-xs font-medium text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-border">
            {monthDays.map((ymd) => {
              const parsed = parseYmd(ymd);
              const isCurrentMonth = parsed.month === cursorMonth;
              const isToday = ymd === todayIST;
              const dayEvents = eventsByDate.get(ymd) ?? [];

              return (
                <div
                  key={ymd}
                  onClick={() => openQuickAddForDate(ymd)}
                  className={cn(
                    "group relative flex min-h-[96px] min-w-0 flex-col gap-1 overflow-hidden p-1.5 transition-colors sm:min-h-[120px] sm:p-2",
                    !readOnly && "cursor-pointer hover:bg-muted/30",
                    !isCurrentMonth && "bg-muted/20 text-muted-foreground",
                    isToday && "bg-primary/[0.04] ring-1 ring-inset ring-primary/40"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-full text-xs font-medium",
                        isToday
                          ? "bg-primary text-primary-foreground"
                          : isCurrentMonth
                            ? "text-foreground"
                            : "text-muted-foreground"
                      )}
                    >
                      {parsed.day}
                    </span>

                    <div className="flex items-center gap-1">
                      {isToday ? (
                        <span className="hidden text-[10px] font-semibold uppercase text-primary sm:inline">
                          Today
                        </span>
                      ) : null}
                      {!readOnly ? (
                        <button
                          type="button"
                          aria-label={`Add content for ${formatDateDDMMYYYY(ymd) ?? ymd}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openQuickAddForDate(ymd);
                          }}
                          className="flex size-6 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1">
                    {dayEvents.map((ev) => {
                      if (ev.kind === "task") {
                        return (
                          <button
                            key={ev.key}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openTaskForEdit(ev.task);
                            }}
                            title={`Task: ${ev.task.title}`}
                            className={cn(
                              "flex w-full items-center gap-1 rounded border border-border bg-muted/50 px-1.5 py-1 text-left text-[11px] leading-tight text-foreground transition-colors hover:border-foreground/30",
                              ev.task.done && "opacity-60"
                            )}
                          >
                            <CheckSquare
                              className="size-3 shrink-0 text-muted-foreground"
                              aria-label="Task"
                            />
                            <span
                              className={cn(
                                "min-w-0 flex-1 truncate font-medium",
                                ev.task.done && "line-through"
                              )}
                            >
                              {ev.task.title}
                            </span>
                          </button>
                        );
                      }

                      const typeConfig = getContentTypeConfig(ev.item.type);
                      const TypeIcon = typeConfig.icon;
                      const isPosted = ev.item.status === "posted";

                      return (
                        <button
                          key={ev.key}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openItemForEdit(ev.item);
                          }}
                          title={`${ev.item.client.name} · ${ev.item.title} (${ev.kind === "due" ? "Due" : "Going live"})`}
                          className={cn(
                            "flex w-full items-center gap-1 rounded border border-border/70 border-l-[3px] bg-background px-1.5 py-1 text-left text-[11px] leading-tight transition-colors hover:border-primary/50",
                            isPosted && "opacity-60"
                          )}
                          style={{ borderLeftColor: ev.item.client.color }}
                        >
                          {ev.kind === "live" ? (
                            <Radio
                              className="size-3 shrink-0 text-primary"
                              aria-label="Going live"
                            />
                          ) : (
                            <Clock
                              className="size-3 shrink-0 text-muted-foreground"
                              aria-label="Due"
                            />
                          )}
                          <TypeIcon className="hidden size-3 shrink-0 text-muted-foreground sm:inline" />
                          <span
                            className={cn(
                              "min-w-0 flex-1 truncate font-medium",
                              isPosted && "line-through"
                            )}
                          >
                            {ev.item.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* WEEK VIEW (Agenda stack on mobile, 7-column board on laptop) */}
      <div className={weekVisibilityClass}>
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((ymd) => {
            const isToday = ymd === todayIST;
            const dayEvents = eventsByDate.get(ymd) ?? [];
            const weekday = formatWeekdayShort(ymd);
            const dateDisplay = formatDateDDMMYYYY(ymd) ?? ymd;

            return (
              <div
                key={ymd}
                className={cn(
                  "flex flex-col rounded-xl border bg-card",
                  isToday
                    ? "border-primary/60 ring-1 ring-primary/30"
                    : "border-border"
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-between gap-2 border-b border-border px-3 py-2",
                    isToday ? "bg-primary/5" : "bg-muted/30"
                  )}
                >
                  <div className="flex items-center gap-2 md:flex-col md:items-start md:gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold">{weekday}</span>
                      {isToday ? (
                        <Badge className="px-1.5 py-0 text-[10px]">
                          Today
                        </Badge>
                      ) : null}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {dateDisplay}
                    </span>
                  </div>

                  {!readOnly ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-10 shrink-0"
                      aria-label={`Add content on ${dateDisplay}`}
                      onClick={() => openQuickAddForDate(ymd)}
                    >
                      <Plus className="size-4" />
                    </Button>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col gap-2 p-2.5">
                  {dayEvents.length === 0 ? (
                    readOnly ? (
                      <div className="flex min-h-14 flex-1 items-center justify-center rounded-lg border border-dashed border-border/50 px-2 py-3 text-center text-xs text-muted-foreground">
                        Nothing scheduled
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openQuickAddForDate(ymd)}
                        className="flex min-h-14 flex-1 items-center justify-center rounded-lg border border-dashed border-border/70 px-2 py-3 text-center text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                      >
                        Tap to add
                      </button>
                    )
                  ) : (
                    dayEvents.map((ev) => {
                      if (ev.kind === "task") {
                        return (
                          <button
                            key={ev.key}
                            type="button"
                            onClick={() => openTaskForEdit(ev.task)}
                            className={cn(
                              "flex w-full flex-col gap-1.5 rounded-lg border border-border bg-muted/40 p-2.5 text-left transition-colors hover:border-foreground/30",
                              ev.task.done && "opacity-65"
                            )}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="truncate text-[11px] font-medium text-muted-foreground">
                                {ev.task.client?.name ?? "General"}
                              </span>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-background px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                                <CheckSquare className="size-2.5" />
                                Task
                              </span>
                            </div>

                            <p
                              className={cn(
                                "text-sm font-medium leading-snug text-foreground",
                                ev.task.done && "line-through"
                              )}
                            >
                              {ev.task.title}
                            </p>

                            <span className="text-[11px] text-muted-foreground">
                              {ev.task.done ? "Completed" : "Open"}
                            </span>
                          </button>
                        );
                      }

                      const typeConfig = getContentTypeConfig(ev.item.type);
                      const TypeIcon = typeConfig.icon;
                      const statusConfig = getStatusConfig(ev.item.status);
                      const isPosted = ev.item.status === "posted";

                      return (
                        <button
                          key={ev.key}
                          type="button"
                          onClick={() => openItemForEdit(ev.item)}
                          className={cn(
                            "flex w-full flex-col gap-1.5 rounded-lg border border-border border-l-4 bg-background p-2.5 text-left transition-colors hover:border-primary/40",
                            isPosted && "opacity-65"
                          )}
                          style={{ borderLeftColor: ev.item.client.color }}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-[11px] font-medium text-muted-foreground">
                              {ev.item.client.name}
                            </span>
                            <span
                              className={cn(
                                "inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                                ev.kind === "live"
                                  ? "bg-primary/10 text-primary"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {ev.kind === "live" ? (
                                <Radio className="size-2.5" />
                              ) : (
                                <Clock className="size-2.5" />
                              )}
                              {ev.kind === "live" ? "Live" : "Due"}
                            </span>
                          </div>

                          <p
                            className={cn(
                              "text-sm font-medium leading-snug text-foreground",
                              isPosted && "line-through"
                            )}
                          >
                            {ev.item.title}
                          </p>

                          <div className="flex items-center justify-between gap-1.5 pt-0.5">
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <TypeIcon className="size-3.5" />
                              {typeConfig.label}
                            </span>
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                statusConfig.badgeClass
                              )}
                            >
                              {statusConfig.label}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!readOnly ? (
        <>
          <ContentFormSheet
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            clients={clients}
            item={editingItem}
            defaultDueDate={prefillDueDate}
          />

          <TaskFormSheet
            open={taskSheetOpen}
            onOpenChange={setTaskSheetOpen}
            clients={clients}
            task={editingTask}
          />
        </>
      ) : null}
    </div>
  );
}
