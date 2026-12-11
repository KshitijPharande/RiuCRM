import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import {
  CalendarView,
  type CalendarContentItem,
  type CalendarTaskItem,
} from "@/components/calendar/calendar-view";
import type { ClientOption } from "@/components/content/content-form-sheet";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getTodayISTDateString } from "@/lib/date";
import { getUserAndProfile } from "@/lib/queries/session";
import CalendarLoading from "./loading";

export const metadata: Metadata = {
  title: "Calendar — RiuCRM",
};

async function CalendarContent() {
  const { supabase, user } = await getUserAndProfile();

  const [
    { data: clients, error: clientsError },
    { data: contentRows, error: contentError },
    { data: taskRows, error: tasksError },
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, color")
      .eq("user_id", user.id)
      .eq("archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("content_items")
      .select("*")
      .eq("user_id", user.id)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .not("due_date", "is", null)
      .order("due_date", { ascending: true }),
  ]);

  const firstError = clientsError ?? contentError ?? tasksError;
  if (firstError) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load Calendar</CardTitle>
          <CardDescription>{firstError.message}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const activeClients: ClientOption[] = clients ?? [];
  const clientMap = new Map<string, ClientOption>();
  for (const client of activeClients) {
    clientMap.set(client.id, client);
  }

  const items: CalendarContentItem[] = [];
  for (const row of contentRows ?? []) {
    const client = clientMap.get(row.client_id);
    if (client) {
      items.push({ ...row, client });
    }
  }

  const tasks: CalendarTaskItem[] = [];
  for (const row of taskRows ?? []) {
    if (row.client_id) {
      const client = clientMap.get(row.client_id);
      if (client) {
        tasks.push({ ...row, client });
      }
    } else {
      tasks.push({ ...row, client: null });
    }
  }

  return (
    <CalendarView
      items={items}
      tasks={tasks}
      clients={activeClients}
      todayIST={getTodayISTDateString(0)}
    />
  );
}

export default function CalendarPage() {
  return (
    <Suspense fallback={<CalendarLoading />}>
      <CalendarContent />
    </Suspense>
  );
}
