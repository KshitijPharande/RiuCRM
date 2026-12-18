import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  CheckSquare,
  IndianRupee,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import { AdminRefreshButton } from "@/components/admin/admin-refresh-button";
import { AdminXitibotForm } from "@/components/admin/admin-xitibot-form";
import {
  CalendarView,
  type CalendarContentItem,
  type CalendarTaskItem,
} from "@/components/calendar/calendar-view";
import type { ClientOption } from "@/components/content/content-form-sheet";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  PRIMARY_USER_EMAIL,
  isSecretAdminEmail,
  normalizeAuthEmail,
} from "@/lib/auth/access";
import { getTodayISTDateString } from "@/lib/date";
import { formatINR } from "@/lib/format";
import { getUserAndProfile } from "@/lib/queries/session";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Insights — RiuCRM",
};

function formatISTDateTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

async function AdminContent() {
  await connection();
  const { user } = await getUserAndProfile();

  if (!isSecretAdminEmail(user.email)) {
    redirect("/");
  }

  const admin = createAdminClient();
  const { data: usersPage } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 100,
  });

  const riaUser = (usersPage?.users ?? []).find(
    (u) => normalizeAuthEmail(u.email) === PRIMARY_USER_EMAIL
  );

  if (!riaUser) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Shield className="size-5 text-primary" />
          <h1 className="text-2xl font-semibold tracking-tight">
            Admin Insights (Private)
          </h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Waiting for Ria&apos;s first login</CardTitle>
            <CardDescription>
              {PRIMARY_USER_EMAIL} has not set her password yet. As soon as she
              completes the Welcome screen, her live workspace activity will
              appear here (read-only).
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const [
    { data: riaProfile },
    { data: clients },
    { data: contentItems },
    { data: tasks },
    { data: invoices },
    { data: payments },
  ] = await Promise.all([
    admin
      .from("business_profile")
      .select("*")
      .eq("user_id", riaUser.id)
      .maybeSingle(),
    admin
      .from("clients")
      .select(
        "id, name, color, instagram_handle, phone, deliverables, billing_day, retainer_amount, notes, archived, created_at"
      )
      .eq("user_id", riaUser.id)
      .order("created_at", { ascending: false }),
    admin
      .from("content_items")
      .select("*")
      .eq("user_id", riaUser.id)
      .order("created_at", { ascending: false }),
    admin
      .from("tasks")
      .select("*")
      .eq("user_id", riaUser.id)
      .order("created_at", { ascending: false }),
    admin
      .from("invoice_summary")
      .select("id, number, display_status, total, balance")
      .eq("user_id", riaUser.id),
    admin
      .from("payments")
      .select("id, amount, paid_on")
      .eq("user_id", riaUser.id),
  ]);

  const activeClients = (clients ?? []).filter((c) => !c.archived);
  const allContent = contentItems ?? [];
  const allTasks = tasks ?? [];
  const doneTasks = allTasks.filter((t) => t.done).length;
  const openTasks = allTasks.length - doneTasks;
  const totalCollected = (payments ?? []).reduce(
    (sum, p) => sum + Number(p.amount ?? 0),
    0
  );

  const calendarClientOptions: ClientOption[] = activeClients.map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
  }));
  const clientMap = new Map(calendarClientOptions.map((c) => [c.id, c]));

  const calendarItems: CalendarContentItem[] = [];
  for (const row of allContent) {
    const client = clientMap.get(row.client_id);
    if (client) {
      calendarItems.push({ ...row, client });
    }
  }

  const calendarTasks: CalendarTaskItem[] = [];
  for (const row of allTasks) {
    if (!row.due_date) continue;
    if (row.client_id) {
      const client = clientMap.get(row.client_id);
      if (client) {
        calendarTasks.push({ ...row, client });
      }
    } else {
      calendarTasks.push({ ...row, client: null });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Shield className="size-3.5" />
            <span>Secret Admin View (Read-Only)</span>
          </div>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">
            How Ria is using RiuCRM
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Your regular CRM tabs remain isolated for testing without touching
            her data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminRefreshButton />
          <Badge variant="secondary">Active</Badge>
        </div>
      </div>

      {/* Account Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account &amp; Profile</CardTitle>
          <CardDescription>{PRIMARY_USER_EMAIL}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground">Workspace Name</p>
            <p className="mt-0.5 font-medium text-foreground">
              {riaProfile?.business_name ?? "Not set yet"}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Password Set On</p>
            <p className="mt-0.5 font-medium text-foreground">
              {formatISTDateTime(riaUser.created_at)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Last Sign In</p>
            <p className="mt-0.5 font-medium text-foreground">
              {formatISTDateTime(riaUser.last_sign_in_at)}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Admin-Only Xitibot Training & Secret Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Xitibot Memory &amp; Secret Notes for Ria
          </CardTitle>
          <CardDescription>
            Update Xitibot&apos;s behavior rules and your personal notes inside
            Ria&apos;s live workspace. Invisible to Ria in Settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AdminXitibotForm
            initialMemory={riaProfile?.ai_memory ?? ""}
            initialLoveNotes={riaProfile?.ai_love_notes ?? ""}
          />
        </CardContent>
      </Card>

      {/* Usage Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Users className="size-3.5 text-primary" />
              Active Clients
            </CardDescription>
            <CardTitle className="text-2xl">{activeClients.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Sparkles className="size-3.5 text-primary" />
              Content Items
            </CardDescription>
            <CardTitle className="text-2xl">{allContent.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <CheckSquare className="size-3.5 text-primary" />
              Tasks (Open / Done)
            </CardDescription>
            <CardTitle className="text-2xl">
              {openTasks} / {doneTasks}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <IndianRupee className="size-3.5 text-primary" />
              Invoices ({(invoices ?? []).length})
            </CardDescription>
            <CardTitle className="text-xl">{formatINR(totalCollected)}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Recent Items */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Clients &amp; Content</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {activeClients.length === 0 && allContent.length === 0 ? (
              <p className="text-muted-foreground">No clients or content added yet.</p>
            ) : (
              <>
                {activeClients.slice(0, 8).map((c) => (
                  <div
                    key={c.id}
                    className="space-y-1 border-b border-border pb-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground">
                        {c.name}
                        {c.instagram_handle ? (
                          <span className="ml-1.5 font-normal text-muted-foreground">
                            {c.instagram_handle}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {c.deliverables ?? "Client"}
                      </span>
                    </div>
                    {c.notes ? (
                      <p className="line-clamp-2 text-[11px] text-muted-foreground">
                        {c.notes}
                      </p>
                    ) : null}
                  </div>
                ))}
                {allContent.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 border-b border-border pb-1.5"
                  >
                    <span className="truncate font-medium">{item.title}</span>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {item.status}
                    </Badge>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Tasks &amp; Invoices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {allTasks.length === 0 && (invoices ?? []).length === 0 ? (
              <p className="text-muted-foreground">No tasks or invoices added yet.</p>
            ) : (
              <>
                {allTasks.slice(0, 6).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 border-b border-border pb-1.5"
                  >
                    <span className="truncate font-medium">{t.title}</span>
                    <Badge
                      variant={t.done ? "secondary" : "outline"}
                      className="shrink-0 text-[10px]"
                    >
                      {t.done ? "Done" : "Open"}
                    </Badge>
                  </div>
                ))}
                {(invoices ?? []).slice(0, 5).map((inv) => (
                  <div
                    key={inv.id ?? inv.number}
                    className="flex items-center justify-between gap-2 border-b border-border pb-1.5"
                  >
                    <span className="font-medium">{inv.number}</span>
                    <span className="text-muted-foreground">
                      {formatINR(Number(inv.total ?? 0))} · {inv.display_status}
                    </span>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Ria's Live Calendar (Read-Only) */}
      <section className="rounded-2xl border border-border bg-card/50 p-4 sm:p-5">
        <CalendarView
          readOnly
          heading="Ria's Calendar"
          items={calendarItems}
          tasks={calendarTasks}
          clients={calendarClientOptions}
          todayIST={getTodayISTDateString(0)}
        />
      </section>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}
    >
      <AdminContent />
    </Suspense>
  );
}
