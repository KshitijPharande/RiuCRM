import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertTriangle, Sparkles } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { BusinessProfileForm } from "@/components/business-profile/business-profile-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUserAndProfile } from "@/lib/queries/session";

export const metadata: Metadata = {
  title: "Set up your business — RiuCRM",
};

function OnboardingSkeleton() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl items-center px-4 py-8">
      <Card className="w-full animate-pulse">
        <CardHeader className="space-y-2">
          <div className="h-5 w-32 rounded bg-muted" />
          <div className="h-7 w-64 rounded bg-muted" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-11 w-full rounded bg-muted" />
          <div className="h-11 w-full rounded bg-muted" />
          <div className="h-24 w-full rounded bg-muted" />
        </CardContent>
      </Card>
    </main>
  );
}

async function OnboardingContent() {
  const { user, profile, profileError } = await getUserAndProfile();

  if (profileError) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-lg items-center px-4 py-8">
        <Card className="w-full">
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" />
            </div>
            <CardTitle>Database setup required</CardTitle>
            <CardDescription>
              Could not check your business profile: {profileError.message}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              Make sure you have run <code>schema.sql</code> in your Supabase
              SQL Editor, then refresh this page.
            </p>
            <LogoutButton />
          </CardContent>
        </Card>
      </main>
    );
  }

  if (profile) {
    redirect("/");
  }

  return (
    <main className="min-h-dvh w-full bg-muted/30 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              RiuCRM
            </p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
          </div>
          <LogoutButton />
        </div>

        <Card className="shadow-sm">
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Sparkles className="size-5" />
            </div>
            <CardTitle className="text-xl sm:text-2xl">
              Set up your business profile
            </CardTitle>
            <CardDescription>
              Add your business details once before you start. Your invoice
              numbering and payment details depend on this, and you can edit
              everything anytime in Settings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BusinessProfileForm
              mode="onboarding"
              defaultEmail={user.email ?? ""}
            />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <OnboardingContent />
    </Suspense>
  );
}
