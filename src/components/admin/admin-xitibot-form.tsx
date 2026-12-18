"use client";

import { useActionState, useEffect } from "react";
import { Bot, Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveRiaXitibotConfigAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/validations/helpers";

const INITIAL_STATE: ActionState = {};

export function AdminXitibotForm({
  initialMemory,
  initialLoveNotes,
}: {
  initialMemory: string;
  initialLoveNotes: string;
}) {
  const [state, formAction, isPending] = useActionState(
    saveRiaXitibotConfigAction,
    INITIAL_STATE
  );

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
  }, [state.error]);

  useEffect(() => {
    if (state.successMessage) {
      toast.success(state.successMessage);
    }
  }, [state.successMessage]);

  return (
    <form action={formAction} className="space-y-5">
      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {state.error}
        </div>
      ) : null}

      <div className="space-y-2">
        <Label
          htmlFor="admin-ai-memory"
          className="flex items-center gap-1.5 text-sm font-medium"
        >
          <Bot className="size-4 text-primary" />
          <span>Xitibot Training &amp; Standing Instructions (For Ria)</span>
        </Label>
        <p className="text-xs text-muted-foreground">
          Hidden rules injected into Ria&apos;s Xitibot chats (caption style,
          tone, workflow habits, or special instructions). Ria cannot see or
          edit this.
        </p>
        <Textarea
          id="admin-ai-memory"
          name="ai_memory"
          rows={4}
          defaultValue={initialMemory}
          placeholder="Example: Always be extra encouraging when she has overdue posts. Suggest punchy Instagram reel hooks with a save CTA."
          aria-invalid={Boolean(state.fieldErrors?.ai_memory)}
        />
        {state.fieldErrors?.ai_memory ? (
          <p className="text-xs text-destructive">
            {state.fieldErrors.ai_memory}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label
          htmlFor="admin-ai-love-notes"
          className="flex items-center gap-1.5 text-sm font-medium"
        >
          <Heart className="size-4 fill-primary/25 text-primary" />
          <span>Secret Love Notes &amp; Inside Jokes (From Kshitij)</span>
        </Label>
        <p className="text-xs text-muted-foreground">
          Put one note per line. These appear in her &ldquo;Note from
          Kshitij&rdquo; drawer, Wrap Up card, and get woven naturally into
          Xitibot&apos;s replies.
        </p>
        <Textarea
          id="admin-ai-love-notes"
          name="ai_love_notes"
          rows={4}
          defaultValue={initialLoveNotes}
          placeholder="Example:&#10;Go drink water right now missy, your Kshitij is watching!&#10;Finish early today so we can grab iced coffee tonight."
          aria-invalid={Boolean(state.fieldErrors?.ai_love_notes)}
        />
        {state.fieldErrors?.ai_love_notes ? (
          <p className="text-xs text-destructive">
            {state.fieldErrors.ai_love_notes}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={isPending} className="gap-2">
        {isPending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Heart className="size-4" />
        )}
        <span>{isPending ? "Saving..." : "Save to Ria's Workspace"}</span>
      </Button>
    </form>
  );
}
