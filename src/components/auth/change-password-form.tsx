"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  changePasswordAction,
  type AuthActionState,
} from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: AuthActionState = {};

export function ChangePasswordForm() {
  const [state, formAction, isPending] = useActionState(
    changePasswordAction,
    INITIAL_STATE
  );
  const [showPasswords, setShowPasswords] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
  }, [state.error]);

  useEffect(() => {
    if (state.successMessage) {
      toast.success(state.successMessage);
      formRef.current?.reset();
    }
  }, [state.successMessage]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-foreground">Change password</p>
        <button
          type="button"
          onClick={() => setShowPasswords((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          {showPasswords ? (
            <>
              <EyeOff className="size-3.5" />
              <span>Hide</span>
            </>
          ) : (
            <>
              <Eye className="size-3.5" />
              <span>Show</span>
            </>
          )}
        </button>
      </div>

      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {state.error}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="currentPassword" className="text-xs">
            Current password
          </Label>
          <Input
            id="currentPassword"
            name="currentPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Current password"
            required
            aria-invalid={Boolean(state.fieldErrors?.currentPassword)}
          />
          {state.fieldErrors?.currentPassword ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.currentPassword}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="newPassword" className="text-xs">
            New password
          </Label>
          <Input
            id="newPassword"
            name="newPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            required
            aria-invalid={Boolean(state.fieldErrors?.newPassword)}
          />
          {state.fieldErrors?.newPassword ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.newPassword}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmNewPassword" className="text-xs">
            Confirm new password
          </Label>
          <Input
            id="confirmNewPassword"
            name="confirmPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Repeat new password"
            required
            aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
          />
          {state.fieldErrors?.confirmPassword ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.confirmPassword}
            </p>
          ) : null}
        </div>
      </div>

      <Button type="submit" variant="outline" size="sm" disabled={isPending} className="gap-2">
        {isPending ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <KeyRound className="size-3.5" />
        )}
        <span>{isPending ? "Updating..." : "Update password"}</span>
      </Button>
    </form>
  );
}
