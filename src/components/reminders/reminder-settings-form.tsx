"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveReminderSettingsAction } from "@/app/actions/reminders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ActionState } from "@/lib/validations/helpers";
import type { BusinessProfile } from "@/types/database";

const INITIAL_STATE: ActionState = {};

export function ReminderSettingsForm({
  profile,
}: {
  profile: BusinessProfile | null;
}) {
  const [state, formAction, isPending] = useActionState(
    saveReminderSettingsAction,
    INITIAL_STATE
  );

  const [overdueItems, setOverdueItems] = useState(
    profile?.remind_overdue_items ?? true
  );
  const [dueToday, setDueToday] = useState(profile?.remind_due_today ?? true);
  const [staleApprovals, setStaleApprovals] = useState(
    profile?.remind_stale_approvals ?? true
  );
  const [overduePayments, setOverduePayments] = useState(
    profile?.remind_overdue_payments ?? true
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

      <div className="divide-y divide-border rounded-xl border border-border">
        <div className="flex items-center justify-between gap-4 p-3.5">
          <div>
            <Label htmlFor="switch-overdue-items" className="text-sm font-medium">
              Overdue content &amp; tasks
            </Label>
            <p className="text-xs text-muted-foreground">
              Include items past their due date in your startup summary.
            </p>
          </div>
          <input
            type="hidden"
            name="remind_overdue_items"
            value={String(overdueItems)}
          />
          <Switch
            id="switch-overdue-items"
            checked={overdueItems}
            onCheckedChange={setOverdueItems}
          />
        </div>

        <div className="flex items-center justify-between gap-4 p-3.5">
          <div>
            <Label htmlFor="switch-due-today" className="text-sm font-medium">
              Due today
            </Label>
            <p className="text-xs text-muted-foreground">
              Show content and tasks due today in the summary popup.
            </p>
          </div>
          <input
            type="hidden"
            name="remind_due_today"
            value={String(dueToday)}
          />
          <Switch
            id="switch-due-today"
            checked={dueToday}
            onCheckedChange={setDueToday}
          />
        </div>

        <div className="flex items-center justify-between gap-4 p-3.5">
          <div>
            <Label
              htmlFor="switch-stale-approvals"
              className="text-sm font-medium"
            >
              Stale client approvals
            </Label>
            <p className="text-xs text-muted-foreground">
              Highlight and summarise content waiting too long for approval.
            </p>
          </div>
          <input
            type="hidden"
            name="remind_stale_approvals"
            value={String(staleApprovals)}
          />
          <Switch
            id="switch-stale-approvals"
            checked={staleApprovals}
            onCheckedChange={setStaleApprovals}
          />
        </div>

        <div className="flex items-center justify-between gap-4 p-3.5">
          <div>
            <Label
              htmlFor="switch-overdue-payments"
              className="text-sm font-medium"
            >
              Overdue payments
            </Label>
            <p className="text-xs text-muted-foreground">
              Include unpaid invoices past their nudge threshold.
            </p>
          </div>
          <input
            type="hidden"
            name="remind_overdue_payments"
            value={String(overduePayments)}
          />
          <Switch
            id="switch-overdue-payments"
            checked={overduePayments}
            onCheckedChange={setOverduePayments}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="stale_approval_days">
            Days before approval counts as stale
          </Label>
          <Input
            id="stale_approval_days"
            name="stale_approval_days"
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            defaultValue={profile?.stale_approval_days ?? 3}
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.stale_approval_days)}
          />
          <p className="text-xs text-muted-foreground">
            Default: 3 days after sending for approval.
          </p>
          {state.fieldErrors?.stale_approval_days ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.stale_approval_days}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="payment_nudge_days">
            Days overdue before payment nudge
          </Label>
          <Input
            id="payment_nudge_days"
            name="payment_nudge_days"
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            defaultValue={profile?.payment_nudge_days ?? 3}
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.payment_nudge_days)}
          />
          <p className="text-xs text-muted-foreground">
            Default: 3 days after due date (0 = remind immediately).
          </p>
          {state.fieldErrors?.payment_nudge_days ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.payment_nudge_days}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          className="h-11 w-full sm:w-auto sm:min-w-[180px]"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save reminder settings"
          )}
        </Button>
      </div>
    </form>
  );
}
