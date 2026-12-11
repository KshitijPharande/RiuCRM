"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ParsedQuickAdd } from "@/app/actions/ai";
import {
  createTaskAction,
  deleteTaskAction,
  updateTaskAction,
  type TaskActionState,
} from "@/app/actions/tasks";
import type { ClientOption } from "@/components/content/content-form-sheet";
import { DeleteTaskDialog } from "@/components/tasks/delete-task-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getTodayISTDateString } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { Task } from "@/types/database";

type TaskFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: ClientOption[];
  task?: Task | null;
  defaultClientId?: string;
  defaultDueDate?: string;
  prefill?: Partial<ParsedQuickAdd> | null;
};

const INITIAL_STATE: TaskActionState = {};

function TaskFormBody({
  clients,
  task,
  defaultClientId,
  defaultDueDate,
  prefill,
  onSuccess,
}: {
  clients: ClientOption[];
  task?: Task | null;
  defaultClientId?: string;
  defaultDueDate?: string;
  prefill?: Partial<ParsedQuickAdd> | null;
  onSuccess: () => void;
}) {
  const isEditing = Boolean(task);
  const boundAction = task
    ? updateTaskAction.bind(null, task.id)
    : createTaskAction;

  const [state, formAction, isPending] = useActionState(
    boundAction,
    INITIAL_STATE
  );
  const [dueDate, setDueDate] = useState(
    task?.due_date ?? prefill?.due_date ?? defaultDueDate ?? ""
  );
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, startDeleteTransition] = useTransition();

  const todayIST = useMemo(() => getTodayISTDateString(0), []);
  const tomorrowIST = useMemo(() => getTodayISTDateString(1), []);

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
  }, [state.error]);

  useEffect(() => {
    if (state.successMessage) {
      toast.success(state.successMessage);
      onSuccess();
    }
  }, [state.successMessage, onSuccess]);

  const handleDelete = () => {
    if (!task) return;
    startDeleteTransition(async () => {
      const res = await deleteTaskAction(task.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Task deleted.");
        setDeleteOpen(false);
        onSuccess();
      }
    });
  };

  return (
    <>
      <form action={formAction} className="flex flex-1 flex-col gap-4 px-4 pb-6">
        {state.error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {state.error}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="task-title">
            Task <span className="text-destructive">*</span>
          </Label>
          <Input
            id="task-title"
            name="title"
            required
            autoFocus={!isEditing}
            defaultValue={task?.title ?? prefill?.title ?? ""}
            placeholder="e.g. Send monthly report to Bloom"
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.title)}
          />
          {state.fieldErrors?.title ? (
            <p className="text-xs text-destructive">{state.fieldErrors.title}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-client">Client (optional)</Label>
          <select
            id="task-client"
            name="client_id"
            defaultValue={
              task?.client_id ?? prefill?.client_id ?? defaultClientId ?? ""
            }
            className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            <option value="">General (no client)</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="task-due-date">Due date (optional)</Label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDueDate(todayIST)}
                className={cn(
                  "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                  dueDate === todayIST
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground"
                )}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDueDate(tomorrowIST)}
                className={cn(
                  "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                  dueDate === tomorrowIST
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground"
                )}
              >
                Tomorrow
              </button>
              {dueDate ? (
                <button
                  type="button"
                  onClick={() => setDueDate("")}
                  className="rounded-md border border-border px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
          <Input
            id="task-due-date"
            name="due_date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-11"
          />
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-2">
          <Button type="submit" className="h-11 w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving...
              </>
            ) : isEditing ? (
              "Save changes"
            ) : (
              "Add task"
            )}
          </Button>

          {isEditing ? (
            <Button
              type="button"
              variant="destructive"
              className="h-11 w-full gap-2"
              disabled={isPending || isDeleting}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" />
              <span>Delete task</span>
            </Button>
          ) : null}
        </div>
      </form>

      <DeleteTaskDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={task?.title ?? "this task"}
        isPending={isDeleting}
        onConfirm={handleDelete}
      />
    </>
  );
}

export function TaskFormSheet({
  open,
  onOpenChange,
  clients,
  task,
  defaultClientId,
  defaultDueDate,
  prefill,
}: TaskFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="pb-2">
          <SheetTitle>{task ? "Edit task" : "Add task"}</SheetTitle>
          <SheetDescription>
            {task
              ? "Update this to-do, client link, or due date."
              : "Track non-content to-dos like monthly reports or follow-ups."}
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <TaskFormBody
            key={
              task?.id ??
              `new-task-${prefill?.title ?? ""}-${defaultClientId ?? "none"}-${defaultDueDate ?? "none"}`
            }
            clients={clients}
            task={task}
            defaultClientId={defaultClientId}
            defaultDueDate={defaultDueDate}
            prefill={prefill}
            onSuccess={() => onOpenChange(false)}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
