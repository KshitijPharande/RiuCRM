"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Loader2, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import {
  parseNaturalQuickAddAction,
  type ParsedQuickAdd,
} from "@/app/actions/ai";
import {
  createContentItemAction,
  updateContentItemAction,
  type ContentActionState,
} from "@/app/actions/content";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  CONTENT_STATUSES,
  CONTENT_TYPES,
  type ContentStatus,
  type ContentType,
} from "@/lib/content-config";
import { getTodayISTDateString, toDateInputValue } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { ContentItem } from "@/types/database";

export type ClientOption = {
  id: string;
  name: string;
  color: string;
};

type ContentFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: ClientOption[];
  item?: ContentItem | null;
  defaultClientId?: string;
  defaultDueDate?: string;
  prefill?: Partial<ParsedQuickAdd> | null;
};

const LAST_CLIENT_STORAGE_KEY = "riucrm:last_client_id";
const INITIAL_STATE: ContentActionState = {};

function getInitialClientId(
  clients: ClientOption[],
  item?: ContentItem | null,
  defaultClientId?: string
): string {
  if (item?.client_id) return item.client_id;
  if (defaultClientId && clients.some((c) => c.id === defaultClientId)) {
    return defaultClientId;
  }
  if (typeof window !== "undefined") {
    try {
      const remembered = window.localStorage.getItem(LAST_CLIENT_STORAGE_KEY);
      if (remembered && clients.some((c) => c.id === remembered)) {
        return remembered;
      }
    } catch {
      // Ignore storage access errors.
    }
  }
  return clients[0]?.id ?? "";
}

function ContentFormBody({
  clients,
  item,
  defaultClientId,
  defaultDueDate,
  prefill,
  onSuccess,
}: {
  clients: ClientOption[];
  item?: ContentItem | null;
  defaultClientId?: string;
  defaultDueDate?: string;
  prefill?: Partial<ParsedQuickAdd> | null;
  onSuccess: () => void;
}) {
  const isEditing = Boolean(item);
  const boundAction = item
    ? updateContentItemAction.bind(null, item.id)
    : createContentItemAction;

  const [state, formAction, isPending] = useActionState(
    boundAction,
    INITIAL_STATE
  );

  const [selectedClientId, setSelectedClientId] = useState<string>(() =>
    getInitialClientId(clients, item, prefill?.client_id ?? defaultClientId)
  );
  const [title, setTitle] = useState<string>(
    item?.title ?? prefill?.title ?? ""
  );
  const [selectedType, setSelectedType] = useState<ContentType>(
    item?.type ?? prefill?.type ?? "post"
  );
  const [selectedStatus, setSelectedStatus] = useState<ContentStatus>(
    item?.status ?? prefill?.status ?? "idea"
  );
  const [dueDate, setDueDate] = useState<string>(
    item?.due_date ?? prefill?.due_date ?? defaultDueDate ?? ""
  );
  const [postDate, setPostDate] = useState<string>(
    item?.post_date ?? prefill?.post_date ?? ""
  );
  const [caption, setCaption] = useState<string>(
    item?.caption ?? prefill?.caption ?? ""
  );
  const [showMore, setShowMore] = useState<boolean>(
    isEditing || Boolean(prefill?.post_date || prefill?.caption || (prefill?.status && prefill.status !== "idea"))
  );
  const [aiPrompt, setAiPrompt] = useState("");
  const [isAiParsing, startAiTransition] = useTransition();

  const todayIST = useMemo(() => getTodayISTDateString(0), []);
  const tomorrowIST = useMemo(() => getTodayISTDateString(1), []);

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
  }, [state.error]);

  useEffect(() => {
    if (state.successMessage) {
      if (state.savedClientId) {
        try {
          window.localStorage.setItem(
            LAST_CLIENT_STORAGE_KEY,
            state.savedClientId
          );
        } catch {
          // Ignore storage access errors.
        }
      }
      toast.success(state.successMessage);
      onSuccess();
    }
  }, [state.successMessage, state.savedClientId, onSuccess]);

  if (clients.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Users className="size-5" />
        </div>
        <p className="text-base font-medium">Add a client first</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          Every content item belongs to a client. Create your first client to
          start adding content.
        </p>
        <Link
          href="/clients"
          onClick={onSuccess}
          className={buttonVariants({ className: "mt-1 h-11" })}
        >
          Go to Clients
        </Link>
      </div>
    );
  }

  const handleAiFill = () => {
    const trimmed = aiPrompt.trim();
    if (!trimmed) return;
    startAiTransition(async () => {
      const res = await parseNaturalQuickAddAction(trimmed, "content");
      if (res.error || !res.data) {
        toast.error(res.error ?? "Could not parse input.");
        return;
      }
      if (res.data.client_id) setSelectedClientId(res.data.client_id);
      if (res.data.title) setTitle(res.data.title);
      setSelectedType(res.data.type);
      setSelectedStatus(res.data.status);
      if (res.data.due_date) setDueDate(res.data.due_date);
      if (res.data.post_date) setPostDate(res.data.post_date);
      if (res.data.caption) setCaption(res.data.caption);
      if (
        res.data.post_date ||
        res.data.caption ||
        res.data.status !== "idea"
      ) {
        setShowMore(true);
      }
      toast.success("Filled from AI—review and save.");
    });
  };

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-4 px-4 pb-6">
      {!isEditing ? (
        <div className="rounded-xl border border-primary/25 bg-accent/35 p-3 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-accent-foreground">
            <Sparkles className="size-3.5" />
            Smart fill with Groq AI
          </p>
          <div className="flex gap-2">
            <Input
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAiFill();
                }
              }}
              placeholder="e.g. Bloom reel on SPF due Friday"
              className="h-10 bg-background text-sm"
              aria-label="Describe content for AI fill"
            />
            <Button
              type="button"
              variant="secondary"
              className="h-10 shrink-0 px-3"
              disabled={isAiParsing || !aiPrompt.trim()}
              onClick={handleAiFill}
            >
              {isAiParsing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Fill"
              )}
            </Button>
          </div>
        </div>
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {state.error}
        </div>
      ) : null}

      {/* Core 4 Quick-Add fields */}
      <div className="space-y-1.5">
        <Label htmlFor="content-client">
          Client <span className="text-destructive">*</span>
        </Label>
        <select
          id="content-client"
          name="client_id"
          value={selectedClientId}
          onChange={(e) => setSelectedClientId(e.target.value)}
          required
          className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        >
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
        {state.fieldErrors?.client_id ? (
          <p className="text-xs text-destructive">
            {state.fieldErrors.client_id}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="content-title">
          Title <span className="text-destructive">*</span>
        </Label>
        <Input
          id="content-title"
          name="title"
          required
          autoFocus={!isEditing}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Morning skincare routine reel"
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.title)}
        />
        {state.fieldErrors?.title ? (
          <p className="text-xs text-destructive">{state.fieldErrors.title}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label>Type</Label>
        <input type="hidden" name="type" value={selectedType} />
        <div className="grid grid-cols-4 gap-2">
          {CONTENT_TYPES.map((t) => {
            const Icon = t.icon;
            const active = selectedType === t.value;
            return (
              <button
                key={t.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedType(t.value)}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <Icon className="size-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="content-due-date">Due date (finish by)</Label>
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
          </div>
        </div>
        <Input
          id="content-due-date"
          name="due_date"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="h-11"
        />
      </div>

      {/* Expandable More Details */}
      <div className="border-t border-border pt-2">
        <button
          type="button"
          onClick={() => setShowMore((prev) => !prev)}
          className="flex h-11 w-full items-center justify-between rounded-lg px-1 text-sm font-medium text-muted-foreground hover:text-foreground"
          aria-expanded={showMore}
        >
          <span>More details</span>
          {showMore ? (
            <ChevronUp className="size-4" />
          ) : (
            <ChevronDown className="size-4" />
          )}
        </button>

        {/* Keep hidden status field when collapsed so default "idea" submits cleanly */}
        {!showMore ? (
          <input type="hidden" name="status" value={selectedStatus} />
        ) : (
          <div className="mt-3 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="content-status">Status</Label>
                <select
                  id="content-status"
                  name="status"
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(e.target.value as ContentStatus)
                  }
                  className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                >
                  {CONTENT_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="content-post-date">
                  Post date (goes live)
                </Label>
                <Input
                  id="content-post-date"
                  name="post_date"
                  type="date"
                  value={postDate}
                  onChange={(e) => setPostDate(e.target.value)}
                  className="h-11"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="content-asset-link">
                Asset link (Drive or Canva)
              </Label>
              <Input
                id="content-asset-link"
                name="asset_link"
                type="url"
                inputMode="url"
                defaultValue={item?.asset_link ?? ""}
                placeholder="https://www.canva.com/... or Google Drive link"
                className="h-11"
                aria-invalid={Boolean(state.fieldErrors?.asset_link)}
              />
              {state.fieldErrors?.asset_link ? (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.asset_link}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="content-caption">Caption</Label>
              <Textarea
                id="content-caption"
                name="caption"
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Post caption, hashtags, or hook notes..."
                className="min-h-[88px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="content-approval-date">
                Sent for approval on
              </Label>
              <Input
                id="content-approval-date"
                name="approval_sent_date"
                type="date"
                defaultValue={toDateInputValue(item?.approval_sent_at)}
                className="h-11"
              />
              <p className="text-xs text-muted-foreground">
                Automatically recorded when status becomes &ldquo;Sent for
                approval&rdquo;, and cleared if moved back earlier.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="mt-auto pt-2">
        <Button type="submit" className="h-11 w-full" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : isEditing ? (
            "Save changes"
          ) : (
            "Save content"
          )}
        </Button>
      </div>
    </form>
  );
}

export function ContentFormSheet({
  open,
  onOpenChange,
  clients,
  item,
  defaultClientId,
  defaultDueDate,
  prefill,
}: ContentFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto sm:max-w-lg"
      >
        <SheetHeader className="pb-2">
          <SheetTitle>{item ? "Edit content" : "Quick add content"}</SheetTitle>
          <SheetDescription>
            {item
              ? "Update dates, status, caption, or Drive/Canva link."
              : "Use AI fill or pick client, title, type, and due date."}
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <ContentFormBody
            key={
              item?.id ??
              `new-${prefill?.title ?? ""}-${defaultClientId ?? "any"}-${defaultDueDate ?? "none"}`
            }
            clients={clients}
            item={item}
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
