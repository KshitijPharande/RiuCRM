"use client";

import { useActionState, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  setupRiaPasswordAction,
  signInAction,
  type AuthActionState,
} from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthFormProps = {
  riaActivated: boolean;
  defaultEmail: string;
};

const INITIAL_STATE: AuthActionState = {};

const URL_ERROR_MESSAGES: Record<string, string> = {
  missing_env:
    "Supabase keys are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  auth_callback_failed: "Could not complete sign-in. Please try again.",
  oauth_failed: "Sign-in could not be completed. Please use email and password.",
  unauthorized: "This workspace is private and restricted to authorized users.",
};

export function AuthForm({ riaActivated, defaultEmail }: AuthFormProps) {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? "/";
  const urlErrorCode = searchParams.get("error");
  const urlError = urlErrorCode ? URL_ERROR_MESSAGES[urlErrorCode] : undefined;

  const [mode, setMode] = useState<"setup" | "login">(
    riaActivated ? "login" : "setup"
  );
  const [email, setEmail] = useState(defaultEmail);
  const [showPassword, setShowPassword] = useState(false);

  const isSetup = mode === "setup";
  const action = isSetup ? setupRiaPasswordAction : signInAction;
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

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
    <Card className="w-full max-w-md border-primary/20 shadow-sm">
      <CardHeader className="space-y-1.5 text-center">
        <div className="mx-auto mb-1 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
          <Heart className="size-3 fill-primary/30 text-primary" />
          <span>RiuCRM</span>
        </div>
        <CardTitle className="text-2xl font-semibold tracking-tight">
          {isSetup ? "Welcome, Ria" : "Welcome back, Ria"}
        </CardTitle>
        <CardDescription>
          {isSetup
            ? "Please set your password to open your workspace."
            : "Enter your password to open your workspace."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {urlError ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
          >
            {urlError}
          </div>
        ) : null}

        {state.error ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
          >
            {state.error}
          </div>
        ) : null}

        <form action={formAction} className="space-y-4">
          {!isSetup ? <input type="hidden" name="next" value={nextPath} /> : null}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-11"
              aria-invalid={Boolean(state.fieldErrors?.email)}
            />
            {state.fieldErrors?.email ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">
              {isSetup ? "Set your password" : "Password"}
            </Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSetup ? "new-password" : "current-password"}
                placeholder={
                  isSetup ? "At least 8 characters" : "Enter your password"
                }
                required
                className="h-11 pr-11"
                aria-invalid={Boolean(state.fieldErrors?.password)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            {state.fieldErrors?.password ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.password}
              </p>
            ) : null}
          </div>

          {isSetup ? (
            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                required
                className="h-11"
                aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
              />
              {state.fieldErrors?.confirmPassword ? (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.confirmPassword}
                </p>
              ) : null}
            </div>
          ) : null}

          <Button type="submit" className="h-11 w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                {isSetup ? "Setting up..." : "Logging in..."}
              </>
            ) : isSetup ? (
              "Set password & start"
            ) : (
              "Log in"
            )}
          </Button>
        </form>
      </CardContent>

      {!riaActivated ? (
        <CardFooter className="justify-center text-xs text-muted-foreground">
          {isSetup ? (
            <button
              type="button"
              onClick={() => setMode("login")}
              className="underline underline-offset-4 hover:text-foreground"
            >
              Already have a password? Log in
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMode("setup")}
              className="underline underline-offset-4 hover:text-foreground"
            >
              Back to welcome setup
            </button>
          )}
        </CardFooter>
      ) : null}
    </Card>
  );
}
