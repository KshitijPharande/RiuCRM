"use client";

import { useState, useTransition } from "react";
import { CheckSquare, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  parseNaturalQuickAddAction,
  type ParsedQuickAdd,
} from "@/app/actions/ai";
import { createContentItemAction } from "@/app/actions/content";
import { createTaskAction } from "@/app/actions/tasks";
import type { ClientOption } from "@/components/content/content-form-sheet";
import { Badge } from "@/components/ui/badge";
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
import { getContentTypeConfig, getStatusConfig } from "@/lib/content-config";
import { formatDateDDMMYYYY } from "@/lib/date";

type AiQuickAddSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: ClientOption[];
  defaultClientId?: string;
  onReviewContent: (parsed: ParsedQuickAdd) => void;
  onReviewTask: (parsed: ParsedQuickAdd) => void;
};

const EXAMPLES = [
  "Bloom reel about SPF due tomorrow, post Sunday",
  "Send monthly analytics report to Kora on Friday",
  "Carousel for Veda ready to review today",
];

function AiQuickAddBody({
  clients,
  defaultClientId,
  onSuccess,
  onReviewContent,
  onReviewTask,
}: {
  clients: ClientOption[];
  defaultClientId?: string;
  onSuccess: () => void;
  onReviewContent: (parsed: ParsedQuickAdd) => void;
  onReviewTask: (parsed: ParsedQuickAdd) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [parsed, setParsed] = useState<ParsedQuickAdd | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isParsing, startParseTransition] = useTransition();
  const [isSaving, startSaveTransition] = useTransition();

  const resolvedClientId =
    parsed?.client_id ?? defaultClientId ?? clients[0]?.id ?? null;
  const resolvedClient = clients.find((c) => c.id === resolvedClientId) ?? null;

  const handleParse = (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const text = (overrideText ?? prompt).trim();
    if (!text) return;

    setError(null);
    startParseTransition(async () => {
      const res = await parseNaturalQuickAddAction(text);
      if (res.error || !res.data) {
        const msg = res.error ?? "Could not understand that phrase.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setParsed(res.data);
    });
  };

  const handleQuickSave = () => {
    if (!parsed) return;

    if (parsed.kind === "content" && !resolvedClientId) {
      toast.error("Pick a client first—opening full form.");
      onReviewContent(parsed);
      onSuccess();
      return;
    }

    startSaveTransition(async () => {
      if (parsed.kind === "task") {
        const fd = new FormData();
        fd.set("title", parsed.title);
        if (parsed.client_id ?? defaultClientId) {
          fd.set("client_id", (parsed.client_id ?? defaultClientId)!);
        }
        if (parsed.due_date) {
          fd.set("due_date", parsed.due_date);
        }
        const res = await createTaskAction({}, fd);
        if (res.error) {
          toast.error(res.error);
          return;
        }
        toast.success("Task added via AI.");
        onSuccess();
        return;
      }

      const fd = new FormData();
      fd.set("client_id", resolvedClientId!);
      fd.set("title", parsed.title);
      fd.set("type", parsed.type);
      fd.set("status", parsed.status);
      if (parsed.due_date) fd.set("due_date", parsed.due_date);
      if (parsed.post_date) fd.set("post_date", parsed.post_date);
      if (parsed.caption) fd.set("caption", parsed.caption);

      const res = await createContentItemAction({}, fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Content item added via AI.");
      onSuccess();
    });
  };

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pb-6">
      <form onSubmit={(e) => handleParse(e)} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="ai-quick-add-input">
            Describe what you need to add
          </Label>
          <Input
            id="ai-quick-add-input"
            autoFocus
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Bloom reel on serum due Friday"
            className="h-11"
          />
        </div>

        <Button
          type="submit"
          className="h-11 w-full gap-2"
          disabled={isParsing || !prompt.trim()}
        >
          {isParsing ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Parsing with Groq AI...</span>
            </>
          ) : (
            <>
              <Sparkles className="size-4" />
              <span>Parse with AI</span>
            </>
          )}
        </Button>
      </form>

      {!parsed ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Try an example:
          </p>
          <div className="flex flex-col gap-1.5">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setPrompt(example);
                  handleParse(undefined, example);
                }}
                className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-left text-xs text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50"
              >
                &ldquo;{example}&rdquo;
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      {parsed ? (
        <div className="space-y-4 rounded-xl border border-primary/30 bg-card p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant={parsed.kind === "task" ? "secondary" : "default"}>
              {parsed.kind === "task" ? (
                <span className="inline-flex items-center gap-1">
                  <CheckSquare className="size-3" />
                  Task
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="size-3" />
                  {getContentTypeConfig(parsed.type).label}
                </span>
              )}
            </Badge>
            {parsed.kind === "content" ? (
              <Badge variant="outline">
                {getStatusConfig(parsed.status).label}
              </Badge>
            ) : null}
          </div>

          <div className="space-y-1.5 text-sm">
            <p className="font-semibold text-foreground">{parsed.title}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>
                Client:{" "}
                <strong className="text-foreground">
                  {resolvedClient?.name ??
                    (parsed.kind === "task" ? "General" : "Pick client")}
                </strong>
              </span>
              {parsed.due_date ? (
                <span>
                  Due:{" "}
                  <strong className="text-foreground">
                    {formatDateDDMMYYYY(parsed.due_date)}
                  </strong>
                </span>
              ) : null}
              {parsed.post_date ? (
                <span>
                  Live:{" "}
                  <strong className="text-foreground">
                    {formatDateDDMMYYYY(parsed.post_date)}
                  </strong>
                </span>
              ) : null}
            </div>
            {parsed.caption ? (
              <p className="pt-1 text-xs text-muted-foreground">
                Caption: {parsed.caption}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              className="h-11 flex-1"
              disabled={isSaving}
              onClick={handleQuickSave}
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save now"
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={isSaving}
              onClick={() => {
                onSuccess();
                if (parsed.kind === "task") {
                  onReviewTask(parsed);
                } else {
                  onReviewContent(parsed);
                }
              }}
            >
              Edit details
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AiQuickAddSheet({
  open,
  onOpenChange,
  clients,
  defaultClientId,
  onReviewContent,
  onReviewTask,
}: AiQuickAddSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="pb-2">
          <SheetTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            AI Quick Add
          </SheetTitle>
          <SheetDescription>
            Type a natural sentence—Groq AI extracts the client, type, and
            dates for you.
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <AiQuickAddBody
            clients={clients}
            defaultClientId={defaultClientId}
            onSuccess={() => onOpenChange(false)}
            onReviewContent={onReviewContent}
            onReviewTask={onReviewTask}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
