"use client";

import { useActionState, useEffect } from "react";
import { Loader2, Sunrise } from "lucide-react";
import { toast } from "sonner";
import { saveHorizonSettingsAction } from "@/app/actions/ai-settings";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/validations/helpers";
import type { BusinessProfile } from "@/types/database";

const INITIAL_STATE: ActionState = {};

export function HorizonSettingsForm({
  profile,
}: {
  profile: BusinessProfile | null;
}) {
  const [state, formAction, isPending] = useActionState(
    saveHorizonSettingsAction,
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
        <Label htmlFor="ai_memory" className="text-sm font-medium">
          Workflow Rules &amp; Client Style Memory
        </Label>
        <p className="text-xs text-muted-foreground">
          Teach Horizon your caption vibe, posting habits, client rules, or Hinglish preferences. Horizon reads this in every chat.
        </p>
        <Textarea
          id="ai_memory"
          name="ai_memory"
          rows={4}
          defaultValue={profile?.ai_memory ?? ""}
          placeholder="Example: Keep captions warm & punchy with 5 niche hashtags. Glow Studio loves pastel minimal hooks. I try not to schedule shoots on Sundays."
          aria-invalid={Boolean(state.fieldErrors?.ai_memory)}
        />
        {state.fieldErrors?.ai_memory ? (
          <p className="text-xs text-destructive">
            {state.fieldErrors.ai_memory}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="ai_love_notes" className="text-sm font-medium">
          Personal Notes &amp; Inside Jokes from Kshitij
        </Label>
        <p className="text-xs text-muted-foreground">
          Sweet reminders, inside jokes, or little things Horizon can weave in when Ria asks about you or clears her work early.
        </p>
        <Textarea
          id="ai_love_notes"
          name="ai_love_notes"
          rows={3}
          defaultValue={profile?.ai_love_notes ?? ""}
          placeholder="Example: Remind her to drink water, celebrate when she clears her day early, and tell her Kshitij is waiting to take her out for iced coffee."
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
          <Sunrise className="size-4" />
        )}
        <span>{isPending ? "Saving..." : "Save Horizon Memory"}</span>
      </Button>
    </form>
  );
}
