import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { ClientsListView } from "@/components/clients/clients-list-view";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUserAndProfile } from "@/lib/queries/session";

export const metadata: Metadata = {
  title: "Clients — RiuCRM",
};

function ClientsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="h-8 w-36 animate-pulse rounded bg-muted" />
        <div className="h-11 w-32 animate-pulse rounded bg-muted" />
      </div>
      <div className="h-11 w-full max-w-sm animate-pulse rounded bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-32 animate-pulse rounded-xl bg-muted" />
        <div className="h-32 animate-pulse rounded-xl bg-muted" />
        <div className="h-32 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}

async function ClientsContent() {
  const { supabase, user } = await getUserAndProfile();

  const [{ data: clients, error: clientsError }, { data: invoiceRows }] =
    await Promise.all([
      supabase
        .from("clients")
        .select("*")
        .eq("user_id", user.id)
        .order("archived", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("invoices")
        .select("client_id")
        .eq("user_id", user.id),
    ]);

  if (clientsError) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load clients</CardTitle>
          <CardDescription>{clientsError.message}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const invoiceClientIds = Array.from(
    new Set((invoiceRows ?? []).map((row) => row.client_id))
  );

  return (
    <ClientsListView
      clients={clients ?? []}
      invoiceClientIds={invoiceClientIds}
    />
  );
}

export default function ClientsPage() {
  return (
    <Suspense fallback={<ClientsSkeleton />}>
      <ClientsContent />
    </Suspense>
  );
}
