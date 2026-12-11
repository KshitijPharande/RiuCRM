import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import type { MoneyOverviewStats } from "@/components/invoices/invoices-list-view";
import type {
  TodayClientInfo,
  TodayContentItem,
  TodayTaskItem,
} from "@/components/today/today-rows";
import {
  TodayView,
  type TodayUnpaidInvoice,
} from "@/components/today/today-view";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getISTGreeting,
  getTodayISTDateString,
  getTodayISTDisplayLabel,
} from "@/lib/date";
import { getUserAndProfile } from "@/lib/queries/session";
import TodayLoading from "./loading";

export const metadata: Metadata = {
  title: "Today — RiuCRM",
};

async function TodayOverview() {
  const { supabase, user, profile } = await getUserAndProfile();

  const [
    { data: clients, error: clientsError },
    { data: contentRows, error: contentError },
    { data: taskRows, error: tasksError },
    { data: overviewRow, error: overviewError },
    { data: unpaidInvoices, error: unpaidError },
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, color, phone, archived")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("content_items")
      .select("*")
      .eq("user_id", user.id)
      .neq("status", "posted")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .eq("done", false)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("money_overview").select("*").maybeSingle(),
    supabase
      .from("invoice_summary")
      .select("*")
      .eq("user_id", user.id)
      .in("display_status", ["sent", "partially_paid", "overdue"])
      .order("days_overdue", { ascending: false })
      .order("due_date", { ascending: true }),
  ]);

  const firstError =
    clientsError ?? contentError ?? tasksError ?? overviewError ?? unpaidError;
  if (firstError) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load Today</CardTitle>
          <CardDescription>{firstError.message}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const allClients = clients ?? [];
  const activeClients = allClients.filter((c) => !c.archived);

  const activeClientMap = new Map<string, TodayClientInfo>();
  const allClientMap = new Map<string, TodayClientInfo>();
  for (const client of allClients) {
    const info: TodayClientInfo = {
      id: client.id,
      name: client.name,
      color: client.color,
      phone: client.phone,
    };
    allClientMap.set(client.id, info);
    if (!client.archived) {
      activeClientMap.set(client.id, info);
    }
  }

  const initialContent: TodayContentItem[] = [];
  for (const item of contentRows ?? []) {
    const client = activeClientMap.get(item.client_id);
    if (client) {
      initialContent.push({ ...item, client });
    }
  }

  const initialTasks: TodayTaskItem[] = [];
  for (const task of taskRows ?? []) {
    if (task.client_id) {
      const client = activeClientMap.get(task.client_id);
      if (client) {
        initialTasks.push({ ...task, client });
      }
    } else {
      initialTasks.push({ ...task, client: null });
    }
  }

  const waitingOnPayment: TodayUnpaidInvoice[] = [];
  for (const inv of unpaidInvoices ?? []) {
    if (!inv.id || !inv.client_id || !inv.number || !inv.due_date) continue;
    const client = allClientMap.get(inv.client_id);
    if (!client) continue;
    waitingOnPayment.push({
      id: inv.id,
      number: inv.number,
      due_date: inv.due_date,
      balance: Number(inv.balance ?? 0),
      display_status: inv.display_status ?? "sent",
      days_overdue: Number(inv.days_overdue ?? 0),
      client,
    });
  }

  const moneyOverview: MoneyOverviewStats = {
    receivedThisMonth: Number(overviewRow?.received_this_month ?? 0),
    pending: Number(overviewRow?.pending ?? 0),
    overdue: Number(overviewRow?.overdue ?? 0),
    expectedMonthlyRetainers: Number(
      overviewRow?.expected_monthly_retainers ?? 0
    ),
  };

  const fullName =
    profile?.owner_name ?? profile?.business_name ?? user.email ?? "there";
  const firstName = fullName.split(" ")[0] || fullName;

  return (
    <TodayView
      greeting={getISTGreeting()}
      firstName={firstName}
      businessName={profile?.business_name ?? "RiuCRM"}
      todayLabel={getTodayISTDisplayLabel()}
      todayIST={getTodayISTDateString(0)}
      staleApprovalDays={profile?.stale_approval_days ?? 3}
      customLoveNotes={profile?.ai_love_notes ?? null}
      initialContent={initialContent}
      initialTasks={initialTasks}
      clients={activeClients}
      moneyOverview={moneyOverview}
      waitingOnPayment={waitingOnPayment}
    />
  );
}

export default function TodayPage() {
  return (
    <Suspense fallback={<TodayLoading />}>
      <TodayOverview />
    </Suspense>
  );
}
