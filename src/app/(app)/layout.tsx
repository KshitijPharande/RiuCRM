import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { AppShell } from "@/components/nav/app-shell";
import type { SessionReminderSummary } from "@/components/reminders/session-reminder-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isSecretAdminEmail } from "@/lib/auth/access";
import {
  diffCalendarDays,
  getTodayISTDateString,
  toDateInputValue,
} from "@/lib/date";
import { getUserAndProfile } from "@/lib/queries/session";

function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh w-full bg-background">
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:border-border md:p-4">
        <div className="space-y-4">
          <div className="h-10 w-32 animate-pulse rounded bg-muted" />
          <div className="h-11 w-full animate-pulse rounded bg-muted" />
          <div className="space-y-2 pt-2">
            <div className="h-10 w-full animate-pulse rounded bg-muted" />
            <div className="h-10 w-full animate-pulse rounded bg-muted" />
            <div className="h-10 w-full animate-pulse rounded bg-muted" />
            <div className="h-10 w-full animate-pulse rounded bg-muted" />
            <div className="h-10 w-full animate-pulse rounded bg-muted" />
          </div>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
        <div className="h-8 w-40 animate-pulse rounded bg-muted" />
        <div className="mt-6 h-48 w-full animate-pulse rounded-xl bg-muted" />
      </main>
    </div>
  );
}

async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, user, profile, profileError } = await getUserAndProfile();

  if (profileError) {
    return (
      <main className="flex min-h-dvh w-full items-center justify-center px-4 py-8">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" />
            </div>
            <CardTitle>Could not load your workspace</CardTitle>
            <CardDescription>{profileError.message}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              Ensure <code>schema.sql</code> has been applied in Supabase, then
              refresh the page.
            </p>
            <LogoutButton />
          </CardContent>
        </Card>
      </main>
    );
  }

  if (!profile) {
    redirect("/onboarding");
  }

  const [
    { data: activeClients },
    { data: openContent },
    { data: openTasks },
    { data: overdueInvoices },
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, color")
      .eq("user_id", user.id)
      .eq("archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("content_items")
      .select("client_id, status, due_date, approval_sent_at")
      .eq("user_id", user.id)
      .neq("status", "posted"),
    supabase
      .from("tasks")
      .select("client_id, due_date")
      .eq("user_id", user.id)
      .eq("done", false),
    supabase
      .from("invoice_summary")
      .select("days_overdue")
      .eq("user_id", user.id)
      .eq("display_status", "overdue"),
  ]);

  const activeClientIdSet = new Set((activeClients ?? []).map((c) => c.id));
  const todayIST = getTodayISTDateString(0);
  const staleApprovalDays = profile.stale_approval_days ?? 3;
  const paymentNudgeDays = profile.payment_nudge_days ?? 3;

  let overdueWorkCount = 0;
  let dueTodayWorkCount = 0;
  let staleApprovalsCount = 0;

  for (const item of openContent ?? []) {
    if (!activeClientIdSet.has(item.client_id)) continue;
    if (item.due_date && item.due_date < todayIST) overdueWorkCount += 1;
    if (item.due_date === todayIST) dueTodayWorkCount += 1;
    if (item.status === "sent_for_approval" && item.approval_sent_at) {
      const sentYmd = toDateInputValue(item.approval_sent_at);
      if (sentYmd && diffCalendarDays(sentYmd, todayIST) >= staleApprovalDays) {
        staleApprovalsCount += 1;
      }
    }
  }

  for (const task of openTasks ?? []) {
    if (task.client_id && !activeClientIdSet.has(task.client_id)) continue;
    if (task.due_date && task.due_date < todayIST) overdueWorkCount += 1;
    if (task.due_date === todayIST) dueTodayWorkCount += 1;
  }

  const overduePaymentsList = overdueInvoices ?? [];
  const overduePaymentsCount = overduePaymentsList.length;
  const nudgePaymentsCount = overduePaymentsList.filter(
    (inv) => Number(inv.days_overdue ?? 0) >= paymentNudgeDays
  ).length;

  const reminderSummary: SessionReminderSummary = {
    userId: user.id,
    overdueWorkCount,
    dueTodayWorkCount,
    staleApprovalsCount,
    staleApprovalDays,
    overduePaymentsCount: nudgePaymentsCount,
    remindOverdueItems: profile.remind_overdue_items ?? true,
    remindDueToday: profile.remind_due_today ?? true,
    remindStaleApprovals: profile.remind_stale_approvals ?? true,
    remindOverduePayments: profile.remind_overdue_payments ?? true,
  };

  return (
    <AppShell
      userId={user.id}
      businessName={profile.business_name}
      userEmail={user.email ?? ""}
      isAdmin={isSecretAdminEmail(user.email)}
      customLoveNotes={profile.ai_love_notes ?? null}
      clients={activeClients ?? []}
      navBadges={{
        "/": overdueWorkCount,
        "/money": overduePaymentsCount,
      }}
      reminderSummary={reminderSummary}
    >
      {children}
    </AppShell>
  );
}

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthenticatedAppLayout>{children}</AuthenticatedAppLayout>
    </Suspense>
  );
}
