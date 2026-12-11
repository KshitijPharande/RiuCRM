import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import type { ClientOption } from "@/components/content/content-form-sheet";
import {
  TasksListView,
  type TaskWithClient,
} from "@/components/tasks/tasks-list-view";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getTodayISTDateString } from "@/lib/date";
import { getUserAndProfile } from "@/lib/queries/session";
import TasksLoading from "./loading";

export const metadata: Metadata = {
  title: "Tasks — RiuCRM",
};

async function TasksContent() {
  const { supabase, user } = await getUserAndProfile();

  const [
    { data: clients, error: clientsError },
    { data: taskRows, error: tasksError },
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, color")
      .eq("user_id", user.id)
      .eq("archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .order("done", { ascending: true })
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
  ]);

  const firstError = clientsError ?? tasksError;
  if (firstError) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load tasks</CardTitle>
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

  const initialTasks: TaskWithClient[] = [];
  for (const row of taskRows ?? []) {
    if (row.client_id) {
      const client = clientMap.get(row.client_id);
      if (client) {
        initialTasks.push({ ...row, client });
      }
    } else {
      initialTasks.push({ ...row, client: null });
    }
  }

  return (
    <TasksListView
      initialTasks={initialTasks}
      clients={activeClients}
      todayIST={getTodayISTDateString(0)}
    />
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<TasksLoading />}>
      <TasksContent />
    </Suspense>
  );
}
