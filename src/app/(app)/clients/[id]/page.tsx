import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AlertTriangle } from "lucide-react";
import { ClientDetailView } from "@/components/clients/client-detail-view";
import type { ClientInvoiceRow } from "@/components/clients/client-invoices-section";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUserAndProfile } from "@/lib/queries/session";

export const metadata: Metadata = {
  title: "Client Details — RiuCRM",
};

const uuidSchema = z.string().uuid();

function ClientDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-11 w-28 animate-pulse rounded bg-muted" />
      <div className="h-44 w-full animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}

async function ClientDetailContent({ id }: { id: string }) {
  if (!uuidSchema.safeParse(id).success) {
    notFound();
  }

  const { supabase, user } = await getUserAndProfile();

  const [
    { data: client, error: clientError },
    { data: invoiceSummaries },
    { data: contentItems },
    { data: activeClients },
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("invoice_summary")
      .select("*")
      .eq("client_id", id)
      .eq("user_id", user.id)
      .order("issue_date", { ascending: false }),
    supabase
      .from("content_items")
      .select("*")
      .eq("client_id", id)
      .eq("user_id", user.id)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("clients")
      .select("id, name, color")
      .eq("user_id", user.id)
      .eq("archived", false)
      .order("name", { ascending: true }),
  ]);

  if (clientError) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load client</CardTitle>
          <CardDescription>{clientError.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/clients" className={buttonVariants({ variant: "outline" })}>
            Back to clients
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (!client) {
    notFound();
  }

  const clientOptions = activeClients?.some((c) => c.id === client.id)
    ? activeClients
    : [
        { id: client.id, name: client.name, color: client.color },
        ...(activeClients ?? []),
      ];

  const invoiceNumberMap = new Map<string, string>();
  const clientInvoices: ClientInvoiceRow[] = [];
  for (const row of invoiceSummaries ?? []) {
    if (!row.id || !row.number || !row.due_date) continue;
    invoiceNumberMap.set(row.id, row.number);
    clientInvoices.push({
      id: row.id,
      number: row.number,
      stored_status: row.stored_status ?? "draft",
      display_status: row.display_status ?? "draft",
      period_label: row.period_label,
      due_date: row.due_date,
      total: Number(row.total ?? 0),
      balance: Number(row.balance ?? 0),
    });
  }

  const invoiceIds = Array.from(invoiceNumberMap.keys());
  const { data: paymentRows } =
    invoiceIds.length > 0
      ? await supabase
          .from("payments")
          .select("*")
          .eq("user_id", user.id)
          .in("invoice_id", invoiceIds)
          .order("paid_on", { ascending: false })
      : { data: [] };

  const clientPayments = (paymentRows ?? []).map((p) => ({
    ...p,
    invoice_number: invoiceNumberMap.get(p.invoice_id) ?? "",
  }));

  return (
    <ClientDetailView
      client={client}
      hasInvoices={clientInvoices.length > 0}
      contentItems={contentItems ?? []}
      clientOptions={clientOptions}
      invoices={clientInvoices}
      payments={clientPayments}
    />
  );
}

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense fallback={<ClientDetailSkeleton />}>
      <ClientDetailContent id={id} />
    </Suspense>
  );
}
