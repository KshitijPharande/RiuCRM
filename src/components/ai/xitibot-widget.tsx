"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  Bot,
  Check,
  CheckCheck,
  CheckSquare,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  PartyPopper,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  chatWithXitibotAction,
  executeXitibotActionsAction,
  generateXitibotWelcomeAction,
  type ParsedQuickAdd,
  type XitibotChatMessage,
  type XitibotSuggestedAction,
  type XitibotWhatsAppDraft,
} from "@/app/actions/ai";
import type { ClientOption } from "@/components/content/content-form-sheet";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getContentTypeConfig, getStatusConfig } from "@/lib/content-config";
import { formatDateDDMMYYYY, type ISTTimeOfDay } from "@/lib/date";
import { cn } from "@/lib/utils";

type UiMessage = XitibotChatMessage & {
  id: string;
  celebration?: boolean;
  whatsappDraft?: XitibotWhatsAppDraft | null;
  suggestedActions?: XitibotSuggestedAction[];
  savedActionIndices?: number[];
};

type XitibotWidgetProps = {
  userId: string;
  clients: ClientOption[];
  defaultClientId?: string;
  onReviewContent: (parsed: ParsedQuickAdd) => void;
  onReviewTask: (parsed: ParsedQuickAdd) => void;
};

type StoredChatPayload = {
  istDate: string;
  timeOfDay?: ISTTimeOfDay;
  messages: UiMessage[];
};

const QUICK_PROMPTS = [
  "Give me today's update",
  "Draft a WhatsApp nudge",
  "What should I do first today?",
];

function getTodayISTYmdClient(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
}

function getCurrentISTTimeOfDayClient(): ISTTimeOfDay {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hourCycle: "h23",
  }).format(new Date());
  const hour = Number(hourStr) % 24;
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  if (hour >= 21) return "night";
  return "late_night";
}

function getStorageKey(userId: string): string {
  return `xitibot_chat_v1:${userId}`;
}

function getActionBadgeLabel(action: XitibotSuggestedAction): string {
  switch (action.op) {
    case "create_task":
      return "Add Task";
    case "create_content":
      return `Add ${getContentTypeConfig(action.type).label}`;
    case "update_content_status":
      return `Mark ${getStatusConfig(action.status).label}`;
    case "reschedule_content":
      return "Reschedule Post";
    case "complete_task":
      return "Complete Task";
    case "reschedule_task":
      return "Reschedule Task";
  }
}

function toQuickAddPrefill(action: XitibotSuggestedAction): ParsedQuickAdd {
  return {
    kind: action.op === "create_task" ? "task" : "content",
    client_id: action.client_id ?? null,
    title: action.title,
    type: action.type,
    status: action.status,
    due_date: action.due_date ?? null,
    post_date: action.post_date ?? null,
    caption: action.caption ?? null,
  };
}

export function XitibotWidget({
  userId,
  clients,
  defaultClientId,
  onReviewContent,
  onReviewTask,
}: XitibotWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSending, startSendTransition] = useTransition();
  const [isApplying, startApplyTransition] = useTransition();
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const msgCounterRef = useRef(0);
  const hydratedRef = useRef(false);

  const timeOfDayRef = useRef<ISTTimeOfDay | null>(null);

  const nextId = () => {
    msgCounterRef.current += 1;
    return `msg-${msgCounterRef.current}`;
  };

  useEffect(() => {
    if (!hydratedRef.current || typeof window === "undefined") return;
    try {
      const key = getStorageKey(userId);
      if (messages.length === 0) {
        window.localStorage.removeItem(key);
      } else {
        const payload: StoredChatPayload = {
          istDate: getTodayISTYmdClient(),
          timeOfDay: timeOfDayRef.current ?? getCurrentISTTimeOfDayClient(),
          messages: messages.slice(-30),
        };
        window.localStorage.setItem(key, JSON.stringify(payload));
      }
    } catch {
      // Ignore storage quota errors cleanly.
    }
  }, [messages, userId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  const scrollToBottom = () => {
    window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  };

  const triggerWelcomeGreeting = () => {
    hydratedRef.current = true;
    timeOfDayRef.current = getCurrentISTTimeOfDayClient();
    startSendTransition(async () => {
      const res = await generateXitibotWelcomeAction();
      if (res.timeOfDay) {
        timeOfDayRef.current = res.timeOfDay;
      }
      if (res.error || !res.reply) {
        setMessages([
          {
            id: nextId(),
            role: "assistant",
            content:
              res.error ??
              "Hey! ✨ I'm Xitibot, your RiuCRM assistant. Ask me anything, drop a Hinglish brain-dump, or ask for a WhatsApp draft!",
          },
        ]);
        scrollToBottom();
        return;
      }

      setMessages([
        {
          id: nextId(),
          role: "assistant",
          content: res.reply,
          celebration: Boolean(res.celebration || res.dayClear),
        },
      ]);
      scrollToBottom();
    });
  };

  const loadStoredMessagesForToday = (): UiMessage[] | null => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(getStorageKey(userId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StoredChatPayload;
      const currentTimeBucket = getCurrentISTTimeOfDayClient();
      if (
        parsed &&
        parsed.istDate === getTodayISTYmdClient() &&
        Array.isArray(parsed.messages) &&
        parsed.messages.length > 0
      ) {
        // Refresh automatically if only the un-replied greeting was saved in a different time window.
        if (
          parsed.messages.length === 1 &&
          parsed.messages[0]?.role === "assistant" &&
          parsed.timeOfDay &&
          parsed.timeOfDay !== currentTimeBucket
        ) {
          return null;
        }
        if (parsed.timeOfDay) {
          timeOfDayRef.current = parsed.timeOfDay;
        }
        const numericMax = parsed.messages.reduce((max, item) => {
          const n = Number(String(item.id).replace("msg-", ""));
          return Number.isFinite(n) ? Math.max(max, n) : max;
        }, 0);
        msgCounterRef.current = Math.max(msgCounterRef.current, numericMax);
        return parsed.messages;
      }
    } catch {
      return null;
    }
    return null;
  };

  const handleToggleOpen = () => {
    const nextOpen = !open;
    setOpen(nextOpen);

    if (nextOpen && !hydratedRef.current) {
      hydratedRef.current = true;
      const cached = loadStoredMessagesForToday();
      if (cached) {
        setMessages(cached);
        scrollToBottom();
        return;
      }
      if (!isSending) {
        triggerWelcomeGreeting();
      }
      return;
    }

    if (nextOpen && messages.length === 0 && !isSending) {
      triggerWelcomeGreeting();
    }
  };

  const handleResetChat = () => {
    hydratedRef.current = true;
    setMessages([]);
    if (!isSending) {
      triggerWelcomeGreeting();
    }
  };

  const sendMessage = (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || isSending) return;
    hydratedRef.current = true;

    const userMsg: UiMessage = {
      id: nextId(),
      role: "user",
      content: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setInput("");
    scrollToBottom();

    startSendTransition(async () => {
      const apiMessages: XitibotChatMessage[] = nextHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await chatWithXitibotAction(apiMessages);

      if (res.error || !res.reply) {
        const errMsg = res.error ?? "Xitibot could not respond.";
        toast.error(errMsg);
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            role: "assistant",
            content: errMsg,
          },
        ]);
        scrollToBottom();
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: nextId(),
          role: "assistant",
          content: res.reply!,
          celebration: Boolean(res.celebration),
          whatsappDraft: res.whatsappDraft ?? null,
          suggestedActions: res.suggestedActions ?? [],
          savedActionIndices: [],
        },
      ]);
      scrollToBottom();
    });
  };

  const handleApplyActions = (
    messageId: string,
    actions: XitibotSuggestedAction[],
    indices: number[]
  ) => {
    const selectedActions = indices
      .map((idx) => actions[idx])
      .filter((a): a is XitibotSuggestedAction => Boolean(a));

    if (selectedActions.length === 0) return;

    const prepared = selectedActions.map((act) => {
      if (act.op === "create_content" && !act.client_id) {
        return {
          ...act,
          client_id: defaultClientId ?? clients[0]?.id ?? null,
        };
      }
      if (act.op === "create_task" && !act.client_id && defaultClientId) {
        return {
          ...act,
          client_id: defaultClientId,
        };
      }
      return act;
    });

    if (
      prepared.some((a) => a.op === "create_content" && !a.client_id)
    ) {
      toast.error("Add or pick a client first.");
      const firstContent = prepared.find((a) => a.op === "create_content");
      if (firstContent) {
        setOpen(false);
        onReviewContent(toQuickAddPrefill(firstContent));
      }
      return;
    }

    startApplyTransition(async () => {
      const res = await executeXitibotActionsAction(prepared);
      if (res.error) {
        toast.error(res.error);
        return;
      }

      toast.success(res.summary ?? "Saved by Xitibot.");

      setMessages((prev) => {
        const updated = prev.map((m) => {
          if (m.id !== messageId) return m;
          const existingSaved = new Set(m.savedActionIndices ?? []);
          for (const idx of indices) existingSaved.add(idx);
          return {
            ...m,
            savedActionIndices: Array.from(existingSaved),
          };
        });

        if (res.dayClearAfter) {
          return [
            ...updated,
            {
              id: nextId(),
              role: "assistant",
              celebration: true,
              content:
                "YAY Riu!! 🎉 You cleared everything for today — zero overdue and zero due today! Close RiuCRM, take a breather, and go give Kshitij some attention 💖",
            },
          ];
        }
        return updated;
      });

      if (res.dayClearAfter) {
        scrollToBottom();
      }
    });
  };

  const handleCopyDraft = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      toast.success("WhatsApp message copied!");
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === msgId ? null : cur));
      }, 2000);
    } catch {
      toast.error("Could not copy message.");
    }
  };

  return (
    <>
      {/* Floating Chat Popup Window */}
      {open ? (
        <section
          role="dialog"
          aria-label="Xitibot chat"
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl",
            "right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] h-[min(75dvh,560px)] w-[calc(100vw-1.5rem)] max-w-[400px]",
            "md:right-6 md:bottom-20 md:h-[min(74vh,570px)]"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-3.5 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Bot className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight">
                  Xitibot
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  Updates, brain-dumps &amp; WhatsApp drafts
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8 text-muted-foreground"
                aria-label="New greeting and refresh summary"
                title="New greeting & refresh"
                disabled={isSending}
                onClick={handleResetChat}
              >
                <RotateCcw className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8 text-muted-foreground"
                aria-label="Close Xitibot"
                onClick={() => setOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5">
            {messages.length === 0 && !isSending ? (
              <div className="space-y-3">
                <div className="rounded-2xl rounded-tl-sm border border-border bg-muted/45 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                  Hey! I&apos;m <strong>Xitibot</strong>. Tap refresh for a
                  summary, drop a Hinglish brain-dump, or ask for a WhatsApp
                  client draft!
                </div>
              </div>
            ) : null}

            {messages.map((msg) => {
              const isUser = msg.role === "user";
              const actions = msg.suggestedActions ?? [];
              const savedSet = new Set(msg.savedActionIndices ?? []);
              const unsavedIndices = actions
                .map((_, i) => i)
                .filter((i) => !savedSet.has(i));
              const draft = msg.whatsappDraft;

              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex flex-col gap-2",
                    isUser ? "items-end" : "items-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[89%] rounded-2xl px-3 py-2 text-xs whitespace-pre-line leading-relaxed sm:text-[13px]",
                      isUser
                        ? "rounded-tr-sm bg-primary text-primary-foreground"
                        : msg.celebration
                          ? "rounded-tl-sm border border-amber-300/80 bg-amber-50/75 text-foreground"
                          : "rounded-tl-sm border border-border bg-muted/45 text-foreground"
                    )}
                  >
                    {!isUser && msg.celebration ? (
                      <div className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                        <PartyPopper className="size-3" />
                        <span>All caught up today!</span>
                      </div>
                    ) : null}
                    <div>{msg.content}</div>
                  </div>

                  {/* Feature 2: One-Tap WhatsApp Client & Payment Draft */}
                  {draft ? (
                    <div className="w-full max-w-[94%] space-y-2 rounded-xl border border-emerald-500/30 bg-background p-2.5 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="secondary"
                          className="inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-800"
                        >
                          <MessageCircle className="size-3" />
                          <span>
                            {draft.purpose === "approval"
                              ? "Approval WhatsApp"
                              : draft.purpose === "payment"
                                ? "Payment Reminder"
                                : "WhatsApp Draft"}
                          </span>
                        </Badge>
                        <span className="truncate text-[11px] font-medium text-muted-foreground">
                          {draft.client_name}
                        </span>
                      </div>

                      <p className="rounded-lg border border-border bg-muted/35 p-2 text-xs whitespace-pre-line leading-relaxed text-foreground">
                        {draft.message}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1.5 text-xs"
                          onClick={() => handleCopyDraft(msg.id, draft.message)}
                        >
                          {copiedId === msg.id ? (
                            <Check className="size-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                          <span>
                            {copiedId === msg.id ? "Copied" : "Copy"}
                          </span>
                        </Button>

                        {draft.has_phone && draft.whatsapp_url ? (
                          <a
                            href={draft.whatsapp_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={cn(
                              buttonVariants({ size: "sm" }),
                              "h-8 flex-1 gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                            )}
                          >
                            <ExternalLink className="size-3.5" />
                            <span>Open WhatsApp</span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            Add phone on client to open WhatsApp directly
                          </span>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {/* Features 4 & 5: Single or Batch Action Cards */}
                  {actions.length > 0 ? (
                    <div className="w-full max-w-[94%] space-y-2">
                      {actions.map((action, idx) => {
                        const isSaved = savedSet.has(idx);
                        const matchedClient = action.client_id
                          ? clients.find((c) => c.id === action.client_id)
                          : action.op === "create_content"
                            ? clients[0]
                            : undefined;
                        const isCreate =
                          action.op === "create_content" ||
                          action.op === "create_task";

                        return (
                          <div
                            key={`${msg.id}-act-${idx}`}
                            className="space-y-2 rounded-xl border border-primary/30 bg-background p-2.5 shadow-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Badge
                                variant={
                                  action.op === "create_task" ||
                                  action.op === "complete_task" ||
                                  action.op === "reschedule_task"
                                    ? "secondary"
                                    : "default"
                                }
                              >
                                <span className="inline-flex items-center gap-1">
                                  {action.op.includes("task") ? (
                                    <CheckSquare className="size-3" />
                                  ) : (
                                    <Sparkles className="size-3" />
                                  )}
                                  {getActionBadgeLabel(action)}
                                </span>
                              </Badge>

                              {isSaved ? (
                                <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                                  Applied
                                </Badge>
                              ) : null}
                            </div>

                            <div className="space-y-0.5 text-xs">
                              <p className="font-semibold text-foreground">
                                {action.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Client:{" "}
                                <strong className="text-foreground">
                                  {matchedClient?.name ??
                                    (action.op.includes("task")
                                      ? "General"
                                      : "Pick client")}
                                </strong>
                                {action.due_date
                                  ? ` · Due ${formatDateDDMMYYYY(action.due_date)}`
                                  : ""}
                                {action.post_date
                                  ? ` · Live ${formatDateDDMMYYYY(action.post_date)}`
                                  : ""}
                              </p>
                            </div>

                            {!isSaved ? (
                              <div className="flex gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  className="h-8 flex-1 text-xs"
                                  disabled={isApplying}
                                  onClick={() =>
                                    handleApplyActions(msg.id, actions, [idx])
                                  }
                                >
                                  {isApplying ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : isCreate ? (
                                    "Save now"
                                  ) : (
                                    "Apply update"
                                  )}
                                </Button>
                                {isCreate ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs"
                                    disabled={isApplying}
                                    onClick={() => {
                                      setOpen(false);
                                      const prefill = toQuickAddPrefill(action);
                                      if (action.op === "create_task") {
                                        onReviewTask(prefill);
                                      } else {
                                        onReviewContent(prefill);
                                      }
                                    }}
                                  >
                                    Edit
                                  </Button>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}

                      {unsavedIndices.length > 1 ? (
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 w-full gap-1.5 text-xs"
                          disabled={isApplying}
                          onClick={() =>
                            handleApplyActions(msg.id, actions, unsavedIndices)
                          }
                        >
                          {isApplying ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <CheckCheck className="size-3.5" />
                          )}
                          <span>Apply all ({unsavedIndices.length})</span>
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {isSending ? (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-border bg-muted/45 px-3 py-2 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  <span>
                    {messages.length === 0
                      ? "Xitibot is putting together your summary..."
                      : "Xitibot is thinking..."}
                  </span>
                </div>
              </div>
            ) : messages.length <= 1 ? (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Try asking:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="rounded-full border border-border bg-background px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div ref={endRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-border bg-card p-2.5"
          >
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Xitibot or drop a brain dump..."
              aria-label="Message Xitibot"
              className="h-10 flex-1 text-sm"
              disabled={isSending}
            />
            <Button
              type="submit"
              size="icon"
              className="size-10 shrink-0"
              aria-label="Send to Xitibot"
              disabled={isSending || !input.trim()}
            >
              <Send className="size-4" />
            </Button>
          </form>
        </section>
      ) : null}

      {/* Floating Xitibot Launcher */}
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label={open ? "Close Xitibot" : "Open Xitibot AI assistant"}
        aria-expanded={open}
        className={cn(
          "fixed z-40 flex items-center justify-center border border-primary/25 bg-card text-foreground shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          // Mobile: compact circular launcher above the + Quick Add FAB
          "right-4 bottom-[calc(9.25rem+env(safe-area-inset-bottom))] size-12 rounded-full",
          // Laptop: pill with icon + Xitibot name in bottom-right
          "md:right-6 md:bottom-6 md:h-12 md:w-auto md:gap-2.5 md:rounded-full md:px-4"
        )}
      >
        <span className="relative flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
          {open ? <X className="size-4" /> : <Bot className="size-4" />}
          {!open ? (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-amber-300"
            />
          ) : null}
        </span>
        <span className="hidden text-sm font-semibold tracking-tight md:inline">
          Xitibot
        </span>
      </button>
    </>
  );
}
