"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { deleteTaskAction, setTaskDoneAction } from "@/app/actions/tasks";
import type { ClientOption } from "@/components/content/content-form-sheet";
import { DeleteTaskDialog } from "@/components/tasks/delete-task-dialog";
import { TaskFormSheet } from "@/components/tasks/task-form-sheet";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateDDMMYYYY } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { Task } from "@/types/database";

export type TaskWithClient = Task & {
  client: ClientOption | null;
};

type TasksListViewProps = {
  initialTasks: TaskWithClient[];
  clients: ClientOption[];
  todayIST: string;
};

export function TasksListView({
  initialTasks,
  clients,
  todayIST,
}: TasksListViewProps) {
  const [prevInitial, setPrevInitial] = useState(initialTasks);
  const [tasks, setTasks] = useState(initialTasks);
  const [tab, setTab] = useState<"open" | "completed">("open");
  const [search, setSearch] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithClient | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskWithClient | null>(null);
  const [isMutating, startTransition] = useTransition();

  if (prevInitial !== initialTasks) {
    setPrevInitial(initialTasks);
    setTasks(initialTasks);
  }

  const openCount = useMemo(
    () => tasks.filter((t) => !t.done).length,
    [tasks]
  );
  const completedCount = tasks.length - openCount;

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (tab === "open" && task.done) return false;
      if (tab === "completed" && !task.done) return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        (task.client?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [tasks, tab, search]);

  const handleToggleDone = (task: TaskWithClient) => {
    const nextDone = !task.done;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, done: nextDone } : t))
    );

    startTransition(async () => {
      const res = await setTaskDoneAction(task.id, nextDone);
      if (res.error) {
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, done: !nextDone } : t))
        );
        toast.error(res.error);
        return;
      }

      toast.success(nextDone ? `Completed "${task.title}"` : "Task reopened", {
        action: {
          label: "Undo",
          onClick: () => {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === task.id ? { ...t, done: !nextDone } : t
              )
            );
            startTransition(async () => {
              await setTaskDoneAction(task.id, !nextDone);
            });
          },
        },
      });
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    startTransition(async () => {
      const res = await deleteTaskAction(targetId);
      if (res.error) {
        toast.error(res.error);
      } else {
        setTasks((prev) => prev.filter((t) => t.id !== targetId));
        toast.success("Task deleted.");
        setDeleteTarget(null);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className={buttonVariants({
              variant: "ghost",
              className: "mb-1 h-9 gap-1.5 px-2 text-muted-foreground",
            })}
          >
            <ArrowLeft className="size-4" />
            <span>Back to Today</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Tasks
            </h1>
            <Badge variant="secondary">{openCount} open</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Non-content to-dos, reminders, and client admin tasks.
          </p>
        </div>

        <Button
          className="h-11 gap-2"
          onClick={() => {
            setEditingTask(null);
            setSheetOpen(true);
          }}
        >
          <Plus className="size-4" />
          <span>Add task</span>
        </Button>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Task filter"
          className="inline-flex rounded-lg border border-border bg-muted/40 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "open"}
            onClick={() => setTab("open")}
            className={cn(
              "min-h-9 rounded-md px-3 text-sm font-medium transition-colors",
              tab === "open"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Open ({openCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "completed"}
            onClick={() => setTab("completed")}
            className={cn(
              "min-h-9 rounded-md px-3 text-sm font-medium transition-colors",
              tab === "completed"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Completed ({completedCount})
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            className="h-11 pl-9 pr-10"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      {visibleTasks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckSquare className="size-5" />
            </div>
            {search.trim() ? (
              <>
                <p className="text-base font-medium">No matching tasks</p>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => setSearch("")}
                >
                  Clear search
                </Button>
              </>
            ) : tab === "completed" ? (
              <>
                <p className="text-base font-medium">No completed tasks yet</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Tasks you check off on Today or here will show up under
                  Completed.
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-medium">No open tasks</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Add non-content to-dos like sending monthly analytics reports
                  or following up on assets.
                </p>
                <Button
                  className="h-11 gap-2"
                  onClick={() => {
                    setEditingTask(null);
                    setSheetOpen(true);
                  }}
                >
                  <Plus className="size-4" />
                  <span>Add your first task</span>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {visibleTasks.map((task) => {
            const dueLabel = formatDateDDMMYYYY(task.due_date);
            const isOverdue =
              !task.done && Boolean(task.due_date && task.due_date < todayIST);

            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 p-3.5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => handleToggleDone(task)}
                    disabled={isMutating}
                    aria-label={
                      task.done
                        ? `Reopen task ${task.title}`
                        : `Complete task ${task.title}`
                    }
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

                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(task);
                      setSheetOpen(true);
                    }}
                    className="min-w-0 flex-1 text-left focus-visible:outline-none"
                  >
                    <p
                      className={cn(
                        "text-sm font-medium",
                        task.done
                          ? "line-through text-muted-foreground"
                          : "text-foreground hover:text-primary"
                      )}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {task.client ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: task.client.color }}
                            aria-hidden="true"
                          />
                          {task.client.name}
                        </span>
                      ) : (
                        <span>General</span>
                      )}
                      {dueLabel ? (
                        <>
                          <span>·</span>
                          <span
                            className={cn(
                              isOverdue && "font-medium text-destructive"
                            )}
                          >
                            Due {dueLabel}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </button>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Delete ${task.title}`}
                  onClick={() => setDeleteTarget(task)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <TaskFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        clients={clients}
        task={editingTask}
      />

      <DeleteTaskDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={deleteTarget?.title ?? "this task"}
        isPending={isMutating}
        onConfirm={handleDelete}
      />
    </div>
  );
}
